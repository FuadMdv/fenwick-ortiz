import { householdFor, visibleHouseholds } from "./access";
import { deadline, extendedDeadline, today } from "./clock";
import { data, ofHousehold } from "./data/store";
import { AppError } from "./errors";
import { balanceOf, extensionStep, lastDayForPapers, lastPaperExpected } from "./extension";
import type { Household, Staff } from "./types";

/* Who will not be ready by April 15, and what happens to the form that buys them time. */

function extensionRow(household: Household) {
  const { items, documents } = ofHousehold(household.id);
  const { extension, members, name, id, preparerId } = household;
  const expected = lastPaperExpected(household, items, documents);
  return {
    id, name, members,
    preparer: data().staff.find((s) => s.id === preparerId)!.name,
    step: extensionStep(extension),
    expected,
    isLate: expected !== null && expected.on > lastDayForPapers(),
    form: extension && { ...extension, askedBy: data().staff.find((s) => s.id === extension.askedBy)!.name, balance: balanceOf(extension) },
  };
}
export type ExtensionRow = ReturnType<typeof extensionRow>;

/** Returns that still wait for a paper, the latest one first, and every return with an extension. */
export function extensionsView(viewer: Staff) {
  const rows = visibleHouseholds(viewer).map(extensionRow).filter(({ step, expected }) => step !== "none" || expected);
  return {
    rows: rows.sort((a, b) => (b.expected?.on ?? "").localeCompare(a.expected?.on ?? "") || a.name.localeCompare(b.name)),
    today: today(), deadline: deadline(), extendedDeadline: extendedDeadline(), lastDayForPapers: lastDayForPapers(),
  };
}
export type ExtensionsView = ReturnType<typeof extensionsView>;

/** Returns that may miss the day and have no form yet. */
export const countLate = (viewer: Staff) => extensionsView(viewer).rows.filter(({ step, isLate }) => step === "none" && isLate).length;
/** What waits for us, for the menu. */
export const countExtensionsForUs = (viewer: Staff) => extensionsView(viewer).rows.filter(({ step, isLate }) => step === "file" || (step === "none" && isLate)).length;

export type ExtensionAction =
  /** Also changes the amounts. Then the client has to agree again. */
  | { action: "ask"; tax: number; paid: number }
  | { action: "take-back" }
  | { action: "file" };

export function moveExtension(viewer: Staff, id: string, change: ExtensionAction) {
  const household = householdFor(viewer, id);
  const { extension } = household;
  if (extension?.filedOn) throw new AppError(409, "This return already has its extension.");
  if (data().filings[id]?.filedOn) throw new AppError(409, "This return is already with the IRS.");

  if (change.action === "take-back") {
    household.extension = null;
    return;
  }
  if (today() > deadline()) throw new AppError(409, "The IRS takes this form only until April 15.");
  if (change.action === "ask") {
    household.extension = { askedBy: viewer.id, askedOn: today(), tax: change.tax, paid: change.paid, agreed: null, filedOn: null };
    return;
  }
  if (!extension?.agreed) throw new AppError(409, "The client has to agree first.");
  extension.filedOn = today();
}

/** The client agrees, and says how much of the balance they pay with the form. */
export function agreeToExtension(household: Household, pays: number) {
  const { extension } = household;
  if (!extension) throw new AppError(409, "We have not asked you for more time.");
  if (extension.agreed) throw new AppError(409, "You have already agreed.");
  if (pays > balanceOf(extension)) throw new AppError(400, "This is more than you owe.");
  extension.agreed = { on: today(), pays };
}
