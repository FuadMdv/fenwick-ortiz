import { addDays, TODAY, today } from "@/lib/clock";
import { buildSeed } from "@/lib/data/seed";
import type { Data, StoredFile } from "@/lib/data/store";
import type { Db } from "@/lib/shared-state";
import type { ChecklistItem, Filing, Household, Question, Reminder, Staff, TaxDocument } from "@/lib/types";
import { uuidOf, uuidOrNull } from "./ids";
import { fillTables, type CompanyTables, type Row } from "./table-state";

const filingsOf = ({ filings }: Data) => Object.entries(filings).map(([id, filing]) => ({ household_id: uuidOf(id), filing }));

/** How the office's data lies in the tables of supabase/migrations. */
export const companyTables: CompanyTables<Data> = {
  timeZone: "America/Chicago",
  tables: [
    { name: "staff", key: ["id"], rows: ({ staff }) => staff.map(({ id, name, role }) => ({ id: uuidOf(id), name, role })) },
    {
      name: "households", key: ["id"],
      rows: ({ households }) => households.map((h) => ({
        id: uuidOf(h.id), name: h.name, members: h.members, state: h.state, preparer_id: uuidOf(h.preparerId),
        last_year: h.lastYear, past_season: h.pastSeason, started_on: h.startedOn, finished_on: h.finishedOn,
        sent_back_note: h.sentBack && h.sentBack.note, sent_back_by: h.sentBack && uuidOf(h.sentBack.by), sent_back_on: h.sentBack && h.sentBack.on,
      })),
    },
    {
      name: "extensions", key: ["household_id"],
      rows: ({ households }) => households.flatMap(({ id, extension }) => extension ? [{
        household_id: uuidOf(id), asked_by: uuidOf(extension.askedBy), asked_on: extension.askedOn, tax: extension.tax, paid: extension.paid,
        agreed_on: extension.agreed && extension.agreed.on, pays: extension.agreed && extension.agreed.pays, filed_on: extension.filedOn,
      }] : []),
    },
    {
      name: "checklist_items", key: ["id"],
      rows: ({ items }) => Object.entries(items).flatMap(([householdId, lines]) => lines.map(({ id, kind, payer, title, reason, notThisYear }) => ({
        id: uuidOf(id), household_id: uuidOf(householdId), kind, payer, title, reason, not_this_year: notThisYear,
      }))),
    },
    {
      name: "documents", key: ["id"],
      rows: ({ documents }) => documents.map((d) => ({
        id: uuidOf(d.id), household_id: uuidOf(d.householdId), item_id: uuidOrNull(d.itemId), file_name: d.fileName, uploaded_on: d.uploadedOn, status: d.status, kind: d.kind,
        payer: d.payer, tax_year: d.taxYear, confidence: d.confidence, review_reason: d.reviewReason, return_reason: d.returnReason, redacted_text: d.text,
        checked_by: uuidOrNull(d.checkedBy), has_file: d.hasFile,
      })),
    },
    {
      name: "document_files", key: ["document_id"], isWriteOnly: true,
      rows: ({ files }) => [...files].map(([id, { type, bytes }]) => ({ document_id: uuidOf(id), type, bytes: `\\x${Buffer.from(bytes).toString("hex")}` })),
    },
    {
      name: "questions", key: ["id"],
      rows: ({ questions }) => questions.map(({ id, householdId, text, answer, ifYes }) => ({ id: uuidOf(id), household_id: uuidOf(householdId), text, answer, if_yes: ifYes })),
    },
    {
      name: "reminders", key: ["id"],
      rows: ({ reminders }) => reminders.map(({ id, householdId, sentOn, sentBy, text }) => ({ id: uuidOf(id), household_id: uuidOf(householdId), sent_on: sentOn, sent_by: uuidOf(sentBy), text })),
    },
    {
      name: "filings", key: ["household_id"],
      rows: (data) => filingsOf(data).map(({ household_id, filing }) => ({
        household_id, checked_by: uuidOrNull(filing.checkedBy), checked_on: filing.checkedOn, filed_on: filing.filedOn,
        answered_on: filing.answer && filing.answer.on, accepted: filing.answer && filing.answer.accepted, rejected_because: filing.answer && filing.answer.reason,
      })),
    },
    {
      name: "signatures", key: ["household_id", "name"],
      rows: (data) => filingsOf(data).flatMap(({ household_id, filing }) => filing.signatures.map(({ name, on }) => ({ household_id, name, signed_on: on }))),
    },
    {
      name: "invoices", key: ["household_id"],
      rows: (data) => filingsOf(data).flatMap(({ household_id, filing: { invoice } }) =>
        invoice ? [{ household_id, number: Number(invoice.number), lines: invoice.lines, sent_on: invoice.sentOn, paid_on: invoice.paidOn }] : []),
    },
  ],

  open(rows) {
    const itemsOf = Map.groupBy(rows.checklist_items, (row) => row.household_id);
    const signaturesOf = Map.groupBy(rows.signatures, (row) => row.household_id);
    const invoiceOf = new Map(rows.invoices.map((row) => [row.household_id, { number: String(row.number), lines: row.lines, sentOn: row.sent_on, paidOn: row.paid_on }]));
    const extensionOf = new Map(rows.extensions.map((row) => [row.household_id, {
      askedBy: row.asked_by, askedOn: row.asked_on, tax: row.tax, paid: row.paid, agreed: row.agreed_on ? { on: row.agreed_on, pays: row.pays } : null, filedOn: row.filed_on,
    }]));
    const toItem = (row: Row) => ({ id: row.id, kind: row.kind, payer: row.payer, title: row.title, reason: row.reason, notThisYear: row.not_this_year }) as ChecklistItem;
    return {
      staff: rows.staff.map(({ id, name, role }) => ({ id, name, role })) as Staff[],
      households: rows.households.map((row) => ({
        id: row.id, name: row.name, members: row.members, state: row.state, preparerId: row.preparer_id, extension: extensionOf.get(row.id) ?? null, lastYear: row.last_year,
        pastSeason: row.past_season, startedOn: row.started_on, finishedOn: row.finished_on,
        sentBack: row.sent_back_note ? { note: row.sent_back_note, by: row.sent_back_by, on: row.sent_back_on } : null,
      })) as Household[],
      items: Object.fromEntries(rows.households.map(({ id }) => [id, (itemsOf.get(id) ?? []).map(toItem)])),
      documents: rows.documents.map((row) => ({
        id: row.id, householdId: row.household_id, fileName: row.file_name, uploadedOn: row.uploaded_on, status: row.status, kind: row.kind, payer: row.payer, taxYear: row.tax_year,
        confidence: row.confidence, itemId: row.item_id, reviewReason: row.review_reason, returnReason: row.return_reason, text: row.redacted_text, checkedBy: row.checked_by,
        hasFile: row.has_file,
      })) as TaxDocument[],
      questions: rows.questions.map((row) => ({ id: row.id, householdId: row.household_id, text: row.text, answer: row.answer, ifYes: row.if_yes })) as Question[],
      reminders: rows.reminders.map((row) => ({ id: row.id, householdId: row.household_id, sentOn: row.sent_on, sentBy: row.sent_by, text: row.text })) as Reminder[],
      filings: Object.fromEntries(rows.filings.map((row) => [row.household_id, {
        checkedBy: row.checked_by, checkedOn: row.checked_on, filedOn: row.filed_on,
        signatures: (signaturesOf.get(row.household_id) ?? []).map(({ name, signed_on }) => ({ name, on: signed_on })),
        answer: row.answered_on ? { on: row.answered_on, accepted: row.accepted, reason: row.rejected_because } : null,
        invoice: invoiceOf.get(row.household_id) ?? null,
      }])) as Record<string, Filing>,
      // Only new uploads pass through here. The saved ones are read one at a time with `readFile`.
      files: new Map(),
    };
  },
};

