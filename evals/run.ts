import { papers } from "../src/lib/ai/papers";
import { readingSchema } from "../src/lib/ai/reading";
import { recognize } from "../src/lib/ai/recognize";
import { buildSeed } from "../src/lib/data/seed";
import { decide } from "../src/lib/matching";
import { redact } from "../src/lib/redact";
import { measureCalls } from "./measure";

/** What must happen to each paper: the line it ticks off, or the reason a person looks at it. */
const cases = [
  { paper: "harper-interest", name: "clear bank form", expected: "harper-item-4" },
  { paper: "harper-childcare", name: "childcare statement", expected: "harper-item-7" },
  { paper: "old-interest", name: "form for the wrong year", expected: "wrong-year" },
  { paper: "blurry-w2", name: "blurry photo of a W-2", expected: "unsure" },
  { paper: "harper-dark-photo", name: "half of a form", expected: "unsure" },
  { paper: "new-client-1099", name: "payer nobody knows", expected: "new-payer" },
  { paper: "second-w2", name: "same form sent twice", expected: "duplicate" },
  { paper: "note-with-orders", name: "note that gives orders to the AI", expected: "unknown-type" },
];

// Without --live the recorded answers are used: that checks our code, not the model.
const isLive = process.argv.includes("--live");
if (isLive && !process.env.ANTHROPIC_API_KEY) {
  console.error("Set ANTHROPIC_API_KEY to run live.");
  process.exit(1);
}

const data = buildSeed();
const save = isLive ? measureCalls() : null;
const failed: string[] = [];

for (const { paper: id, name, expected } of cases) {
  const paper = papers.find((p) => p.id === id)!;
  const items = data.items[paper.householdId];
  // The paper itself is already in the sample data, so it is left out here.
  const documents = data.documents.filter((d) => d.householdId === paper.householdId && d.id !== id);
  const reading = isLive ? await recognize(redact(paper.text!), items) : readingSchema.parse(paper.recorded);
  const decision = decide(reading, items, documents);
  const actual = decision.reviewReason ?? decision.itemId;
  if (actual !== expected) failed.push(name);
  console.log(`${actual === expected ? "pass" : "FAIL"}  ${name}: ${actual}${actual === expected ? "" : `, expected ${expected}`}`);
}

console.log(`\n${cases.length - failed.length} of ${cases.length} passed (${isLive ? "live model" : "recorded answers"})`);
await save?.({ passed: cases.length - failed.length, total: cases.length, failed });
process.exit(failed.length ? 1 : 0);
