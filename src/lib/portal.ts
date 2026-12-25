import { hasKey } from "./ai/recognize";
import { data, ofHousehold } from "./data/store";
import { AppError } from "./errors";
import { itemName } from "./forms";
import { acceptsFiles, samplesFor } from "./intake";
import { itemState } from "./readiness";
import { RETURN_NOTE } from "./return-notes";
import type { Household, TaxDocument } from "./types";

/** What happened to an upload, in the client's words. Internal reasons and notes stay with the staff. */
function uploadNote(document: TaxDocument) {
  if (document.status === "accepted") return "Received";
  if (document.status === "review") return "A person at our office is checking this one.";
  return RETURN_NOTE[document.returnReason ?? "unreadable"];
}

/** Everything a client may see. Built field by field, so nothing new leaks in by accident. */
export function portalView(household: Household) {
  const { items, documents, questions, reminders } = ofHousehold(household.id);
  const lines = items.map((item) => {
    const document = documents.find((d) => d.itemId === item.id && d.status !== "returned");
    return {
      id: item.id,
      name: itemName(item),
      reason: item.reason,
      state: itemState(item, documents),
      fileName: document?.fileName ?? null,
      uploadedOn: document?.uploadedOn ?? null,
    };
  });
  const lastReminder = reminders.toSorted((a, b) => b.sentOn.localeCompare(a.sentOn))[0];
  const preparer = data().staff.find((s) => s.id === household.preparerId)!;
  return {
    household: { id: household.id, name: household.name, members: household.members },
    preparer: preparer.name,
    isNew: household.lastYear === null,
    stage: household.finishedOn ? "finished" : household.startedOn ? "started" : "collecting",
    lines,
    otherUploads: documents
      .filter((d) => d.itemId === null || d.status === "returned")
      .map((d) => ({ id: d.id, fileName: d.fileName, uploadedOn: d.uploadedOn, note: uploadNote(d), isBeingChecked: d.status === "review", needsAction: d.status === "returned" && d.returnReason !== "not-needed" })),
    questions: questions.map(({ id, text, answer }) => ({ id, text, answer })),
    reminder: lastReminder && household.startedOn === null ? { sentOn: lastReminder.sentOn, text: lastReminder.text } : null,
    acceptsFiles: acceptsFiles(),
    usesSavedAnswers: !hasKey(),
    samples: samplesFor(household).map(({ id, fileName }) => ({ id, fileName })),
  };
}
export type PortalView = ReturnType<typeof portalView>;

/** The answer to one upload, shown right after it is sent. */
export function uploadResult(document: TaxDocument) {
  const item = data().items[document.householdId].find((i) => i.id === document.itemId);
  return document.status === "accepted" && item
    ? { ticked: true, text: `${document.fileName} is your ${itemName(item)}. We ticked it off.` }
    : { ticked: false, text: `We got ${document.fileName}. A person at our office will check it.` };
}

function requireOpen(household: Household) {
  if (household.finishedOn) throw new AppError(409, "Your return is finished. Please talk to your preparer.");
}

export function setNotThisYear(household: Household, itemId: string, notThisYear: boolean) {
  requireOpen(household);
  const { items, documents } = ofHousehold(household.id);
  const item = items.find((i) => i.id === itemId);
  if (!item) throw new AppError(404, "This line was not found.");
  if (itemState(item, documents) === "received") throw new AppError(409, "This document is already in.");
  item.notThisYear = notThisYear;
}

/** A yes may add a line to the checklist. Changing it to no takes the line away again, unless a paper already sits on it. */
export function answerQuestion(household: Household, questionId: string, answer: "yes" | "no") {
  requireOpen(household);
  const { questions, documents, items } = ofHousehold(household.id);
  const question = questions.find((q) => q.id === questionId);
  if (!question) throw new AppError(404, "This question was not found.");
  question.answer = answer;
  if (!question.ifYes) return;

  const itemId = `${question.id}-item`;
  const existing = items.findIndex((i) => i.id === itemId);
  if (answer === "yes" && existing === -1) items.push({ ...question.ifYes, id: itemId, payer: null, notThisYear: false });
  if (answer === "no" && existing !== -1 && !documents.some((d) => d.itemId === itemId)) items.splice(existing, 1);
}
