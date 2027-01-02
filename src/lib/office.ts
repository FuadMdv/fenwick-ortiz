import { randomUUID } from "node:crypto";
import { documentFor, householdFor, requirePartner, visibleHouseholds } from "./access";
import { addDays, deadline, daysBetween, today } from "./clock";
import { data, ofHousehold } from "./data/store";
import { AppError } from "./errors";
import { countExtensionsForUs, countLate } from "./extension-office";
import { lastYearAhead, seasonField, type FieldPaper } from "./field";
import { fileLink } from "./file-links";
import { countForUs, filingRow } from "./filing-office";
import { FORM_KINDS, itemName, CHECKLIST_KINDS, type FormKind } from "./forms";
import { byDeadline, deadlineOf, itemState, lastUpload, readinessOf, waitingFor, type ItemState } from "./readiness";
import { checkReminder } from "./reminders";
import { isDemo } from "./session";
import { countsOn, pastProgress, SAME_WEEKDAY_LAST_YEAR, seasonCurves, seasonDays, type Progress } from "./season";
import type { ChecklistItem, Household, ReturnReason, Staff, TaxDocument } from "./types";

/* ---------- Views: exactly what a screen shows, already limited to what this person may see ---------- */

const staffName = (id: string) => data().staff.find((s) => s.id === id)?.name ?? "";
const stageOf = (h: Household) => (h.finishedOn ? "Finished" : h.startedOn ? "In preparation" : "Not started");

/** The papers of one form. Null when this household does not need the form. */
export type Cell = {
  state: "in" | "missing" | "check" | "not-this-year";
  arrived: number;
  expected: number;
  /** The day the last one came in. */
  lastOn: string | null;
  papers: { name: string; state: ItemState; on: string | null }[];
} | null;

function cellFor(kind: FormKind, items: ChecklistItem[], documents: TaxDocument[]): Cell {
  const papers = items.filter((item) => item.kind === kind).map((item) => ({
    name: itemName(item),
    state: itemState(item, documents),
    on: documents.find((d) => d.itemId === item.id && d.status === "accepted")?.uploadedOn ?? null,
  }));
  // Uploads that fit no line still show up under their form.
  const strays = documents.filter((d) => d.status === "review" && d.kind === kind && d.itemId === null);
  papers.push(...strays.map((d) => ({ name: d.fileName, state: "review" as const, on: d.uploadedOn })));
  if (papers.length === 0) return null;

  const has = (state: ItemState) => papers.some((paper) => paper.state === state);
  const arrived = papers.filter((paper) => paper.state === "received").length;
  return {
    state: has("missing") ? "missing" : has("review") ? "check" : arrived > 0 ? "in" : "not-this-year",
    arrived,
    expected: papers.filter((paper) => paper.state !== "not-this-year").length,
    lastOn: papers.filter((paper) => paper.state === "received").map((paper) => paper.on!).sort().at(-1) ?? null,
    papers,
  };
}

function summary(household: Household) {
  const records = ofHousehold(household.id);
  const { items, documents, questions } = records;
  const readiness = readinessOf(items, documents, questions);
  return {
    id: household.id,
    name: household.name,
    members: household.members,
    preparer: staffName(household.preparerId),
    stage: stageOf(household),
    startedOn: household.startedOn,
    finishedOn: household.finishedOn,
    group: readiness.group,
    waitingFor: waitingFor(readiness),
    missingNames: items.filter((item) => itemState(item, documents) === "missing").map(itemName),
    noChecklist: readiness.noChecklist,
    toCheck: readiness.toCheck,
    answers: readiness.answers,
    arrived: items.filter((item) => itemState(item, documents) === "received").length,
    expected: items.filter((item) => itemState(item, documents) !== "not-this-year").length,
    deadline: deadlineOf(household),
    since: lastUpload(documents),
    /** Who has to move first. Only when nothing is left for the client is it up to us. */
    heldBy: readiness.missing + readiness.answers > 0 ? "client" as const : "office" as const,
    reminder: checkReminder({ ...records, today: today() }),
    cells: CHECKLIST_KINDS.map((kind) => cellFor(kind, items, documents)),
  };
}
export type HouseholdSummary = ReturnType<typeof summary>;

