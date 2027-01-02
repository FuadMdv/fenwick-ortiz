import type { FormKind } from "./forms";

export type LastYearReturn = {
  employers: string[];
  freelanceClients: string[];
  banks: string[];
  brokers: string[];
  lenders: string[];
  partnerships: string[];
  marketplaceHealth: boolean;
  /** Schedule A: gave to charity and itemized. */
  gaveToCharity: boolean;
  dependents: number;
  /** Children the care credit was claimed for. */
  childrenInCare: number;
};

export type ChecklistItem = {
  id: string;
  kind: FormKind;
  /** Who issues the form. Null when nobody knows yet, as with a new client. */
  payer: string | null;
  /** What to call a receipt, such as "Childcare costs". Other forms are named by their kind. */
  title: string | null;
  reason: string;
  /** The client or the office said this form will not come this year. */
  notThisYear: boolean;
};

export type Confidence = "high" | "medium" | "low";

export type ReviewReason =
  | "unreadable"
  | "unsure"
  | "unknown-type"
  | "wrong-year"
  | "no-year"
  | "duplicate"
  | "new-payer"
  | "not-on-list"
  | "reopened";

export type ReturnReason = "wrong-year" | "unreadable" | "not-needed";

export type TaxDocument = {
  id: string;
  householdId: string;
  fileName: string;
  uploadedOn: string;
  /** accepted: filed. review: a person must look. returned: the client was asked for another one. */
  status: "accepted" | "review" | "returned";
  kind: FormKind;
  payer: string | null;
  taxYear: number | null;
  confidence: Confidence | null;
  /** The checklist line it ticks off, or may tick off while it is in review. */
  itemId: string | null;
  reviewReason: ReviewReason | null;
  returnReason: ReturnReason | null;
  /** Text of the paper with money and Social Security numbers already taken out. */
  text: string | null;
  /** Staff member who checked it. Null when it was sorted without a person. */
  checkedBy: string | null;
  /** The upload itself is kept. The sample papers of the demo have none. */
  hasFile: boolean;
};

export type Question = {
  id: string;
  householdId: string;
  text: string;
  answer: "yes" | "no" | null;
  /** What a yes adds to the checklist. */
  ifYes: { kind: FormKind; title: string | null; reason: string } | null;
};

export type Reminder = { id: string; householdId: string; sentOn: string; sentBy: string; text: string };

/** Last season, kept to compare the two years. Papers are in the order they came, and the last one completed the household. */
export type PastSeason = { papers: { name: string; on: string }[]; startedOn: string; finishedOn: string };

/** More time to file. Amounts are whole dollars. */
export type Extension = {
  askedBy: string;
  askedOn: string;
  /** What we expect for the whole year, and what was withheld or paid so far. */
  tax: number;
  paid: number;
  /** The client's yes, and what they pay with the form. */
  agreed: { on: string; pays: number } | null;
  filedOn: string | null;
};

export type Household = {
  id: string;
  name: string;
  members: string;
  state: string;
  preparerId: string;
  /** Form 4868, once somebody here has asked for it. */
  extension: Extension | null;
  /** Null for a client who is new this year. */
  lastYear: LastYearReturn | null;
  pastSeason: PastSeason | null;
  startedOn: string | null;
  finishedOn: string | null;
  /** What a partner wants changed. It stays until the return is finished again. */
  sentBack: { note: string; by: string; on: string } | null;
};

export type Invoice = { number: string; lines: { name: string; amount: number }[]; sentOn: string; paidOn: string | null };

/** What happened to a return after the preparer finished it. Kept by household id. */
export type Filing = {
  checkedBy: string | null;
  checkedOn: string | null;
  signatures: { name: string; on: string }[];
  /** The day it last went to the IRS. */
  filedOn: string | null;
  answer: { on: string; accepted: boolean; reason: string | null } | null;
  invoice: Invoice | null;
};

export type Staff = { id: string; name: string; role: "partner" | "preparer" };
