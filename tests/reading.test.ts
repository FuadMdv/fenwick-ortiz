import { beforeEach, describe, expect, it } from "vitest";
import { isDamaged, readPaper } from "@/components/review/reading";
import { data, resetData } from "@/lib/data/store";
import { reviewView } from "@/lib/office";

beforeEach(() => void resetData());
const read = (id: string) => readPaper(reviewView(data().staff[0]).documents.find((d) => d.id === id)!);
const verdicts = (id: string) => {
  const { rows, unplaced } = read(id);
  return [...rows.flatMap((row) => row.finding ?? []), ...unplaced].map(({ name, verdict }) => `${name}: ${verdict}`);
};

describe("what the AI read, next to the words it read", () => {
  it("puts a printed label and its value in one box", () => {
    expect(read("surprise-k1").rows.find((row) => row.found === "Cedar Row Partners")).toMatchObject({ label: "B Partnership's name", value: "Cedar Row Partners" });
  });
  it("says what does not fit the checklist", () => {
    expect(verdicts("surprise-k1")).toEqual(["Type: Not on the checklist", "Tax year: The year we need", "From: New this year"]);
    expect(verdicts("old-interest")).toEqual(["Type: On the checklist", "Tax year: We need 2026", "From: On the checklist"]);
    expect(verdicts("second-w2")).toContain("From: We already have this one");
    expect(verdicts("note-with-orders")).toEqual(["Type: Not a form we know"]);
  });
  it("finds a damaged name, and says when a year is not there", () => {
    const { rows, unplaced } = read("blurry-w2");
    expect(rows.find((row) => row.finding?.name === "From")).toMatchObject({ value: "Tam r ck Fo ds", finding: { guess: "Tamarack Foods" } });
    expect(unplaced).toMatchObject([{ name: "Tax year", verdict: "Not found" }]);
  });
  it("does not take a few letters for a whole name", () => {
    expect(isDamaged("Tam", "Tamarack Foods")).toBe(false);
    expect(isDamaged("Foods Tamarack", "Tamarack Foods")).toBe(false);
  });
});
