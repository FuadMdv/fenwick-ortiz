import { addDays, daysBetween, shortDay } from "./clock";
import { itemName } from "./forms";
import { itemState } from "./readiness";
import type { ChecklistItem, Question, Reminder, TaxDocument } from "./types";

export const DAYS_BETWEEN_REMINDERS = 7;

export type ReminderCheck = { allowed: true; text: string } | { allowed: false; why: string };

type Situation = { items: ChecklistItem[]; documents: TaxDocument[]; questions: Question[]; reminders: Reminder[]; today: string };

/** Decides whether a household may be reminded today, and writes the message from its open lines. */
export function checkReminder({ items, documents, questions, reminders, today }: Situation): ReminderCheck {
  // Lines marked "not this year" are not "missing", so nobody is asked for them again.
  const missing = items.filter((item) => itemState(item, documents) === "missing");
  const answers = questions.filter((q) => q.answer === null).length;
  if (missing.length === 0 && answers === 0) return { allowed: false, why: "Nothing to ask the client for." };

  const last = reminders.map((r) => r.sentOn).sort().at(-1);
  if (last && daysBetween(last, today) < DAYS_BETWEEN_REMINDERS) {
    return { allowed: false, why: `Last reminder was on ${shortDay(last)}. The next one can go out on ${shortDay(addDays(last, DAYS_BETWEEN_REMINDERS))}.` };
  }

  const asks = [
    missing.length > 0 && `We still need: ${missing.map(itemName).join(", ")}.`,
    answers > 0 && `Please answer ${answers === 1 ? "one short question" : `${answers} short questions`}.`,
  ];
  return { allowed: true, text: asks.filter(Boolean).join(" ") };
}
