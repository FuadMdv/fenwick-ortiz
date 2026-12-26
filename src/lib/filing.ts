import { addDays, daysBetween } from "./clock";
import { itemState } from "./readiness";
import type { ChecklistItem, Filing, Household, Invoice, TaxDocument } from "./types";

/* What happens to a finished return: a partner checks it, the client signs, we file it, the client pays. */

export type FilingStep = "check" | "sign" | "file" | "sent" | "rejected" | "accepted";

/** "Cole and Tess Jamison" is two people, and a joint return needs both to sign. */
export function signersOf(members: string): string[] {
  const words = members.split(" ");
  const lastName = words.at(-1)!;
  return words.slice(0, -1).join(" ").split(" and ").map((first) => `${first} ${lastName}`);
}

/** Who still has to sign. */
export const unsigned = (household: Household, filing: Filing) =>
  signersOf(household.members).filter((name) => !filing.signatures.some((signature) => signature.name === name));

/** Always worked out from what happened, never stored. */
export function filingStep(household: Household, filing: Filing): FilingStep {
  if (!filing.checkedOn) return "check";
  if (unsigned(household, filing).length > 0) return "sign";
  if (!filing.filedOn) return "file";
  if (!filing.answer) return "sent";
  return filing.answer.accepted ? "accepted" : "rejected";
}

/* ---------- The price ---------- */

const PRICES = { return: 380, business: 160, partnership: 90, broker: 60, otherState: 80 } as const;
const HOME_STATE = "IL";
export const DAYS_TO_PAY = 14;

/** The price follows from the papers in the return, so nobody types an amount. */
export function invoiceLines(household: Household, items: ChecklistItem[], documents: TaxDocument[]): Invoice["lines"] {
  const countOf = (kind: ChecklistItem["kind"]) => items.filter((item) => item.kind === kind && itemState(item, documents) === "received").length;
  const [businesses, partnerships, brokers] = [Math.min(1, countOf("1099-NEC")), countOf("K-1"), countOf("1099-DIV")];
  const lines = [
    { name: "Federal and Illinois return", amount: PRICES.return },
    { name: "Freelance business", amount: businesses * PRICES.business },
    { name: partnerships > 1 ? `${partnerships} partnerships` : "Partnership", amount: partnerships * PRICES.partnership },
    { name: brokers > 1 ? `${brokers} investment accounts` : "Investment account", amount: brokers * PRICES.broker },
    { name: "Return for another state", amount: household.state === HOME_STATE ? 0 : PRICES.otherState },
  ];
  return lines.filter((line) => line.amount > 0);
}

export const invoiceTotal = ({ lines }: Pick<Invoice, "lines">) => lines.reduce((sum, line) => sum + line.amount, 0);
export const invoiceDue = ({ sentOn }: Pick<Invoice, "sentOn">) => addDays(sentOn, DAYS_TO_PAY);
export const daysLate = (invoice: Invoice, today: string) => (invoice.paidOn ? 0 : Math.max(0, daysBetween(invoiceDue(invoice), today)));

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;
