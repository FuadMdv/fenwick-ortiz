import type { HouseholdSummary } from "./office";

/** Where a return stands. Every household is in exactly one of these. */
export const STAGES = [
  { id: "finished", name: "Finished" },
  { id: "working", name: "In preparation" },
  { id: "ready", name: "Ready to start" },
  { id: "waiting", name: "Waiting" },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

export function stageOf({ startedOn, finishedOn, group }: Pick<HouseholdSummary, "startedOn" | "finishedOn" | "group">): StageId {
  if (finishedOn) return "finished";
  if (startedOn) return "working";
  return group === "ready" ? "ready" : "waiting";
}
