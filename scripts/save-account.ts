import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { saveAccount } from "@/company/accounts";
import { companyDatabase } from "@/company/database";

/**
 * Gives somebody a password, and adds them first when they are new:
 *   npm run account -- nina@office.example "Nina Kessel" preparer
 *   npm run account -- nora@home.example "Nora Harper" client Harper
 * The password is asked for, so it does not stay in the shell's history.
 */
const [email, name, role, householdName] = process.argv.slice(2);
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");
if (!email || !name) throw new Error('Write it like this: npm run account -- name@office.example "Full Name" preparer');

const [person] = await db.query("select id from staff where name = $1 union all select user_id from household_members where name = $1", [name]);
if (!person && !role) throw new Error(`There is no ${name} yet. Add partner, preparer or client at the end.`);

const households = role === "client" ? await db.query("select id from households where name = $1", [householdName ?? ""]) : [];
if (role === "client" && !person && households.length !== 1) throw new Error(`There are ${households.length} households named ${householdName}. A client needs exactly one.`);

const input = createInterface({ input: process.stdin, output: process.stdout });
const password = await input.question("New password, at least 12 characters: ");
input.close();

const id = String(person?.id ?? randomUUID());
if (!person) {
  await db.transaction(async (query) => {
    await query("insert into people (id) values ($1)", [id]);
    if (role === "client") await query("insert into household_members (user_id, name, household_id) values ($1, $2, $3)", [id, name, households[0].id]);
    else await query("insert into staff (id, name, role) values ($1, $2, $3)", [id, name, role]);
  });
}
await saveAccount(db, id, email, password);
console.log(`${name} can sign in as ${email} now.`);
process.exit(0);
