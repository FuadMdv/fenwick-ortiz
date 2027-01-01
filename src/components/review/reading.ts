import { taxYear as ourYear } from "@/lib/clock";
import type { ReviewView } from "@/lib/office";
import { samePayer } from "@/lib/matching";

export type Paper = ReviewView["documents"][number];

/** One thing the AI read, and how it compares with the client's checklist. */
export type Finding = {
  name: "Type" | "Tax year" | "From";
  verdict: string;
  isProblem: boolean;
  /** What the AI read, when the paper on screen does not say it letter for letter. */
  guess: string | null;
};
/** One box of the paper: a printed label, the text next to it, and what the AI read there. */
export type PaperRow = { label: string | null; value: string; found: string | null; finding: Finding | null };

type Read = { finding: Finding; word: string | null };

/** Printed forms put wide gaps between a label and its value. The first line is the title, so its parts stay apart. */
function rowsOf(text: string): PaperRow[] {
  return text.split("\n").flatMap((line, i) => {
    const parts = line.split(/\s{2,}/).filter(Boolean);
    const row = (value: string, label: string | null = null): PaperRow => ({ label, value, found: null, finding: null });
    return i === 0 || parts.length < 2 ? parts.map((part) => row(part)) : [row(parts.slice(1).join(" "), parts[0])];
  });
}

const letters = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "Tam r ck Fo ds" can be "Tamarack Foods": every letter left stands in the right order, and most of them are left. */
export function isDamaged(text: string, word: string) {
  const left = letters(text);
  const whole = letters(word);
  let at = 0;
  for (const letter of whole) if (letter === left[at]) at += 1;
  return at === left.length && left.length >= whole.length * 0.7;
}

function compare({ kind, taxYear, payer, lines }: Paper): Read[] {
  const sameKind = lines.filter((line) => line.kind === kind);
  const line = payer && sameKind.find((l) => l.payer && samePayer(l.payer, payer));
  const read = (name: Finding["name"], word: string | null, verdict: string, isProblem: boolean): Read => ({ word, finding: { name, verdict, isProblem, guess: null } });

  // A paper that is no tax form owes us no year and no payer.
  if (kind === "other") return [read("Type", null, "Not a form we know", true)];
  return [
    read("Type", kind, sameKind.length > 0 ? "On the checklist" : "Not on the checklist", sameKind.length === 0),
    taxYear === null ? read("Tax year", null, "Not found", true)
      : read("Tax year", String(taxYear), taxYear === ourYear() ? "The year we need" : `We need ${ourYear()}`, taxYear !== ourYear()),
    payer === null ? read("From", null, "Not found", true)
      : line ? read("From", payer, line.state === "received" ? "We already have this one" : "On the checklist", line.state === "received")
        : read("From", payer, kind === "receipt" ? "A receipt can come from anyone" : "New this year", kind !== "receipt"),
  ];
}

/** Puts every finding on the box it was read from. What has no box comes back on its own. */
export function readPaper(paper: Paper): { rows: PaperRow[]; unplaced: Finding[] } {
  const rows = rowsOf(paper.text ?? "");
  const unplaced: Finding[] = [];
  for (const { finding, word } of compare(paper)) {
    const isFree = (row: PaperRow) => row.finding === null;
    const exact = word && rows.find((row) => isFree(row) && row.value.includes(word));
    const damaged = word && !exact && rows.find((row) => isFree(row) && isDamaged(row.value, word));
    if (exact) Object.assign(exact, { found: word, finding });
    else if (damaged) Object.assign(damaged, { found: damaged.value, finding: { ...finding, guess: word } });
    else unplaced.push({ ...finding, guess: word });
  }
  return { rows, unplaced };
}
