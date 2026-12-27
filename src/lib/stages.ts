import type { HouseholdSummary } from "./office";

/** Where a return stands, what we can work on first. Every household is in exactly one of these. */
export const STAGES = [
  { id: "ready", name: "Ready to start" },
  { id: "working", name: "In preparation" },
  { id: "waiting", name: "Waiting" },
  { id: "finished", name: "Finished" },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

export function stageOf({ startedOn, finishedOn, group }: Pick<HouseholdSummary, "startedOn" | "finishedOn" | "group">): StageId {
  if (finishedOn) return "finished";
  if (startedOn) return "working";
  return group === "ready" ? "ready" : "waiting";
}
