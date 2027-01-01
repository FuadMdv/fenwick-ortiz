import { taxYear } from "./clock";
import type { FormKind } from "./forms";
import type { ChecklistItem, LastYearReturn, Question } from "./types";

type Draft = Pick<ChecklistItem, "kind" | "payer" | "title" | "reason">;

const form = (kind: FormKind, payers: string[], reason: (payer: string) => string): Draft[] =>
  payers.map((payer) => ({ kind, payer, title: null, reason: reason(payer) }));

const receipt = (needed: boolean, title: string, reason: string): Draft[] =>
  needed ? [{ kind: "receipt", payer: null, title, reason }] : [];

/** Last year's return decides what to ask for this year. Every line says why it is there. */
export function buildChecklist(householdId: string, last: LastYearReturn | null, state: string): ChecklistItem[] {
  if (!last) return [];
  const children = last.childrenInCare === 1 ? "one child" : `${last.childrenInCare} children`;
  const drafts = [
    ...form("W-2", last.employers, (p) => `You had wages from ${p} last year.`),
    ...form("1099-NEC", last.freelanceClients, (p) => `You had freelance income from ${p} last year.`),
    ...form("1099-INT", last.banks, (p) => `Your account at ${p} paid interest last year.`),
    ...form("1099-DIV", last.brokers, (p) => `Your investments at ${p} paid dividends last year.`),
    ...form("1098", last.lenders, (p) => `You paid mortgage interest to ${p} last year.`),
    ...form("1095-A", last.marketplaceHealth ? ["Health marketplace"] : [], () => "You bought health insurance through the marketplace last year."),
    ...form("K-1", last.partnerships, (p) => `You owned a share of ${p} last year.`),
    ...receipt(last.freelanceClients.length > 0, "Business expenses", "You claimed costs against freelance income last year."),
    ...receipt(last.gaveToCharity, "Charity receipts", "You deducted gifts to charity last year."),
    ...receipt(last.childrenInCare > 0, "Childcare costs", `You claimed care for ${children} last year.`),
    ...receipt(state === "IL" && last.lenders.length > 0, "Property tax bill", "Illinois gives homeowners a credit for property tax."),
  ];
  return drafts.map((draft, i) => ({ ...draft, id: `${householdId}-item-${i + 1}`, notThisYear: false }));
}

/** A new client has no last return, so short questions build the list instead. */
export function questionsForNewClient(householdId: string, year = taxYear()): Question[] {
  const ask = (text: string, kind: FormKind, title: string | null, reason: string) => ({ text, ifYes: { kind, title, reason } });
  return [
    ask(`Did you work for an employer in ${year}?`, "W-2", null, `You told us you had a job in ${year}.`),
    ask(`Did you earn money as a freelancer in ${year}?`, "1099-NEC", null, `You told us you did freelance work in ${year}.`),
    ask(`Did a bank pay you interest in ${year}?`, "1099-INT", null, "You told us a bank paid you interest."),
    ask(`Did you pay a mortgage in ${year}?`, "1098", null, "You told us you have a mortgage."),
  ].map((question, i) => ({ ...question, id: `${householdId}-question-${i + 1}`, householdId, answer: null }));
}
