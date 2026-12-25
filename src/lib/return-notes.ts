import { TAX_YEAR } from "./clock";
import type { ReturnReason } from "./types";

/** What a client reads when the office sends a paper back. The office sees the same words before sending. */
export const RETURN_NOTE: Record<ReturnReason, string> = {
  "wrong-year": `This one is for another year. Please send the one for ${TAX_YEAR}.`,
  unreadable: "We could not read this one. Please take the photo again in good light.",
  "not-needed": "We do not need this one. Nothing else to do.",
};