const nameOfPaper = (document: TaxDocument, items: ChecklistItem[]) =>
  document.kind === "other" ? document.fileName : itemName(items.find((item) => item.id === document.itemId) ?? { kind: document.kind, payer: document.payer, title: null });

/** Every paper that came in, the last one on top. */
function latestPapers(households: Household[]) {
  return households
    .flatMap(({ id, name }) => {
      const { items, documents } = ofHousehold(id);
      return documents.map((d) => ({ id: d.id, name: nameOfPaper(d, items), household: { id, name }, on: d.uploadedOn, needsPerson: d.status === "review" }));
    })
    .sort((a, b) => b.on.localeCompare(a.on));
}

/** The papers one household sent, the ones it still owes, and what it sent last year from here on. The last one sent completed it, if nothing is open any more. */
function fieldPapersOf(household: Household): FieldPaper[] {
  const { items, documents } = ofHousehold(household.id);
  const completeOn = progressOf(household).readyOn;
  const last = documents.findLast((d) => d.uploadedOn === completeOn);
  const arrived = documents.map((d): FieldPaper => ({
    id: d.id,
    householdId: household.id,
    name: nameOfPaper(d, items),
    on: d.uploadedOn,
    state: d === last ? "completes" : "other",
  }));
  const missing = items.filter((item) => !household.startedOn && itemState(item, documents) === "missing").map((item): FieldPaper => ({
    id: item.id, householdId: household.id, name: itemName(item), on: deadlineOf(household), state: "missing",
  }));
  const lastYear = household.pastSeason ? lastYearAhead(household.id, household.pastSeason, today()) : [];
  return [...arrived, ...lastYear, ...missing];
}

/** The home screen: papers by week, returns nobody has started, and one upload that is ready to file. */
export function queueView(viewer: Staff) {
  const households = visibleHouseholds(viewer);
  const lastYear = households.flatMap((h) => (h.pastSeason ? pastProgress(h.pastSeason) : []));
  return {
    today: today(),
    daysLeft: daysBetween(today(), deadline()),
    mayBeLate: countLate(viewer),
    /** In the order they should be worked on. */
    rows: households.filter((h) => !h.startedOn).map(summary).sort(byDeadline),
    total: households.length,
    started: households.filter((h) => h.startedOn && !h.finishedOn).length,
    finished: households.filter((h) => h.finishedOn).length,
    completeByNowLastYear: countsOn(addDays(today(), SAME_WEEKDAY_LAST_YEAR), lastYear).papersIn,
    field: seasonField(households.flatMap(fieldPapersOf)),
    names: Object.fromEntries(households.map((h) => [h.id, { name: h.name, preparer: staffName(h.preparerId), stage: stageOf(h) }])),
    toCheck: documentsToCheck(viewer).length,
    latest: latestPapers(households),
    filing: filingView(viewer),
  };
}
export type QueueView = ReturnType<typeof queueView>;

export function householdsView(viewer: Staff) {
  return { rows: visibleHouseholds(viewer).map(summary).sort((a, b) => a.name.localeCompare(b.name)) };
}
export type HouseholdsView = ReturnType<typeof householdsView>;

function documentView(document: TaxDocument) {
  const { id, fileName, uploadedOn, status, kind, payer, taxYear, confidence, itemId, reviewReason, text, checkedBy, hasFile } = document;
  return {
    id, fileName, uploadedOn, status, kind, payer, taxYear, confidence, itemId, reviewReason, text,
    checkedBy: checkedBy && staffName(checkedBy),
    fileUrl: hasFile ? fileLink(id) : null,
  };
}
export type DocumentView = ReturnType<typeof documentView>;

