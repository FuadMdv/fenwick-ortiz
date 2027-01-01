import { addDays, deadline } from "./clock";
import { SAME_WEEKDAY_LAST_YEAR, seasonStart } from "./season";
import type { PastSeason } from "./types";

/** A paper that came in, one we still wait for, or one from last year. */
export type FieldPaper = {
  id: string;
  householdId: string;
  name: string;
  /**
   * The day it stands on. For a missing paper that is the day its return is due, the only day our rules give it.
   * For a paper from last year it is the same weekday of this year.
   */
  on: string;
  state: "completes" | "other" | "last-year" | "missing";
};
export type FieldDay = { day: string; papers: FieldPaper[] };

const FROM_THE_GROUND = ["completes", "other", "last-year", "missing"];
/** The order papers are counted in, from the ground up. */
export const stacked = (papers: FieldPaper[]) => papers.toSorted((a, b) => FROM_THE_GROUND.indexOf(a.state) - FROM_THE_GROUND.indexOf(b.state));

/** What one household sent last year after this weekday. The days already behind us show this year only. */
export function lastYearAhead(householdId: string, past: PastSeason, today: string): FieldPaper[] {
  return past.papers
    .map((paper, i) => ({ id: `${householdId}-last-year-${i + 1}`, householdId, name: paper.name, on: addDays(paper.on, -SAME_WEEKDAY_LAST_YEAR), state: "last-year" as const }))
    .filter((paper) => paper.on > today);
}

/** Every day from late January to the filing deadline. Papers due later, on extended returns, stay outside. */
export function seasonField(papers: FieldPaper[]): FieldDay[] {
  const days: FieldDay[] = [];
  const end = deadline();
  // The week before the season, because some papers come in January.
  for (let day = addDays(seasonStart(), -7); day <= end; day = addDays(day, 1)) {
    days.push({ day, papers: stacked(papers.filter((paper) => paper.on === day)) });
  }
  return days;
}
