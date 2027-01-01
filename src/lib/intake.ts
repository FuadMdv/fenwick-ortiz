import { randomUUID } from "node:crypto";
import { papers } from "./ai/papers";
import type { Reading } from "./ai/reading";
import { recognize } from "./ai/recognize";
import { mayCallClaude } from "./claude-limit";
import { today } from "./clock";
import { changeData, data, ofHousehold, type StoredFile } from "./data/store";
import { AppError } from "./errors";
import { itemName } from "./forms";
import { decide } from "./matching";
import { pdfText } from "./pdf-text";
import { redact } from "./redact";
import { isDemo } from "./session";
import { isPublicDemo } from "./shared-state";
import type { ChecklistItem, Household, TaxDocument } from "./types";

type Upload = { fileName: string; text: string | null; reading: Reading | null; file?: StoredFile };

/** The answer to one upload, shown right after it is sent. */
function resultOf(document: TaxDocument, items: ChecklistItem[]) {
  const item = items.find((i) => i.id === document.itemId);
  return document.status === "accepted" && item
    ? { ticked: true, text: `${document.fileName} is your ${itemName(item)}. We ticked it off.` }
    : { ticked: false, text: `We got ${document.fileName}. A person at our office will check it.` };
}

/** Runs after the AI has answered, on the checklist as it is now: another upload may have arrived meanwhile. */
const save = (householdId: string, { fileName, text, reading, file }: Upload) => changeData(() => {
  requireOpen(data().households.find((h) => h.id === householdId)!);
  const { items, documents } = ofHousehold(householdId);
  const { itemId, reviewReason } = decide(reading, items, documents);
  const item = items.find((i) => i.id === itemId);
  if (item && !reviewReason && item.kind !== "receipt") item.payer ??= reading?.payer ?? null;

  const document: TaxDocument = {
    id: randomUUID(),
    householdId,
    fileName,
    uploadedOn: today(),
    status: reviewReason ? "review" : "accepted",
    kind: reading?.kind ?? "other",
    payer: reading?.payer ?? null,
    taxYear: reading?.taxYear ?? null,
    confidence: reading?.confidence ?? null,
    itemId,
    reviewReason,
    returnReason: null,
    text,
    checkedBy: null,
    hasFile: Boolean(file),
  };
  data().documents.push(document);
  if (file) data().files.set(document.id, file);
  return resultOf(document, items);
});

function requireOpen(household: Household) {
  if (household.finishedOn) throw new AppError(409, "Your return is finished, so new papers cannot be added.");
}

/** The public demo is open to strangers, so nobody can leave a real tax paper there. It takes the samples only. */
export const acceptsFiles = () => !isDemo() || !isPublicDemo();

async function readWords({ type, bytes }: StoredFile) {
  if (type === "text/plain") return new TextDecoder().decode(bytes);
  return type === "application/pdf" ? pdfText(bytes) : null;
}

/** A file from the client's own device. Without readable text it goes straight to a person. */
export async function receiveFile(household: Household, fileName: string, file: StoredFile) {
  requireOpen(household);
  const words = await readWords(file);
  const text = words && redact(words);
  const reading = text && (await mayCallClaude()) ? await recognize(text, ofHousehold(household.id).items) : null;
  return save(household.id, { fileName, text, reading, file });
}

/** Sample papers this household has not sent yet. */
export const samplesFor = (household: Household) =>
  papers.filter((p) => p.householdId === household.id && !p.uploadedOn && !ofHousehold(household.id).documents.some((d) => d.fileName === p.fileName));

export async function receiveSample(household: Household, paperId: string) {
  requireOpen(household);
  const paper = samplesFor(household).find((p) => p.id === paperId);
  if (!paper) throw new AppError(404, "This sample was not found.");
  const text = paper.text && redact(paper.text);
  const reading = text && (await mayCallClaude()) ? await recognize(text, ofHousehold(household.id).items) : paper.recorded;
  return save(household.id, { fileName: paper.fileName, text, reading });
}