export function householdView(viewer: Staff, id: string) {
  const household = householdFor(viewer, id);
  const { items, documents, questions, reminders } = ofHousehold(id);
  return {
    ...summary(household),
    state: household.state,
    dependents: household.lastYear?.dependents ?? 0,
    isNew: household.lastYear === null,
    isExtended: Boolean(household.extension?.filedOn),
    filingStep: filingRow(household)?.step ?? null,
    sentBack: household.sentBack && { note: household.sentBack.note, by: staffName(household.sentBack.by) },
    preparerId: household.preparerId,
    // Only a partner may hand a household to someone else.
    preparers: viewer.role === "partner" ? data().staff.filter((s) => s.role === "preparer").map(({ id, name }) => ({ id, name })) : [],
    lines: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      name: itemName(item),
      reason: item.reason,
      state: itemState(item, documents),
      document: documents.filter((d) => d.itemId === item.id && d.status !== "returned").map(documentView)[0] ?? null,
    })),
    otherDocuments: documents.filter((d) => d.itemId === null || d.status === "returned").map(documentView),
    questions: questions.map(({ id, text, answer }) => ({ id, text, answer })),
    reminders: reminders.map((r) => ({ id: r.id, sentOn: r.sentOn, sentBy: staffName(r.sentBy), text: r.text })).reverse(),
  };
}
export type HouseholdView = ReturnType<typeof householdView>;

const documentsToCheck = (viewer: Staff) => {
  const visible = new Set(visibleHouseholds(viewer).map((h) => h.id));
  return data().documents.filter((d) => d.status === "review" && visible.has(d.householdId)).sort((a, b) => a.uploadedOn.localeCompare(b.uploadedOn));
};

/** What a new checklist line is called when it is made from this paper. */
const titleOfNewLine = (kind: FormKind, payer: string | null) => (kind === "receipt" ? (payer ? `Receipt from ${payer}` : "Another receipt") : null);

/**
 * The oldest upload the sorter read without doubt and that only lacks a line on the checklist.
 * Anything else in the queue needs a closer look, so it is never offered for filing in one click.
 */
function filingView(viewer: Staff) {
  const document = documentsToCheck(viewer).find((d) => d.reviewReason === "new-payer" || d.reviewReason === "not-on-list");
  if (!document) return null;
  const household = householdFor(viewer, document.householdId);
  const { items, documents } = ofHousehold(household.id);
  const { kind, payer } = document;
  return {
    document: documentView(document),
    household: { id: household.id, name: household.name },
    newLine: itemName({ kind, payer, title: titleOfNewLine(kind, payer) }),
    lines: items.map((item) => ({ id: item.id, name: itemName(item), state: itemState(item, documents) })),
  };
}
export type FilingView = NonNullable<ReturnType<typeof filingView>>;

export function reviewView(viewer: Staff) {
  return {
    documents: documentsToCheck(viewer).map((document) => {
      const { items, documents } = ofHousehold(document.householdId);
      const household = householdFor(viewer, document.householdId);
      return {
        ...documentView(document),
        household: { id: household.id, name: household.name },
        newLine: itemName({ kind: document.kind, payer: document.payer, title: titleOfNewLine(document.kind, document.payer) }),
        lines: items.map((item) => ({ id: item.id, kind: item.kind, payer: item.payer, name: itemName(item), state: itemState(item, documents) })),
      };
    }),
  };
}
export type ReviewView = ReturnType<typeof reviewView>;

function progressOf(household: Household): Progress {
  const { items, documents, questions } = ofHousehold(household.id);
  const isReady = Boolean(household.startedOn) || readinessOf(items, documents, questions).group === "ready";
  return { readyOn: isReady ? lastUpload(documents) : null, startedOn: household.startedOn, finishedOn: household.finishedOn };
}

/** Firm-wide numbers, so only partners get them. The first group is the whole firm, then one per preparer. */
export function seasonView(viewer: Staff) {
  requirePartner(viewer);
  const { households, staff } = data();
  const group = (id: string, name: string, members: Household[]) => ({
    id,
    name,
    households: members.length,
    ...seasonCurves(members.map(progressOf), members.flatMap((h) => (h.pastSeason ? pastProgress(h.pastSeason) : [])), today()),
  });
  return {
    today: today(),
    days: seasonDays(),
    groups: [
      group("everyone", "Everyone", households),
      ...staff.filter((s) => s.role === "preparer").map((s) => group(s.id, s.name, households.filter((h) => h.preparerId === s.id))),
    ],
  };
}
export type SeasonView = ReturnType<typeof seasonView>;

