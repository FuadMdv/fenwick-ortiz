/** The only document types the app knows. The AI picks from this list and cannot add to it. */
export const FORM_KINDS = ["W-2", "1099-NEC", "1099-INT", "1099-DIV", "1098", "1095-A", "K-1", "receipt", "other"] as const;
export type FormKind = (typeof FORM_KINDS)[number];

/** Plain words for people who do not know form numbers. */
export const FORM_MEANING: Record<FormKind, string> = {
  "W-2": "Wages",
  "1099-NEC": "Freelance",
  "1099-INT": "Interest",
  "1099-DIV": "Dividends",
  "1098": "Mortgage",
  "1095-A": "Health plan",
  "K-1": "Partnership",
  receipt: "Deductions",
  other: "Something else",
};

export const formName = (kind: FormKind) => (kind === "receipt" ? "Receipts" : kind === "other" ? "Other" : kind);

/** Forms a checklist can ask for. "Other" is never asked for. */
export const CHECKLIST_KINDS = FORM_KINDS.filter((kind) => kind !== "other");

/** "W-2 from Alder Health", "Childcare costs", or just "W-2" when the payer is not known yet. */
export function itemName(item: { kind: FormKind; payer: string | null; title: string | null }) {
  if (item.title) return item.title;
  return item.payer ? `${formName(item.kind)} from ${item.payer}` : formName(item.kind);
}
