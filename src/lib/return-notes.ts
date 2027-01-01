import { taxYear } from "./clock";
import type { ReturnReason } from "./types";

const NOTES: Record<ReturnReason, () => string> = {
  "wrong-year": () => `This one is for another year. Please send the one for ${taxYear()}.`,
  unreadable: () => "We could not read this one. Please take the photo again in good light.",
  "not-needed": () => "We do not need this one. Nothing else to do.",
};

/** What a client reads when the office sends a paper back. The office sees the same words before sending. */
export const returnNote = (reason: ReturnReason) => NOTES[reason]();
