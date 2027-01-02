import { describe, expect, it } from "vitest";
import { buildChecklist, questionsForNewClient } from "@/lib/checklist";
import { itemName } from "@/lib/forms";
import { byDeadline, deadlineOf, itemState, readinessOf, waitingFor } from "@/lib/readiness";
import { checkReminder } from "@/lib/reminders";
import { countsOn, seasonCurves, seasonDays } from "@/lib/season";
import { document, item, lastYear, question } from "./helpers";

describe("checklist from last year's return", () => {
  it("asks again for every form received last year and says why", () => {
    const list = buildChecklist("home", lastYear({ employers: ["Alder Health"], freelanceClients: ["Brightwater Media"] }), "WI");
    expect(list.map(itemName)).toEqual(["W-2 from Alder Health", "1099-NEC from Brightwater Media", "Business expenses"]);
    expect(list[1].reason).toBe("You had freelance income from Brightwater Media last year.");
  });
  it("asks two employers for two forms", () => {
    expect(buildChecklist("home", lastYear({ employers: ["A", "B"] }), "IL")).toHaveLength(2);
  });
  it("asks for the property tax bill only in Illinois", () => {
    const facts = lastYear({ lenders: ["Hearthline Loans"] });
    expect(buildChecklist("home", facts, "IL").map(itemName)).toContain("Property tax bill");
    expect(buildChecklist("home", facts, "IN").map(itemName)).not.toContain("Property tax bill");
  });
  it("counts children in the reason", () => {
    expect(buildChecklist("home", lastYear({ childrenInCare: 1 }), "WI")[0].reason).toContain("one child");
    expect(buildChecklist("home", lastYear({ childrenInCare: 3 }), "WI")[0].reason).toContain("3 children");
  });
  it("gives a new client questions instead of a list", () => {
    expect(buildChecklist("home", null, "IL")).toEqual([]);
    expect(questionsForNewClient("home").every((q) => q.ifYes && q.answer === null)).toBe(true);
  });
});

describe("readiness", () => {
  it("is ready when every line is in and every question answered", () => {
    expect(readinessOf([item()], [document()], [question({ answer: "no" })]).group).toBe("ready");
  });
  it("counts two uploads of one form once", () => {
    const items = [item(), item({ id: "int", kind: "1099-INT" })];
    const result = readinessOf(items, [document(), document({ id: "again" })], []);
    expect(result).toMatchObject({ missing: 1, group: "one" });
  });
  it("does not wait for a form marked not this year", () => {
    expect(readinessOf([item(), item({ id: "int", notThisYear: true })], [document()], []).group).toBe("ready");
  });
  it("a paper that arrives after all wins over not this year", () => {
    expect(itemState(item({ notThisYear: true }), [document()])).toBe("received");
  });
  it("waits while any upload is unchecked, even one that fits no line", () => {
    const stray = document({ id: "stray", itemId: null, status: "review" });
    const result = readinessOf([item()], [document(), stray], []);
    expect(result).toMatchObject({ toCheck: 1, group: "one" });
    expect(waitingFor(result)).toBe("Our check");
  });
  it("asks again after a paper was returned to the client", () => {
    expect(itemState(item(), [document({ status: "returned", itemId: null })])).toBe("missing");
  });
  it("is never ready with an empty checklist", () => {
    const answered = readinessOf([], [], [question({ answer: "no" })]);
    expect(answered.group).toBe("more");
    expect(waitingFor(answered)).toBe("A checklist");
  });
  it("puts April returns before extended ones, then the longest wait first", () => {
    const row = (name: string, isExtended: boolean, since: string) => ({ name, since, deadline: deadlineOf({ extension: isExtended ? { askedBy: "dan", askedOn: since, tax: 0, paid: 0, agreed: { on: since, pays: 0 }, filedOn: since } : null }) });
    const rows = [row("extended", true, "2027-02-01"), row("late", false, "2027-03-05"), row("early", false, "2027-03-02")];
    expect(rows.sort(byDeadline).map((r) => r.name)).toEqual(["early", "late", "extended"]);
    expect(rows[2].deadline).toBe("2027-10-15");
  });
});

describe("reminders", () => {
  const situation = { items: [item()], documents: [], questions: [], reminders: [], today: "2027-03-09" };
  const sentOn = (day: string) => [{ id: "r", householdId: "home", sentOn: day, sentBy: "dan", text: "" }];

  it("names what is missing", () => {
    expect(checkReminder(situation)).toEqual({ allowed: true, text: "We still need: W-2 from Alder Health." });
  });
  it("waits a full week between two", () => {
    expect(checkReminder({ ...situation, reminders: sentOn("2027-03-03") })).toMatchObject({ allowed: false, why: expect.stringContaining("Mar 10") });
    expect(checkReminder({ ...situation, reminders: sentOn("2027-03-02") }).allowed).toBe(true);
  });
  it("never asks again for a form the client will not have", () => {
    expect(checkReminder({ ...situation, items: [item({ notThisYear: true })] }).allowed).toBe(false);
  });
  it("does not chase a client for a paper that lies on our desk", () => {
    expect(checkReminder({ ...situation, documents: [document({ status: "review" })] }).allowed).toBe(false);
  });
});

describe("season", () => {
  const done = { readyOn: "2027-02-01", startedOn: "2027-02-05", finishedOn: "2027-02-12" };
  const waiting = { readyOn: null, startedOn: null, finishedOn: null };

  it("counts running totals on a day", () => {
    expect(countsOn("2027-02-11", [done, waiting])).toEqual({ papersIn: 1, started: 1, finished: 0 });
    expect(countsOn("2027-02-12", [done, waiting])).toEqual({ papersIn: 1, started: 1, finished: 1 });
  });
  it("runs from the first day to the deadline and leaves the future empty", () => {
    const { thisYear, lastYear } = seasonCurves([done], [], "2027-03-09");
    expect([seasonDays()[0], seasonDays().at(-1)]).toEqual(["2027-02-01", "2027-04-15"]);
    expect(thisYear).toHaveLength(37);
    expect(lastYear).toHaveLength(74);
  });
  it("compares a day with the same weekday last year", () => {
    const tuesday = { readyOn: "2026-03-10", startedOn: "2026-03-10", finishedOn: "2026-03-10" };
    const wednesday = { readyOn: "2026-03-11", startedOn: "2026-03-11", finishedOn: "2026-03-11" };
    const { lastYear } = seasonCurves([], [tuesday, wednesday], "2027-03-09");
    expect(lastYear[seasonDays().indexOf("2027-03-09")].finished).toBe(1);
  });
});
