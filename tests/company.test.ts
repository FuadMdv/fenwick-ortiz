import { beforeAll, describe, expect, it } from "vitest";
import { endSession, saveAccount, signIn, staffOf } from "@/company/accounts";
import { uuidOf } from "@/company/ids";
import { tableState } from "@/company/table-state";
import { addExample, companyTables, readFile } from "@/company/tables";
import { today } from "@/lib/clock";
import { data, resetData, type Data } from "@/lib/data/store";
import { agreeToExtension, extensionsView, moveExtension } from "@/lib/extension-office";
import { filingView, invoicesView, moveFiling } from "@/lib/filing-office";
import { newHouseholds } from "@/lib/new-households";
import { householdsView, householdView, queueView, reviewView, seasonView } from "@/lib/office";
import { answerQuestion, portalView, signReturn } from "@/lib/portal";
import type { Db } from "@/lib/shared-state";
import type { Staff } from "@/lib/types";
import { openEmptyDatabase } from "./empty-database";

let db: Db;
const tables = () => tableState(db, companyTables);
/** The app's functions find the data on the global object. */
const useData = (value: Data) => Object.assign(globalThis, { fenwickData: value });
const inTables = <T>(work: () => T) => tables().change((state) => (useData(state), work()));

const boss: Staff = { id: uuidOf("marisol"), name: "Marisol Ortiz", role: "partner" };
const household = (id: string) => data().households.find((h) => h.id === uuidOf(id))!;

beforeAll(async () => {
  db = await openEmptyDatabase();
  await addExample(db);
});

/** The same screens without ids, which are uuids in the tables and short words in the demo. */
const withoutIds = (value: unknown) => JSON.parse(JSON.stringify(value, (key, item) => (/^(id|.*Id)$/.test(key) ? undefined : key === "names" ? Object.values(item) : item)));
const screens = (viewer: Staff) =>
  withoutIds([queueView(viewer), householdsView(viewer), reviewView(viewer), seasonView(viewer), filingView(viewer), extensionsView(viewer), invoicesView(viewer), data().households.map(portalScreen)]);
/** The samples belong to the demo's own households. */
const portalScreen = (one: Data["households"][number]) => ({ ...portalView(one), samples: [] });

