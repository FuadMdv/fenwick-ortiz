import { papers } from "../ai/papers";
import { buildChecklist, questionsForNewClient } from "../checklist";
import { addDays, TAX_YEAR } from "../clock";
import { itemName } from "../forms";
import { decide } from "../matching";
import { redact } from "../redact";
import { checkReminder } from "../reminders";
import type { ChecklistItem, Household, LastYearReturn, PastSeason, Question, TaxDocument } from "../types";
import { addFilings } from "./filings";
import { entries, type Entry } from "./households";
import type { Data } from "./store";

const NOTHING_FILED: LastYearReturn = {
  employers: [], freelanceClients: [], banks: [], brokers: [], lenders: [], partnerships: [],
  marketplaceHealth: false, gaveToCharity: false, dependents: 0, childrenInCare: 0,
};

const thisYear = (day?: string) => (day ? `2027-${day}` : null);

/** Papers come every other day, and the last one completes the household. */
const arrivalDay = (completeOn: string, place: number, count: number) => addDays(completeOn, -2 * (count - 1 - place));

/** Last season ran from February to April. The checklist is built from last year's return, so its lines are the papers of last year. */
function pastSeason(index: number, items: ChecklistItem[], lastPaperCame?: string): PastSeason {
  const place = ((index * 17) % entries.length) / entries.length;
  const readyOn = lastPaperCame ? `2026-${lastPaperCame}` : addDays("2026-02-02", Math.round(4 + 60 * place ** 0.8));
  const papers = items.map((item, i) => ({ name: itemName(item), on: arrivalDay(readyOn, i, items.length) }));
  return { papers, startedOn: addDays(readyOn, 5), finishedOn: addDays(readyOn, 8) };
}

const matches = (item: ChecklistItem, names: string[] = []) =>
  names.some((name) => name === item.payer || name === item.title || name === item.kind);

/** People send a mix of downloads and phone photos, so the file names are mixed too. */
const fileName = (item: ChecklistItem, n: number) =>
  n % 3 === 0 ? `IMG_${1800 + n}.jpg` : `${(item.title ?? `${item.kind} ${item.payer}`).toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;

function arrivedDocuments(entry: Entry, householdId: string, items: ChecklistItem[], firstNumber: number): TaxDocument[] {
  const arrived = items.filter((item) => !item.notThisYear && !matches(item, entry.missing));
  return arrived.map((item, i) => ({
    id: `${householdId}-file-${i + 1}`,
    householdId,
    fileName: fileName(item, firstNumber + i),
    uploadedOn: arrivalDay(thisYear(entry.until)!, i, arrived.length),
    status: "accepted",
    kind: item.kind,
    payer: item.payer,
    taxYear: TAX_YEAR,
    confidence: "high",
    itemId: item.id,
    reviewReason: null,
    returnReason: null,
    text: null,
    checkedBy: null,
    hasFile: false,
  }));
}

function openQuestion(entry: Entry, householdId: string): Question[] {
  if (!entry.last) return questionsForNewClient(householdId, TAX_YEAR);
  if (!entry.question) return [];
  return [{ id: `${householdId}-question-1`, householdId, text: entry.question, answer: null, ifYes: null }];
}

export function buildSeed(): Data {
  const data: Data = {
    staff: [
      { id: "marisol", name: "Marisol Ortiz", role: "partner" },
      { id: "dan", name: "Dan Merritt", role: "preparer" },
      { id: "nina", name: "Nina Kessel", role: "preparer" },
      { id: "theo", name: "Theo Lindqvist", role: "preparer" },
      { id: "june", name: "June Abara", role: "preparer" },
    ],
    households: [], items: {}, documents: [], questions: [], reminders: [], filings: {}, files: new Map(),
  };

  entries.forEach((entry, index) => {
    const id = entry.name.toLowerCase();
    const state = entry.state ?? "IL";
    const lastYear = entry.last && { ...NOTHING_FILED, ...entry.last };
    const items = buildChecklist(id, lastYear, state).map((item) => ({ ...item, notThisYear: matches(item, entry.notThisYear) }));
    const household: Household = {
      id, name: entry.name, members: entry.members, state, preparerId: entry.preparer, lastYear,
      extension: entry.extension ? {
        askedBy: entry.preparer, askedOn: thisYear(entry.extension.askedOn)!, tax: entry.extension.tax, paid: entry.extension.paid,
        agreed: entry.extension.agreedOn ? { on: thisYear(entry.extension.agreedOn)!, pays: Math.max(0, entry.extension.tax - entry.extension.paid) } : null,
        filedOn: thisYear(entry.extension.filedOn),
      } : null,
      pastSeason: lastYear && pastSeason(index, items, entry.lastPaperCame),
      startedOn: thisYear(entry.started),
      finishedOn: thisYear(entry.finished),
      sentBack: null,
    };
    const documents = arrivedDocuments(entry, id, items, data.documents.length);
    const questions = openQuestion(entry, id);
    data.households.push(household);
    data.items[id] = items;
    data.documents.push(...documents);
    data.questions.push(...questions);

    const sentOn = thisYear(entry.reminded);
    const reminder = checkReminder({ items, documents, questions, reminders: [], today: sentOn ?? "" });
    if (sentOn && reminder.allowed) {
      data.reminders.push({ id: `${id}-reminder-1`, householdId: id, sentOn, sentBy: entry.preparer, text: reminder.text });
    }
  });

  // Papers in the review queue go through the same rules as a live upload.
  for (const paper of papers) {
    if (!paper.uploadedOn) continue;
    const reading = paper.recorded;
    const { itemId, reviewReason } = decide(reading, data.items[paper.householdId], data.documents.filter((d) => d.householdId === paper.householdId), TAX_YEAR);
    data.documents.push({
      id: paper.id, householdId: paper.householdId, fileName: paper.fileName, uploadedOn: paper.uploadedOn,
      status: reviewReason ? "review" : "accepted",
      kind: reading?.kind ?? "other", payer: reading?.payer ?? null, taxYear: reading?.taxYear ?? null, confidence: reading?.confidence ?? null,
      itemId, reviewReason, returnReason: null, text: paper.text && redact(paper.text), checkedBy: null, hasFile: false,
    });
  }
  addFilings(data);
  return data;
}
