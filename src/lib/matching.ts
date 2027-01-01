import { taxYear } from "./clock";
import { FORM_KINDS } from "./forms";
import { itemState } from "./readiness";
import type { Reading } from "./ai/reading";
import type { ChecklistItem, ReviewReason, TaxDocument } from "./types";

export type Decision = { itemId: string | null; reviewReason: ReviewReason | null };

const plain = (name: string) => name.toLowerCase().replace(/\b(inc|llc|lp|co|corp|na)\b/g, "").replace(/[^a-z0-9]/g, "");
export const samePayer = (a: string, b: string) => plain(a) === plain(b);

/** The line this paper belongs to: same form and same payer, or a line that has no payer yet. */
function findItem(reading: Reading, items: ChecklistItem[]) {
  const sameKind = items.filter((item) => item.kind === reading.kind);
  // Receipts come from many shops, so for them the AI's choice from our list is used.
  if (reading.kind === "receipt") return sameKind.find((item) => item.id === reading.itemId);
  const payer = reading.payer;
  return (payer && sameKind.find((item) => item.payer && samePayer(item.payer, payer))) || sameKind.find((item) => !item.payer);
}

/**
 * The AI only describes a paper. This function decides what happens to it.
 * A line is ticked off when every check passes; anything else goes to a person with the reason.
 */
export function decide(reading: Reading | null, items: ChecklistItem[], documents: TaxDocument[], year = taxYear()): Decision {
  const review = (reviewReason: ReviewReason, itemId: string | null = null): Decision => ({ itemId, reviewReason });

  if (!reading) return review("unreadable");
  if (!FORM_KINDS.includes(reading.kind) || reading.kind === "other") return review("unknown-type");

  const item = findItem(reading, items);
  const alreadyIn = item && itemState(item, documents) === "received";
  // A line that is already ticked keeps its tick while the second paper is checked.
  const suggested = item && !alreadyIn ? item.id : null;

  if (reading.taxYear !== null && reading.taxYear !== year) return review("wrong-year", suggested);
  if (reading.confidence !== "high") return review("unsure", suggested);
  if (reading.taxYear === null) return review("no-year", suggested);
  if (alreadyIn) return review("duplicate");
  if (!item) return review(items.some((i) => i.kind === reading.kind) ? "new-payer" : "not-on-list");
  return { itemId: item.id, reviewReason: null };
}
