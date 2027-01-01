import { taxYear as ourYear } from "@/lib/clock";
import type { DocumentView } from "@/lib/office";

export type Mark = { found: string; label: string; isWrong?: boolean };

/** What the AI took from the paper, so a person can check it against the line it came from. */
export function marksOf({ kind, taxYear, payer }: Pick<DocumentView, "kind" | "taxYear" | "payer">): Mark[] {
  const marks: Mark[] = [];
  if (kind !== "other" && kind !== "receipt") marks.push({ found: kind, label: "Type" });
  if (taxYear) marks.push({ found: String(taxYear), label: taxYear === ourYear() ? "Tax year" : "Wrong year", isWrong: taxYear !== ourYear() });
  if (payer) marks.push({ found: payer, label: "From" });
  return marks;
}

/** Splits a line around the marked words. */
export function pieces(line: string, marks: Mark[]) {
  let parts: (string | Mark)[] = [line];
  for (const mark of marks) {
    parts = parts.flatMap((part) => {
      const at = typeof part === "string" ? part.indexOf(mark.found) : -1;
      if (typeof part !== "string" || at === -1) return [part];
      return [part.slice(0, at), mark, part.slice(at + mark.found.length)];
    });
  }
  return parts;
}
