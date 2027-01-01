import { householdFor, requirePartner, visibleHouseholds } from "./access";
import { today } from "./clock";
import { data, ofHousehold } from "./data/store";
import { AppError } from "./errors";
import { daysLate, filingStep, invoiceDue, invoiceLines, invoiceTotal, unsigned } from "./filing";
import { returnSheet } from "./return-sheet";
import type { Household, Staff } from "./types";

/* Signing, filing and invoices, as the office sees them. */

const staffName = (id: string) => data().staff.find((s) => s.id === id)?.name ?? "Someone";

export function filingRow(household: Household) {
  const filing = data().filings[household.id];
  if (!filing) return null;
  return {
    id: household.id,
    members: household.members,
    preparer: staffName(household.preparerId),
    step: filingStep(household, filing),
    finishedOn: household.finishedOn!,
    unsigned: unsigned(household, filing),
    filedOn: filing.filedOn,
    answer: filing.answer,
    total: filing.invoice && invoiceTotal(filing.invoice),
    sheet: returnSheet(household),
  };
}
export type FilingRow = NonNullable<ReturnType<typeof filingRow>>;

/** Every finished return, oldest first. */
export function filingView(viewer: Staff) {
  const rows = visibleHouseholds(viewer).map(filingRow).filter((row) => row !== null).sort((a, b) => a.finishedOn.localeCompare(b.finishedOn));
  return { rows, canCheck: viewer.role === "partner" };
}
export type FilingView = ReturnType<typeof filingView>;

/** Returns where the next step is ours, for the menu. */
export const countForUs = (viewer: Staff) =>
  filingView(viewer).rows.filter(({ step }) => step === "file" || step === "rejected" || (step === "check" && viewer.role === "partner")).length;

export type FilingAction = { action: "approve" } | { action: "send-back"; note: string } | { action: "file" }
  /** What the IRS said. `reason` is null when it accepted the return. */
  | { action: "answer"; reason: string | null };

export function moveFiling(viewer: Staff, id: string, change: FilingAction) {
  const household = householdFor(viewer, id);
  const filing = data().filings[id];
  if (!filing) throw new AppError(409, "This return is not finished yet.");
  const step = filingStep(household, filing);

  if (change.action === "file") {
    if (step === "check" || step === "sign") throw new AppError(409, "A return is filed only after everyone has signed it.");
    if (step !== "file" && step !== "rejected") throw new AppError(409, "This return is already with the IRS.");
    Object.assign(filing, { filedOn: today(), answer: null });
    return;
  }

  if (change.action === "answer") {
    if (step !== "sent") throw new AppError(409, "There is no return with the IRS to answer for.");
    filing.answer = { on: today(), accepted: change.reason === null, reason: change.reason };
    return;
  }

  requirePartner(viewer);
  if (step !== "check") throw new AppError(409, "This return is already checked.");
  if (change.action === "send-back") {
    household.finishedOn = null;
    household.sentBack = { note: change.note, by: viewer.id, on: today() };
    delete data().filings[id];
    return;
  }
  const { items, documents } = ofHousehold(id);
  Object.assign(filing, {
    checkedBy: viewer.id,
    checkedOn: today(),
    invoice: { number: nextNumber(), sentOn: today(), paidOn: null, lines: invoiceLines(household, items, documents) },
  });
}

const nextNumber = () => String(Math.max(1040, ...Object.values(data().filings).map((f) => Number(f.invoice?.number ?? 0))) + 1);

/* ---------- Invoices ---------- */

/** Late ones first, then by due date. Money is for partners only. */
export function invoicesView(viewer: Staff) {
  requirePartner(viewer);
  const rows = data().households.flatMap((household) => {
    const invoice = data().filings[household.id]?.invoice;
    if (!invoice) return [];
    return [{ id: household.id, members: household.members, ...invoice, total: invoiceTotal(invoice), dueOn: invoiceDue(invoice), daysLate: daysLate(invoice, today()) }];
  });
  const sum = (list: typeof rows) => list.reduce((total, row) => total + row.total, 0);
  const open = rows.filter((row) => !row.paidOn);
  return {
    open: open.sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
    paid: rows.filter((row) => row.paidOn).sort((a, b) => b.paidOn!.localeCompare(a.paidOn!)),
    totals: { late: sum(open.filter((row) => row.daysLate > 0)), notDue: sum(open.filter((row) => row.daysLate === 0)), paid: sum(rows.filter((row) => row.paidOn)) },
  };
}
export type InvoicesView = ReturnType<typeof invoicesView>;

export function setPaid(viewer: Staff, id: string, paid: boolean) {
  requirePartner(viewer);
  const invoice = data().filings[id]?.invoice;
  if (!invoice) throw new AppError(404, "This invoice was not found.");
  if (Boolean(invoice.paidOn) === paid) throw new AppError(409, paid ? "This invoice is already paid." : "This invoice is not paid yet.");
  invoice.paidOn = paid ? today() : null;
}
