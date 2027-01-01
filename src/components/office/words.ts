import { taxYear } from "@/lib/clock";
import type { PaperKind } from "@/components/Tiles";
import type { StageId } from "@/lib/stages";
import type { FilingStep } from "@/lib/filing";
import type { ItemState } from "@/lib/readiness";
import type { Confidence, ReturnReason, ReviewReason } from "@/lib/types";

export const STATE_NAME: Record<ItemState, string> = { received: "In", review: "To check", missing: "Missing", "not-this-year": "Not this year" };

/** Where a finished return stands, in a few words. */
export const FILING_STEP: Record<FilingStep, string> = {
  check: "Partner check", sign: "With the client to sign", file: "Signed, ready to file", sent: "Sent to the IRS", rejected: "Rejected by the IRS", accepted: "Accepted by the IRS",
};

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
/** "Nine returns": small numbers as words, for the first words of a heading. */
export const countInWords = (n: number, word: string) => `${NUMBERS[n] ?? n} ${word}${n === 1 ? "" : "s"}`;

export const CONFIDENCE_NAME: Record<Confidence, string> = { high: "High", medium: "Medium", low: "Low" };

/** Why a paper is in the queue: a short form for the list and a full sentence for the paper itself. */
export const REVIEW_REASON: Record<ReviewReason, { short: string; full: string }> = {
  unreadable: { short: "No text to read", full: "No text could be read from this file, so the AI did not look at it." },
  unsure: { short: "The AI is not sure", full: "Parts of this paper are hard to read. The AI made a suggestion but is not sure." },
  "unknown-type": { short: "Not a tax form", full: "This does not look like any document on our list." },
  "wrong-year": { short: "Another tax year", full: "This paper is for a year we do not need." },
  "no-year": { short: "No tax year", full: "The tax year could not be found on this paper." },
  duplicate: { short: "Already have one", full: "This line is already ticked off. This may be a second copy or a corrected form." },
  "new-payer": { short: "New payer", full: "This payer was not on last year's return." },
  "not-on-list": { short: "Not on the checklist", full: "This client did not have this type of document last year." },
  reopened: { short: "Second look", full: "Someone at the office asked for a second look at this one." },
};

export const returnReasons = (): { id: ReturnReason; label: string }[] => [
  { id: "wrong-year", label: `Ask for the ${taxYear()} one` },
  { id: "unreadable", label: "Ask for a clearer photo" },
  { id: "not-needed", label: "Tell them it is not needed" },
];

export const initials = (name: string) => name.split(" ").map((word) => word[0]).join("");

/** "1 return", "9 returns". */
export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The small paper that stands for a stage. */
export const STAGE_PAPER: Record<StageId, PaperKind> = { ready: "ready", working: "marked", waiting: "missing", finished: "signed" };
