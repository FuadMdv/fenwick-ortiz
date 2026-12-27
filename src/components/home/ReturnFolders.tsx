"use client";

import Link from "next/link";
import { useState } from "react";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { HouseholdSummary } from "@/lib/office";
import styles from "./folders.module.css";

/** One row of folders on a laptop. */
const FIRST = 4;
/** So many sheets look out of a folder. */
const SHEETS = 2;

/** Every return nobody has started is a folder. A complete one can be opened today. */
export function ReturnFolders({ rows }: { rows: HouseholdSummary[] }) {
  const [showsAll, setShowsAll] = useState(false);
  const { run, busy, error } = useAction();

  return (
    <section className={styles.returns} aria-label="Returns nobody has started">
      {error && <p className="problem" role="alert">{error}</p>}
      {rows.length === 0 && <p>Nothing here right now.</p>}
      <ul data-busy={busy || undefined}>
        {(showsAll ? rows : rows.slice(0, FIRST)).map((row) => (
          <li key={row.id}>
            <Sheets row={row} />
            <div className={styles.front}>
              <Link href={`/households/${row.id}`}>{row.name}</Link>
              <p>{noteOf(row)}</p>
              <footer><span>{row.preparer}</span><NextStep row={row} busy={busy} run={run} /></footer>
            </div>
          </li>
        ))}
      </ul>
      {rows.length > FIRST && <button className="btn" onClick={() => setShowsAll(!showsAll)}>{showsAll ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </section>
  );
}

/** What is missing lies on top, because that is what we wait for. */
function Sheets({ row }: { row: HouseholdSummary }) {
  const papers = row.cells.flatMap((cell) => cell?.papers ?? []).filter(({ state }) => state !== "not-this-year");
  const isMissing = ({ on }: (typeof papers)[number]) => on === null;
  const shown = [...papers.filter((paper) => !isMissing(paper)), ...papers.filter(isMissing)].slice(-SHEETS);
  return (
    <div className={styles.sheets}>
      {shown.map((paper, i) => <span key={i} data-missing={isMissing(paper) || undefined}>{paper.name.replace(" from ", ", ")}</span>)}
    </div>
  );
}

function noteOf({ group, since, expected, noChecklist, missingNames, answers, toCheck }: HouseholdSummary) {
  if (group === "ready") return `${count(expected, "paper")}, complete ${shortDay(since!)}`;
  if (noChecklist) return "Needs a checklist";
  if (missingNames.length > 0) return `${count(missingNames.length, "paper")} missing`;
  return answers > 0 ? `Needs ${count(answers, "answer")}` : `${count(toCheck, "upload")} to check`;
}

type StepProps = { row: HouseholdSummary; busy: boolean; run: ReturnType<typeof useAction>["run"] };

export function NextStep({ row: { id, name, group, toCheck, reminder }, busy, run }: StepProps) {
  if (group === "ready") return <button aria-label={`Start ${name}`} disabled={busy} onClick={() => run(`/api/staff/households/${id}`, "PATCH", { action: "start" })}>Start</button>;
  if (toCheck > 0) return <Link href="/review" aria-label={`Check the upload from ${name}`}>Check</Link>;
  return (
    <button aria-label={`Remind ${name}`} title={reminder.allowed ? undefined : reminder.why} disabled={busy || !reminder.allowed} onClick={() => run("/api/staff/reminders", "POST", { householdIds: [id] })}>
      {reminder.allowed ? "Remind" : "Reminded"}
    </button>
  );
}
