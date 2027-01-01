import { readFileSync } from "node:fs";
import { companyDatabase } from "@/company/database";
import { newHouseholds } from "@/lib/new-households";
import { changeData } from "@/lib/data/store";

/** `npm run households -- clients.json` adds clients, each with a checklist built from last year's return. See README for the file. */
const [path] = process.argv.slice(2);
if (!companyDatabase()) throw new Error("Set COMPANY_DATABASE_URL first.");
if (!path) throw new Error("Write it like this: npm run households -- clients.json");

const added = await changeData(() => newHouseholds(JSON.parse(readFileSync(path, "utf8"))));
console.log(`Added ${added} households.`);
process.exit(0);
