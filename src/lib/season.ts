import { addDays, deadline, today, weekday } from "./clock";
import type { PastSeason } from "./types";

/** How far one return got, as dates. Null means it has not happened yet. */
export type Progress = { readyOn: string | null; startedOn: string | null; finishedOn: string | null };
/** Running totals on one day. Each one includes the next: a finished return was started, and its papers were in. */
export type Counts = { papersIn: number; started: number; finished: number };

/** The first Monday of February. */
export function seasonStart() {
  let day = `${today().slice(0, 4)}-02-01`;
  while (weekday(day) !== "Monday") day = addDays(day, 1);
  return day;
}
/** 52 whole weeks, so a Tuesday is compared with a Tuesday. */
export const SAME_WEEKDAY_LAST_YEAR = -364;

/** Last year the papers were all in on the day the last one came. */
export const pastProgress = ({ papers, startedOn, finishedOn }: PastSeason): Progress => ({ readyOn: papers.at(-1)?.on ?? null, startedOn, finishedOn });

const happened = (on: string | null, day: string) => on !== null && on <= day;

export function countsOn(day: string, returns: Progress[]): Counts {
  return {
    papersIn: returns.filter((r) => happened(r.readyOn, day)).length,
    started: returns.filter((r) => happened(r.startedOn, day)).length,
    finished: returns.filter((r) => happened(r.finishedOn, day)).length,
  };
}

/** Every day from the start of the season to the filing deadline. */
export function seasonDays() {
  const days: string[] = [];
  const end = deadline();
  for (let day = seasonStart(); day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

/** This year stops today, and before the season it shows the first day. Last year runs on to the deadline, to show what is still coming. */
export function seasonCurves(thisYear: Progress[], lastYear: Progress[], until: string) {
  const days = seasonDays();
  return {
    thisYear: days.filter((day, i) => i === 0 || day <= until).map((day) => countsOn(day, thisYear)),
    lastYear: days.map((day) => countsOn(addDays(day, SAME_WEEKDAY_LAST_YEAR), lastYear)),
  };
}
