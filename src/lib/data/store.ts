import { AsyncLocalStorage } from "node:async_hooks";
import { companyDatabase } from "@/company/database";
import { tableState } from "@/company/table-state";
import { companyTables, readFile } from "@/company/tables";
import { database, postgresState, type SharedState } from "../shared-state";
import type { ChecklistItem, Filing, Household, Question, Reminder, Staff, TaxDocument } from "../types";
import { buildSeed } from "./seed";

/** The bytes of an uploaded paper, kept apart from the records and only served through a signed link. */
export type StoredFile = { type: string; bytes: ArrayBuffer };

export type Data = {
  staff: Staff[];
  households: Household[];
  /** Checklist lines by household id. */
  items: Record<string, ChecklistItem[]>;
  documents: TaxDocument[];
  questions: Question[];
  reminders: Reminder[];
  /** Finished returns by household id. */
  filings: Record<string, Filing>;
  files: Map<string, StoredFile>;
};

/**
 * The only place that knows where data lives. Without a database it stays in memory. In the public demo each request
 * opens the state that all servers share. A real office has the tables of supabase/migrations.
 */
const memory = globalThis as typeof globalThis & { fenwickData?: Data; fenwickState?: SharedState<Data> };
const opened = new AsyncLocalStorage<Data>();
export const data = (): Data => opened.getStore() ?? (memory.fenwickData ??= buildSeed());

function sharedState(): SharedState<Data> | null {
  const [office, demo] = [companyDatabase(), database()];
  if (office) return (memory.fenwickState ??= tableState(office, companyTables));
  return demo && (memory.fenwickState ??= postgresState(demo, buildSeed));
}

/** Runs a request that only looks at the data. */
export async function withData<T>(work: () => T | Promise<T>): Promise<T> {
  const state = sharedState();
  return state ? opened.run(await state.read(), work) : work();
}

/** Runs a request that changes the data. If it fails, nothing is saved. */
export async function changeData<T>(work: () => T | Promise<T>): Promise<T> {
  const state = sharedState();
  return state ? state.change((current) => opened.run(current, work)) : work();
}

/** One upload, read only when somebody opens it. */
export async function storedFile(documentId: string): Promise<StoredFile | null> {
  const office = companyDatabase();
  return office ? readFile(office, documentId) : data().files.get(documentId) ?? null;
}

export const resetData = () => (memory.fenwickData = buildSeed());

export const ofHousehold = (householdId: string) => ({
  items: data().items[householdId] ?? [],
  documents: data().documents.filter((d) => d.householdId === householdId),
  questions: data().questions.filter((q) => q.householdId === householdId),
  reminders: data().reminders.filter((r) => r.householdId === householdId),
});
