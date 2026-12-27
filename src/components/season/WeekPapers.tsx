"use client";

import Link from "next/link";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { addDays, shortDay } from "@/lib/clock";
import type { QueueView } from "@/lib/office";
import { SAME_WEEKDAY_LAST_YEAR } from "@/lib/season";
import { NextStep } from "@/components/home/ReturnFolders";
import styles from "./week.module.css";

type WeekProps = { view: QueueView; week: string[]; onClose: () => void };

/** The papers behind the chosen column of the chart. */
export function WeekPapers({ view, week, onClose }: WeekProps) {
  const { run, busy, error } = useAction();
  const { title, papers } = papersOfWeek(view, week);
  return (
    <section className={styles.week}>
      <header>
        <h2>{title}</h2>
        <button onClick={onClose}>Close</button>
      </header>
      {error && <p className="problem" role="alert">{error}</p>}
      <ul data-busy={busy || undefined}>
        {papers.map(({ id, householdId, name: paper, state }) => {
          const { name, preparer } = view.names[householdId];
          const waiting = view.rows.find((row) => row.id === householdId);
          return (
            <li key={id}>
              <i data-state={state} />
              <div>
                <Link href={`/households/${householdId}`}>{name}</Link>
                <small title={paper}>{paper}, {preparer}</small>
              </div>
              {state === "missing" && waiting && <NextStep row={waiting} busy={busy} run={run} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Missing papers first, then what arrived. Last year is listed only where this year has nothing yet. */
function papersOfWeek({ field }: QueueView, week: string[]) {
  const all = field.filter(({ day }) => week.includes(day)).flatMap(({ papers }) => papers);
  const missing = all.filter((paper) => paper.state === "missing");
  if (missing.length > 0) return { title: `${count(missing.length, "paper")} missing for April 15`, papers: missing };
  const arrived = all.filter((paper) => paper.state !== "last-year");
  if (arrived.length > 0) return { title: `Week of ${shortDay(week[0])}, ${count(arrived.length, "paper")}`, papers: arrived };
  return { title: `Last year, week of ${shortDay(addDays(week[0], SAME_WEEKDAY_LAST_YEAR))}, ${count(all.length, "paper")}`, papers: all };
}
