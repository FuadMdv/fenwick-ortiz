import { describe, expect, it } from "vitest";
import { papers } from "@/lib/ai/papers";
import { readingSchema, type Reading } from "@/lib/ai/reading";
import { buildPrompt } from "@/lib/ai/recognize";
import { decide } from "@/lib/matching";
import { redact } from "@/lib/redact";
import { document, item } from "./helpers";

const clear: Reading = { kind: "W-2", taxYear: 2026, payer: "Alder Health, Inc.", itemId: "w2", confidence: "high" };

describe("decide", () => {
  it("ticks off a clear paper and ignores Inc. in the payer's name", () => {
    expect(decide(clear, [item()], [])).toEqual({ itemId: "w2", reviewReason: null });
  });
  it.each([
    ["unreadable", null, [item()]],
    ["unknown-type", { ...clear, kind: "other" }, [item()]],
    ["wrong-year", { ...clear, taxYear: 2025 }, [item()]],
    ["no-year", { ...clear, taxYear: null }, [item()]],
    ["unsure", { ...clear, confidence: "medium" }, [item()]],
    ["new-payer", { ...clear, payer: "Somewhere Else" }, [item()]],
    ["not-on-list", clear, [item({ kind: "1098" })]],
  ] as const)("sends to a person: %s", (reason, reading, items) => {
    expect(decide(reading as Reading | null, [...items], []).reviewReason).toBe(reason);
  });
  it("sends a second copy to a person without touching the ticked line", () => {
    expect(decide(clear, [item()], [document()])).toEqual({ itemId: null, reviewReason: "duplicate" });
  });
  it("matches a line that has no payer yet", () => {
    expect(decide(clear, [item({ payer: null })], []).itemId).toBe("w2");
  });
  it("does not trust the AI's line when the payer says otherwise", () => {
    const items = [item(), item({ id: "other", payer: "Corvid Software" })];
    expect(decide({ ...clear, itemId: "other" }, items, []).itemId).toBe("w2");
  });
  it("an AI that obeyed a note inside a paper still cannot tick anything", () => {
    expect(decide({ ...clear, kind: "other", itemId: "w2" }, [item()], [])).toEqual({ itemId: null, reviewReason: "unknown-type" });
  });
});

describe("redact", () => {
  it.each(["123-45-6789", "123 45 6789", "123456789", "***-**-6789", "XXX-XX-6789"])("keeps only four digits of %s", (ssn) => {
    expect(redact(`SSN ${ssn}.`)).toBe("SSN •••-••-6789.");
  });
  it("removes money and keeps the year and the form number", () => {
    expect(redact("Form 1099-INT 2026 Box 1 $1,318.75 and 212.40")).toBe("Form 1099-INT 2026 Box 1 [amount] and [amount]");
  });
  it("the AI never gets an amount from any sample paper", () => {
    for (const paper of papers) {
      if (!paper.text) continue;
      expect(buildPrompt(redact(paper.text), [])).not.toMatch(/\$\s?\d/);
    }
  });
});

describe("the AI's answer", () => {
  it("has no room for amounts or for a type of its own", () => {
    expect(readingSchema.parse({ ...clear, amount: 5000 })).not.toHaveProperty("amount");
    expect(readingSchema.safeParse({ ...clear, kind: "1099-XYZ" }).success).toBe(false);
  });
});
