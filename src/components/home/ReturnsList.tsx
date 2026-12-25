"use client";

import { CirclePlay, Clock, SearchCheck } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { addDays, shortDay } from "@/lib/clock";
import type { FieldPaper } from "@/lib/field";
import type { HouseholdSummary, QueueView } from "@/lib/office";
import { SAME_WEEKDAY_LAST_YEAR } from "@/lib/season";
import type { Choice, Lists } from "./HomeScreen";
import styles from "./returns.module.css";

const FIRST = 5;
const TABS: { list: keyof Lists; label: string; icon: ReactNode }[] = [
  { list: "ready", label: "Can start", icon: <CirclePlay /> },
  { list: "client", label: "Waiting", icon: <Clock /> },
  { list: "office", label: "Our check", icon: <SearchCheck /> },
];

type Row = { id: string; householdId: string; name: string; note: string; state?: FieldPaper["state"]; action?: ReactNode };
type ReturnsProps = { view: QueueView; lists: Lists; choice: Choice; onChoose: (choice: Choice) => void };

/** The returns behind the chosen tab, or the papers of the chosen week. One line of facts and one step each. */
export function ReturnsList({ view, lists, choice, onChoose }: ReturnsProps) {
  const { run, busy, error } = useAction();
  const [showsAll, setShowsAll] = useState(false);

  function nextStep({ id, name, group, toCheck, reminder }: HouseholdSummary) {
    if (group === "ready") return <button aria-label={`Start ${name}`} disabled={busy} onClick={() => run(`/api/staff/households/${id}`, "PATCH", { action: "start" })}>Start</button>;
    if (toCheck > 0) return <Link href="/review" aria-label={`Check the upload from ${name}`}>Check</Link>;
    return <button aria-label={`Remind ${name}`} title={reminder.allowed ? undefined : reminder.why} disabled={busy || !reminder.allowed} onClick={() => run("/api/staff/reminders", "POST", { householdIds: [id] })}>{reminder.allowed ? "Remind" : "Reminded"}</button>;
  }

  const returnRow = (row: HouseholdSummary): Row => ({
    id: row.id,
    householdId: row.id,
    name: row.name,
    note: `${row.preparer}, ${row.group === "ready" ? `complete since ${unbroken(shortDay(row.since!))}` : `needs ${openThings(row)}`}`,
    action: nextStep(row),
  });

  const paperRow = ({ id, householdId, name: paper, state }: FieldPaper): Row => {
    const waiting = view.rows.find((row) => row.id === householdId);
    const { name, preparer } = view.names[householdId];
    return { id, householdId, name, state, note: `${paper}, ${preparer}`, action: state === "missing" && waiting ? nextStep(waiting) : undefined };
  };

  const week = "week" in choice ? papersOfWeek(view, choice.week) : null;
  const rows = "week" in choice ? week!.papers.map(paperRow) : lists[choice.list].map(returnRow);

  return (
    <section className={styles.returns}>
      <header>
        {week ? <h2>{week.title}</h2> : (
          <nav aria-label="Returns nobody has started">
            {TABS.map(({ list, label, icon }) => <button key={list} aria-pressed={"list" in choice && choice.list === list} onClick={() => onChoose({ list })}>{icon} {label} <b>{lists[list].length}</b></button>)}
          </nav>
        )}
        <div>
          {rows.length > FIRST && <button onClick={() => setShowsAll(!showsAll)}>{showsAll ? "Show fewer" : "Show all"}</button>}
          {week && <button onClick={() => onChoose({ list: "ready" })}>Back to returns</button>}
        </div>
      </header>
      {error && <p className="problem" role="alert">{error}</p>}
      {rows.length === 0 ? <p>Nothing here right now.</p> : (
        <ul data-busy={busy || undefined}>
          {(showsAll ? rows : rows.slice(0, FIRST)).map(({ id, householdId, name, note, state, action }) => (
            <li key={id}>
              {state && <i data-state={state} />}
              <div>
                <Link href={`/households/${householdId}`}>{name}</Link>
                <small title={note}>{note}</small>
              </div>
              {action}
            </li>
          ))}
        </ul>
      )}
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

/** Keeps "Mar 3" on one line on a phone. */
const unbroken = (day: string) => day.replace(" ", "\u00a0");

function openThings({ missingNames, answers, toCheck, noChecklist }: HouseholdSummary) {
  if (noChecklist) return "a checklist";
  const things = [...missingNames, toCheck > 0 && `${count(toCheck, "upload")} checked`, answers > 0 && count(answers, "answer")].filter(Boolean);
  return things.length > 1 ? `${things[0]} and ${things.length - 1} more` : `${things[0]}`;
}