describe("the office's own tables", () => {
  it("show the same screens as the demo", async () => {
    useData(await tables().read());
    const fromTables = screens(boss);
    resetData();
    expect(fromTables).toEqual(screens(data().staff[0]));
  });

  it("keep an upload apart from the records and give it back as it was sent", async () => {
    const id = crypto.randomUUID();
    const bytes = new Uint8Array([0, 1, 2, 253, 254, 255]).buffer;
    await inTables(() => {
      data().documents.push({
        id, householdId: uuidOf("harper"), fileName: "w2.pdf", uploadedOn: today(), status: "review", kind: "other", payer: null, taxYear: null, confidence: null,
        itemId: null, reviewReason: "unreadable", returnReason: null, text: null, checkedBy: null, hasFile: true,
      });
      data().files.set(id, { type: "application/pdf", bytes });
    });
    expect((await tables().read()).files.size).toBe(0);
    expect(await readFile(db, id)).toEqual({ type: "application/pdf", bytes });
    await inTables(() => expect(householdView(boss, uuidOf("harper")).otherDocuments.find((d) => d.id === id)?.fileUrl).toContain(id));
    expect(await readFile(db, id)).not.toBeNull();
  });

  it("add one line for a yes and take it away again for a no", async () => {
    const lines = () => db.query("select reason from checklist_items where household_id = $1", [uuidOf("okafor")]);
    const answer = (value: "yes" | "no") => inTables(() => answerQuestion(household("okafor"), data().questions.find((q) => q.householdId === uuidOf("okafor"))!.id, value));
    await answer("yes");
    await answer("yes");
    expect(await lines()).toHaveLength(1);
    await answer("no");
    expect(await lines()).toHaveLength(0);
  });

  it("carry a return from the last signature to the answer of the IRS", async () => {
    const id = uuidOf("jamison");
    await inTables(() => signReturn(household("jamison"), filingView(boss).rows.find((row) => row.id === id)!.unsigned[0], "Tess Jamison"));
    await inTables(() => moveFiling(boss, id, { action: "file" }));
    await inTables(() => moveFiling(boss, id, { action: "answer", reason: "The birth date does not match." }));
    await inTables(() => moveFiling(boss, id, { action: "file" }));
    await inTables(() => moveFiling(boss, id, { action: "answer", reason: null }));
    expect(await db.query("select accepted, rejected_because, (select count(*)::int from signatures s where s.household_id = f.household_id) as signed from filings f where household_id = $1", [id]))
      .toEqual([{ accepted: true, rejected_because: null, signed: 2 }]);
  });

  it("keep an extension from the question to the filing, and take it back", async () => {
    const id = uuidOf("nyberg");
    await inTables(() => moveExtension(boss, id, { action: "ask", tax: 9_000, paid: 8_000 }));
    await expect(inTables(() => moveExtension(boss, id, { action: "file" }))).rejects.toThrow("agree first");
    await inTables(() => agreeToExtension(household("nyberg"), 400));
    await inTables(() => moveExtension(boss, id, { action: "file" }));
    expect(await db.query("select tax, paid, pays, filed_on is not null as filed from extensions where household_id = $1", [id])).toEqual([{ tax: 9_000, paid: 8_000, pays: 400, filed: true }]);
    await expect(db.query("update extensions set filed_on = current_date where agreed_on is null")).rejects.toThrow(/check/);
    await inTables(() => moveExtension(boss, uuidOf("boateng"), { action: "take-back" }));
    expect(await db.query("select 1 from extensions where household_id = $1", [uuidOf("boateng")])).toEqual([]);
  });

  it("start a season for new clients, all of them or none", async () => {
    const client = { name: "Marsh", members: "Ada Marsh", state: "IL", preparer: "Dan Merritt", lastYear: { employers: ["Alder Health"] } };
    await expect(inTables(() => newHouseholds([client, { ...client, preparer: "Nobody" }]))).rejects.toThrow("nobody named Nobody");
    expect(await db.query("select 1 from households where name = 'Marsh'")).toEqual([]);
    await inTables(() => newHouseholds([client, { ...client, name: "Novak", lastYear: null }]));
    const [row] = await db.query("select (select count(*)::int from checklist_items where household_id = h.id) as lines from households h where name = 'Marsh'");
    expect(row).toEqual({ lines: 1 });
  });

  it("refuse to file a return nobody has checked", async () => {
    await expect(db.query("update filings set filed_on = current_date where checked_on is null")).rejects.toThrow(/check/);
  });
});

describe("sign-in", () => {
  const PASSWORD = "a long test password";
  const EMAIL = "somebody@company.example";
  let staffId: string;
  beforeAll(async () => {
    staffId = String((await db.query("select id from staff order by name limit 1"))[0].id);
    await saveAccount(db, staffId, "Somebody@Company.example", PASSWORD);
  });

  it("tells staff from a client", async () => {
    const id = crypto.randomUUID();
    await db.query("insert into people (id) values ($1)", [id]);
    await db.query("insert into household_members (user_id, name, household_id) values ($1, $2, $3)", [id, "Nora Harper", uuidOf("harper")]);
    await saveAccount(db, id, "nora@home.example", PASSWORD);
    expect(await staffOf(db, await signIn(db, "nora@home.example", PASSWORD))).toEqual({ id, household_id: uuidOf("harper") });
    expect(await staffOf(db, await signIn(db, EMAIL, PASSWORD))).toEqual({ id: staffId, household_id: null });
  });

  it("opens a session, keeps only its hash and ends it", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    expect((await staffOf(db, token))?.id).toBe(staffId);
    expect(await db.query("select 1 from sessions where token_hash = $1", [token])).toEqual([]);
    await endSession(db, token);
    expect(await staffOf(db, token)).toBeNull();
  });

  it("answers the same to a wrong password and an unknown email, and refuses a short password", async () => {
    for (const email of [EMAIL, "nobody@company.example"]) await expect(signIn(db, email, "wrong")).rejects.toThrow("The email or the password is wrong.");
    await expect(saveAccount(db, staffId, EMAIL, "short")).rejects.toThrow(/12 characters/);
  });

  it("locks the account after five wrong tries, and a new password opens it and ends old sessions", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    await Promise.allSettled(Array.from({ length: 8 }, () => signIn(db, EMAIL, "wrong")));
    await expect(signIn(db, EMAIL, PASSWORD)).rejects.toThrow(/Too many tries/);
    await saveAccount(db, staffId, EMAIL, PASSWORD);
    expect(await staffOf(db, token)).toBeNull();
    await signIn(db, EMAIL, PASSWORD);
  });
});
