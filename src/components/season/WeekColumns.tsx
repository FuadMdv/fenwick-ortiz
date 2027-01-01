"use client";

import { count } from "@/components/office/words";
import { addDays, shortDay } from "@/lib/clock";
import type { FieldDay, FieldPaper } from "@/lib/field";
import { SAME_WEEKDAY_LAST_YEAR } from "@/lib/season";
import styles from "./weeks.module.css";

const STEP = 20;
/** From the ground up. */
const STATES = ["completes", "other", "last-year", "missing"] as const;

type State = FieldPaper["state"];
type Week = { days: string[]; counts: Record<State, number>; total: number };
type ColumnsProps = { field: FieldDay[]; today: string; chosen: string | null; onChoose: (week: string[]) => void };

function intoWeeks(field: FieldDay[]) {
  const weeks: Week[] = [];
  for (let i = 0; i < field.length; i += 7) {
    const part = field.slice(i, i + 7);
    const papers = part.flatMap((day) => day.papers);
    const counts = { completes: 0, other: 0, "last-year": 0, missing: 0 };
    for (const { state } of papers) counts[state]++;
    weeks.push({ days: part.map(({ day }) => day), counts, total: papers.length });
  }
  return weeks;
}

/**
 * Papers by week. Up to today they are the ones that arrived this year. After today they are last year's,
 * and the papers still missing stand in the week of April 15.
 */
export function WeekColumns({ field, today, chosen, onChoose }: ColumnsProps) {
  const weeks = intoWeeks(field);
  const top = Math.ceil(Math.max(1, ...weeks.map(({ total }) => total)) / STEP) * STEP;
  const marks = Array.from({ length: top / STEP + 1 }, (_, n) => top - n * STEP);

  return (
    <div className={styles.chart}>
      {marks.map((mark) => <span key={mark} className={styles.mark} style={{ top: `${(1 - mark / top) * 100}%` }}>{mark}</span>)}
      <div className={styles.columns}>
        {weeks.map((week, index) => {
          const isNow = week.days.includes(today);
          const isLast = index === weeks.length - 1;
          return (
            <button
              key={week.days[0]} disabled={week.total === 0} aria-pressed={week.days[0] === chosen} data-now={isNow || undefined}
              aria-label={`Week of ${shortDay(week.days[0])}: ${phrases(week).join(", ")}`} onClick={() => onChoose(week.days)}
            >
              <span className={styles.stack} style={{ height: `${(week.total / top) * 100}%` }}>
                {STATES.map((state) => week.counts[state] > 0 && <i key={state} data-state={state} style={{ flexGrow: week.counts[state] }} />)}
              </span>
              <WeekTip week={week} isLeft={index > weeks.length / 2} />
              <span className={styles.label}>{isNow ? "This week" : isLast ? "April 15" : shortDay(week.days[0])}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What a week holds, one phrase per kind of paper. */
function phrases({ counts }: Week) {
  const arrived = counts.completes + counts.other;
  return [
    arrived > 0 && `${count(arrived, "paper")} arrived`,
    arrived > 0 && `${counts.completes} completed a household`,
    counts["last-year"] > 0 && `${count(counts["last-year"], "paper")} last year`,
    counts.missing > 0 && `${count(counts.missing, "paper")} missing`,
  ].filter((phrase) => phrase !== false);
}

function WeekTip({ week, isLeft }: { week: Week; isLeft: boolean }) {
  const isOnlyLastYear = week.counts["last-year"] === week.total;
  return (
    <span className={styles.tip} data-left={isLeft || undefined}>
      <span>Week of {shortDay(isOnlyLastYear ? addDays(week.days[0], SAME_WEEKDAY_LAST_YEAR) : week.days[0])}</span>
      {phrases(week).map((phrase) => <span key={phrase}>{phrase}</span>)}
    </span>
  );
}
