import { addDays, TODAY } from "../clock";
import { invoiceLines, signersOf } from "../filing";
import type { Filing } from "../types";
import type { Data } from "./store";

/** How far a finished return got: how many people signed, and what the IRS said. Returns that are not named wait for a partner. */
type Progress = { signed: "nobody" | "first" | "all"; answer?: "accepted" | "rejected" | "none"; paid?: boolean };

const progress: Record<string, Progress> = {
  abbott: { signed: "all", answer: "accepted", paid: true },
  bianchi: { signed: "all", answer: "accepted" },
  chaudhry: { signed: "all", answer: "accepted", paid: true },
  dunmore: { signed: "all", answer: "accepted" },
  eriksen: { signed: "all", answer: "accepted", paid: true },
  farrow: { signed: "all", answer: "accepted", paid: true },
  gupta: { signed: "all", answer: "rejected", paid: true },
  hollis: { signed: "all", answer: "none" },
  iverson: { signed: "all", answer: "none" },
  kowalski: { signed: "all" },
  lattimer: { signed: "nobody" },
  jamison: { signed: "first" },
};

const REJECTED = "A dependent on this return is already on another one. Ask the family who claims the child.";

/** The office does not check or file at weekends. */
function workday(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, weekday === 6 ? 2 : weekday === 0 ? 1 : 0);
}
/** Nothing in the example data may happen after today. */
const after = (day: string, days: number) => [workday(addDays(day, days)), TODAY].sort()[0];

export function addFilings(data: Data) {
  let number = 1040;
  for (const household of data.households.filter((h) => h.finishedOn).sort((a, b) => a.finishedOn!.localeCompare(b.finishedOn!))) {
    const { id, finishedOn, members } = household;
    const done = progress[id];
    const filing: Filing = { checkedBy: null, checkedOn: null, signatures: [], filedOn: null, answer: null, invoice: null };
    data.filings[id] = filing;
    if (!done) continue;

    const checkedOn = after(finishedOn!, 1);
    const signedOn = after(checkedOn, 1);
    const signers = signersOf(members);
    const signed = done.signed === "all" ? signers : done.signed === "first" ? signers.slice(0, 1) : [];
    number += 1;
    Object.assign(filing, {
      checkedBy: "marisol",
      checkedOn,
      signatures: signed.map((name) => ({ name, on: signedOn })),
      invoice: {
        number: String(number), sentOn: checkedOn, paidOn: done.paid ? after(checkedOn, 5) : null,
        lines: invoiceLines(household, data.items[id], data.documents.filter((d) => d.householdId === id)),
      },
    });
    if (!done.answer) continue;
    filing.filedOn = after(signedOn, 1);
    if (done.answer !== "none") filing.answer = { on: after(filing.filedOn, 1), accepted: done.answer === "accepted", reason: done.answer === "rejected" ? REJECTED : null };
  }
}