export function menuView(viewer: Staff) {
  return {
    person: viewer,
    /** Everyone to switch to in the demo. Null in a real office, where people sign in. */
    people: isDemo() ? data().staff.map(({ id, name, role }) => ({ id, name, role })) : null,
    ready: visibleHouseholds(viewer).map(summary).filter((h) => h.stage === "Not started" && h.group === "ready").length,
    toCheck: documentsToCheck(viewer).length,
    toFile: countForUs(viewer),
    toExtend: countExtensionsForUs(viewer),
  };
}
export type MenuView = ReturnType<typeof menuView>;

/* ---------- Actions ---------- */

export function startReturn(viewer: Staff, id: string) {
  const household = householdFor(viewer, id);
  const { items, documents, questions } = ofHousehold(id);
  if (household.startedOn) throw new AppError(409, "This return is already started.");
  if (readinessOf(items, documents, questions).group !== "ready") throw new AppError(409, "This return is still waiting for something.");
  household.startedOn = today();
}

export function finishReturn(viewer: Staff, id: string) {
  const household = householdFor(viewer, id);
  const { documents } = ofHousehold(id);
  if (!household.startedOn || household.finishedOn) throw new AppError(409, "Only a return in preparation can be finished.");
  if (documents.some((d) => d.status === "review")) throw new AppError(409, "A new upload is waiting for a check. Look at it first.");
  household.finishedOn = today();
  household.sentBack = null;
  data().filings[id] = { checkedBy: null, checkedOn: null, signatures: [], filedOn: null, answer: null, invoice: null };
}

export function assignPreparer(viewer: Staff, id: string, preparerId: string) {
  requirePartner(viewer);
  const household = householdFor(viewer, id);
  if (!data().staff.some((s) => s.id === preparerId && s.role === "preparer")) throw new AppError(400, "Choose a preparer from the list.");
  household.preparerId = preparerId;
}

/** Sends to every household on the list that may be reminded today and says how many that was. */
export function sendReminders(viewer: Staff, ids: string[]) {
  const households = [...new Set(ids)].map((id) => householdFor(viewer, id));
  let sent = 0;
  for (const household of households) {
    const check = checkReminder({ ...ofHousehold(household.id), today: today() });
    if (household.startedOn || !check.allowed) continue;
    data().reminders.push({ id: randomUUID(), householdId: household.id, sentOn: today(), sentBy: viewer.id, text: check.text });
    sent += 1;
  }
  return sent;
}

export type ReviewDecision =
  /** Takes back a paper that was filed wrongly, by the AI or by a person. */
  | { action: "reopen" }
  | { action: "return"; reason: ReturnReason }
  /** `line` is a checklist line, "new" to add one, or "extra" to keep the paper without ticking anything. */
  | { action: "file"; kind: (typeof FORM_KINDS)[number]; payer: string | null; line: string };

export function resolveDocument(viewer: Staff, documentId: string, decision: ReviewDecision) {
  const document = documentFor(viewer, documentId);

  if (decision.action === "reopen") {
    if (document.status !== "accepted") throw new AppError(409, "Only a filed document can be checked again.");
    if (householdFor(viewer, document.householdId).finishedOn) throw new AppError(409, "This return is already finished.");
    Object.assign(document, { status: "review", reviewReason: "reopened", checkedBy: null });
    return;
  }
  if (document.status !== "review") throw new AppError(409, "Someone has already checked this document.");

  if (decision.action === "return") {
    Object.assign(document, { status: "returned", returnReason: decision.reason, reviewReason: null, itemId: null, checkedBy: viewer.id });
    return;
  }

  const { items, documents } = ofHousehold(document.householdId);
  const { kind, payer, line } = decision;
  let itemId: string | null = null;

  if (line === "new") {
    if (kind === "other") throw new AppError(400, "Choose the type of document first.");
    itemId = randomUUID();
    items.push({ id: itemId, kind, payer, title: titleOfNewLine(kind, payer), reason: "You sent this one yourself.", notThisYear: false });
  } else if (line !== "extra") {
    const item = items.find((i) => i.id === line);
    if (!item || item.kind !== kind) throw new AppError(400, "This line does not match the type of document.");
    if (itemState(item, documents) === "received") throw new AppError(409, "This line is already ticked off.");
    if (kind !== "receipt") item.payer ??= payer;
    itemId = item.id;
  }
  Object.assign(document, { status: "accepted", reviewReason: null, kind, payer, itemId, checkedBy: viewer.id });
}
