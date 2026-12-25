import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
const [partner, dan, nina, client] = [1, 2, 3, 4].map(id);
const [harper, moreau] = [5, 6].map(id);
const [harperLine, moreauLine] = [7, 8].map(id);

const db = new PGlite();

/** Runs a query the way Supabase would for a signed-in person. */
async function as<T>(user: string, sql: string) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role authenticated; set local test.uid = '${user}';`);
    return (await tx.query<T>(sql)).rows;
  });
}
const names = async (user: string, table = "households") => (await as<{ name: string }>(user, `select name from ${table} order by name`)).map((r) => r.name);

beforeAll(async () => {
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create role anon; create role authenticated;
    grant usage on schema auth, public to authenticated;
  `);
  await db.exec(readFileSync(new URL("../supabase/migrations/0001_tax_documents.sql", import.meta.url), "utf8"));
  await db.exec(`
    insert into auth.users values ('${partner}'), ('${dan}'), ('${nina}'), ('${client}');
    insert into staff values ('${partner}', 'Marisol', 'partner'), ('${dan}', 'Dan', 'preparer'), ('${nina}', 'Nina', 'preparer');
    insert into households (id, name, members, state, preparer_id) values
      ('${harper}', 'Harper', 'Nora Harper', 'IL', '${dan}'), ('${moreau}', 'Moreau', 'Celine Moreau', 'IL', '${nina}');
    insert into household_members values ('${client}', '${harper}');
    insert into checklist_items (id, household_id, tax_year, kind, reason) values
      ('${harperLine}', '${harper}', 2026, 'W-2', 'Wages'), ('${moreauLine}', '${moreau}', 2026, 'W-2', 'Wages');
    insert into documents (household_id, item_id, storage_path, file_name, status, kind) values
      ('${harper}', '${harperLine}', 'harper/1', 'w2.pdf', 'accepted', 'W-2'), ('${moreau}', '${moreauLine}', 'moreau/1', 'w2.pdf', 'accepted', 'W-2');
  `);
}, 60_000);
afterAll(() => db.close());

describe("row level security", () => {
  it("partner sees all, preparer sees assigned", async () => {
    expect(await names(partner)).toEqual(["Harper", "Moreau"]);
    expect(await names(dan)).toEqual(["Harper"]);
    expect(await as(dan, "select id from documents")).toHaveLength(1);
  });
  it("client sees only their own household, through the safe views", async () => {
    expect(await names(client, "my_household")).toEqual(["Harper"]);
    expect(await as(client, "select id from my_documents")).toHaveLength(1);
    expect(await as(client, "select id from checklist_items")).toEqual([{ id: harperLine }]);
    expect(await as(client, "select id from households")).toEqual([]);
    expect(await as(client, "select id from documents")).toEqual([]);
  });
  it("client cannot tick off a line or change the checklist", async () => {
    await expect(as(client, `insert into documents (household_id, storage_path, file_name, status) values ('${harper}', 'x', 'x', 'accepted')`)).rejects.toThrow(/row-level security/);
    expect(await as(client, `update checklist_items set not_this_year = true returning id`)).toEqual([]);
  });
  it("client cannot write through the views either", async () => {
    await expect(as(client, `update my_household set name = 'Mine'`)).rejects.toThrow(/permission denied/);
    await expect(as(client, `delete from my_documents`)).rejects.toThrow(/permission denied/);
  });
  it("preparer cannot reassign a household or touch another's papers", async () => {
    expect(await as(dan, `update households set preparer_id = '${nina}' returning id`)).toEqual([]);
    expect(await as(dan, `delete from documents where household_id = '${moreau}' returning id`)).toEqual([]);
  });
});

describe("constraints", () => {
  const insert = (columns: string, values: string) => db.exec(`insert into documents (household_id, storage_path, file_name, ${columns}) values ('${harper}', gen_random_uuid(), 'a.pdf', ${values})`);

  it("refuses a full Social Security number in a saved text", async () => {
    await expect(insert("status, redacted_text", "'accepted', 'SSN 123-45-6789'")).rejects.toThrow(/check constraint/);
  });
  it("ticks one line with one paper only", async () => {
    await expect(insert("status, item_id", `'accepted', '${harperLine}'`)).rejects.toThrow(/one_accepted_paper_per_line/);
  });
  it("refuses a paper on another household's line", async () => {
    await expect(insert("item_id, review_reason", `'${moreauLine}', 'unsure'`)).rejects.toThrow(/foreign key/);
  });
});
