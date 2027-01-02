import { addDays, deadline, daysBetween } from "./clock";
import { itemName } from "./forms";
import { itemState } from "./readiness";
import { SAME_WEEKDAY_LAST_YEAR } from "./season";
import type { ChecklistItem, Extension, Household, TaxDocument } from "./types";

/* Form 4868: six more months to file a return. It gives no more time to pay. */

/** From the last paper to a signed return: eight days of work, as last year, and two for the signatures. */
export const DAYS_FROM_LAST_PAPER = 10;
export const lastDayForPapers = () => addDays(deadline(), -DAYS_FROM_LAST_PAPER);

export type ExtensionStep = "none" | "client" | "file" | "filed";

/** Always worked out from what happened, never stored. */
export function extensionStep(extension: Extension | null): ExtensionStep {
  if (!extension) return "none";
  if (extension.filedOn) return "filed";
  return extension.agreed ? "file" : "client";
}

/** What is still owed on April 15. */
export const balanceOf = ({ tax, paid }: Pick<Extension, "tax" | "paid">) => Math.max(0, tax - paid);

/** The missing paper that will come last, if it takes as long as last year. Null when last year says nothing. */
export function lastPaperExpected({ pastSeason }: Pick<Household, "pastSeason">, items: ChecklistItem[], documents: TaxDocument[]) {
  const missing = new Set(items.filter((item) => itemState(item, documents) === "missing").map(itemName));
  const last = pastSeason?.papers.filter(({ name }) => missing.has(name)).sort((a, b) => a.on.localeCompare(b.on)).at(-1);
  return last ? { name: last.name, on: addDays(last.on, -SAME_WEEKDAY_LAST_YEAR) } : null;
}

/** How far a day is on the way from one day to another, from 0 to 1. */
export const shareOfWay = (day: string, from: string, to: string) => Math.min(1, Math.max(0, daysBetween(from, day) / Math.max(1, daysBetween(from, to))));
