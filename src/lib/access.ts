import { data } from "./data/store";
import { AppError } from "./errors";
import type { Household, Staff, TaxDocument } from "./types";

/** A partner sees every household. A preparer sees only the ones assigned to them. */
export const canSee = (viewer: Staff, household: Household) => viewer.role === "partner" || household.preparerId === viewer.id;

export const visibleHouseholds = (viewer: Staff) => data().households.filter((household) => canSee(viewer, household));

/** "Not found" on purpose: a preparer should not learn that someone else's client exists. */
export function householdFor(viewer: Staff, id: string): Household {
  const household = visibleHouseholds(viewer).find((h) => h.id === id);
  if (!household) throw new AppError(404, "This household was not found.");
  return household;
}

export function documentFor(viewer: Staff, id: string): TaxDocument {
  const document = data().documents.find((d) => d.id === id);
  if (!document) throw new AppError(404, "This document was not found.");
  householdFor(viewer, document.householdId);
  return document;
}

export function requirePartner(viewer: Staff) {
  if (viewer.role !== "partner") throw new AppError(403, "Only partners can open this.");
}