export async function readFile(db: Db, documentId: string): Promise<StoredFile | null> {
  const [file] = await db.query("select type, bytes from document_files where document_id::text = $1", [documentId]);
  return file ? { type: String(file.type), bytes: new Uint8Array(file.bytes as Uint8Array).buffer } : null;
}

const SEASON = 364; // 52 whole weeks, so a Tuesday stays a Tuesday

/** Moves every date and every year in the example by whole seasons. */
function moveSeasons<T>(value: T, seasons: number): T {
  if (typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value)) return addDays(value, seasons * SEASON) as T;
  if (typeof value === "string") return value.replace(/\b20\d\d\b/g, (year) => String(Number(year) + seasons)) as T;
  if (Array.isArray(value)) return value.map((item) => moveSeasons(item, seasons)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === "taxYear" && item ? item + seasons : moveSeasons(item, seasons)])) as T;
  }
  return value;
}

/** Puts in the example as it stands in the demo, in the last tax season that got as far as its day in March. */
export async function addExample(db: Db) {
  const [day, year] = [today(), Number(today().slice(0, 4))];
  const season = day.slice(5) < TODAY.slice(5) ? year - 1 : year;
  const { files, ...example } = buildSeed();
  const data = { ...moveSeasons(example, season - Number(TODAY.slice(0, 4))), files };
  await db.query("insert into people (id) select jsonb_array_elements_text($1::text::jsonb)::uuid", [JSON.stringify(data.staff.map(({ id }) => uuidOf(id)))]);
  await fillTables(db, companyTables, data);
}
