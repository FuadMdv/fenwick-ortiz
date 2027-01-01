import type { ChecklistItem, LastYearReturn, Question, TaxDocument } from "@/lib/types";

export const lastYear = (facts: Partial<LastYearReturn>): LastYearReturn => ({
  employers: [], freelanceClients: [], banks: [], brokers: [], lenders: [], partnerships: [],
  marketplaceHealth: false, gaveToCharity: false, dependents: 0, childrenInCare: 0, ...facts,
});

export const item = (over: Partial<ChecklistItem> = {}): ChecklistItem => ({
  id: "w2", kind: "W-2", payer: "Alder Health", title: null, reason: "", notThisYear: false, ...over,
});

export const document = (over: Partial<TaxDocument> = {}): TaxDocument => ({
  id: "file", householdId: "home", fileName: "w2.pdf", uploadedOn: "2027-03-01", status: "accepted", kind: "W-2", payer: "Alder Health",
  taxYear: 2026, confidence: "high", itemId: "w2", reviewReason: null, returnReason: null, text: null, checkedBy: null, hasFile: false, ...over,
});

export const question = (over: Partial<Question> = {}): Question => ({ id: "q", householdId: "home", text: "?", answer: null, ifYes: null, ...over });
