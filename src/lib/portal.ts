import { uuidOf } from "@/company/ids";
import { hasKey } from "./ai/recognize";
import { deadline, extendedDeadline, today } from "./clock";
import { data, ofHousehold } from "./data/store";
import { AppError } from "./errors";
import { balanceOf } from "./extension";
import { invoiceDue, invoiceTotal, signersOf } from "./filing";
import { itemName } from "./forms";
import { acceptsFiles, samplesFor } from "./intake";
import { itemState } from "./readiness";
import { returnNote } from "./return-notes";
import { returnSheet } from "./return-sheet";
import { isDemo } from "./session";
import type { Household, TaxDocument } from "./types";

/** What happened to an upload, in the client's words. Internal reasons and notes stay with the staff. */
function uploadNote(document: TaxDocument) {
  if (document.status === "accepted") return "Received";
  if (document.status === "review") return "A person at our office is checking this one.";
  return returnNote(document.returnReason ?? "unreadable");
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
    signing: signingView(household),
    extension: extensionView(household),
    otherUploads: documents
      .filter((d) => d.itemId === null || d.status === "returned")
      .map((d) => ({ id: d.id, fileName: d.fileName, uploadedOn: d.uploadedOn, note: uploadNote(d), isBeingChecked: d.status === "review", needsAction: d.status === "returned" && d.returnReason !== "not-needed" })),
    questions: questions.map(({ id, text, answer }) => ({ id, text, answer })),
    reminder: lastReminder && household.startedOn === null ? { sentOn: lastReminder.sentOn, text: lastReminder.text } : null,
    isDemo: isDemo(),
    acceptsFiles: acceptsFiles(),
    usesSavedAnswers: !hasKey(),
    samples: samplesFor(household).map(({ id, fileName }) => ({ id, fileName })),
  };
}
export type PortalView = ReturnType<typeof portalView>;

/** The form that gives this client more time, without the office's estimate behind it. */
function extensionView({ extension }: Household) {
  if (!extension) return null;
  return { balance: balanceOf(extension), agreed: extension.agreed, filedOn: extension.filedOn, deadline: deadline(), extendedDeadline: extendedDeadline() };
}

/** What the client signs and pays. Null until a partner has checked the return. */
function signingView(household: Household) {
  const filing = data().filings[household.id];
  if (!filing?.invoice) return null;
  const { checkedBy, signatures, filedOn, answer, invoice } = filing;
  return {
    checkedBy: data().staff.find((s) => s.id === checkedBy)!.name,
    signers: signersOf(household.members).map((name) => ({ name, signedOn: signatures.find((s) => s.name === name)?.on ?? null })),
    sheet: returnSheet(household),
    filedOn,
    acceptedOn: answer?.accepted ? answer.on : null,
    invoice: { number: invoice.number, lines: invoice.lines, total: invoiceTotal(invoice), dueOn: invoiceDue(invoice), paidOn: invoice.paidOn },
  };
}
export type SigningView = NonNullable<ReturnType<typeof signingView>>;

/** One person signs by typing their own name. On a joint return each of the two does it. */
export function signReturn(household: Household, signer: string, typedName: string) {
  const filing = data().filings[household.id];
  if (!filing?.checkedOn) throw new AppError(409, "Your return is not ready to sign yet.");
  if (!signersOf(household.members).includes(signer)) throw new AppError(404, "This person is not on the return.");
  if (filing.signatures.some((s) => s.name === signer)) throw new AppError(409, `${signer} has already signed.`);
  const plain = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
  if (plain(typedName) !== plain(signer)) throw new AppError(400, `Type the full name, ${signer}.`);
  filing.signatures.push({ name: signer, on: today() });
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

  const itemId = uuidOf(`${question.id}-item`);
  const existing = items.findIndex((i) => i.id === itemId);
  if (answer === "yes" && existing === -1) items.push({ ...question.ifYes, id: itemId, payer: null, notThisYear: false });
  if (answer === "no" && existing !== -1 && !documents.some((d) => d.itemId === itemId)) items.splice(existing, 1);
}
