import { deadline, extendedDeadline } from "./clock";
import type { ChecklistItem, Household, Question, TaxDocument } from "./types";

export type ItemState = "received" | "review" | "missing" | "not-this-year";

/** Always worked out from the documents, so two uploads of one form can never count twice. */
export function itemState(item: ChecklistItem, documents: TaxDocument[]): ItemState {
  const mine = documents.filter((d) => d.itemId === item.id);
  if (mine.some((d) => d.status === "accepted")) return "received";
  if (mine.some((d) => d.status === "review")) return "review";
  return item.notThisYear ? "not-this-year" : "missing";
}

export type Readiness = {
  missing: number;
  /** Uploads a person still has to look at. Any one of them may change the return. */
  toCheck: number;
  answers: number;
  open: number;
  /** Nothing was asked for, which is not the same as everything having arrived. */
  noChecklist: boolean;
  group: "ready" | "one" | "more";
};

export function readinessOf(items: ChecklistItem[], documents: TaxDocument[], questions: Question[]): Readiness {
  const missing = items.filter((item) => itemState(item, documents) === "missing").length;
  const toCheck = documents.filter((d) => d.status === "review").length;
  const answers = questions.filter((q) => q.answer === null).length;
  const open = missing + toCheck + answers;
  const noChecklist = items.length === 0 && open === 0;
  const group = noChecklist ? "more" : open === 0 ? "ready" : open === 1 ? "one" : "more";
  return { missing, toCheck, answers, open, noChecklist, group };
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What stands between a household and its return, in two or three words. */
export function waitingFor({ missing, toCheck, answers, open, noChecklist }: Readiness) {
  if (noChecklist) return "A checklist";
  if (open === 0) return "Nothing";
  if (missing === open) return count(missing, "document");
  if (toCheck === open) return "Our check";
  if (answers === open) return count(answers, "answer");
  return `${open} things`;
}

export const deadlineOf = (household: Pick<Household, "extensionFiled">) => (household.extensionFiled ? extendedDeadline() : deadline());

/** The day the last paper arrived. */
export const lastUpload = (documents: TaxDocument[]) => documents.map((d) => d.uploadedOn).sort().at(-1) ?? null;

type Queued = { deadline: string; since: string | null; name: string };

/** Nearest deadline first; with the same deadline, whoever has waited longest. */
export const byDeadline = (a: Queued, b: Queued) =>
  a.deadline.localeCompare(b.deadline) || (a.since ?? "").localeCompare(b.since ?? "") || a.name.localeCompare(b.name);
