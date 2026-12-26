"use client";

import { CirclePlay, Clock, SearchCheck } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { HouseholdSummary } from "@/lib/office";
import styles from "./folders.module.css";

/** One row of folders on a laptop. */
const FIRST = 4;
/** So many sheets look out of a folder. */
const SHEETS = 3;

type Tab = "ready" | "client" | "office";
const TABS: { tab: Tab; label: string; icon: ReactNode }[] = [
  { tab: "ready", label: "Can start", icon: <CirclePlay /> },
  { tab: "client", label: "Waiting for papers", icon: <Clock /> },
  { tab: "office", label: "Our check", icon: <SearchCheck /> },
];
const tabOf = ({ group, heldBy }: HouseholdSummary): Tab => (group === "ready" ? "ready" : heldBy);

/** Every return nobody has started is a folder. An orange one is complete and can be opened today. */
export function ReturnFolders({ rows }: { rows: HouseholdSummary[] }) {
  const [tab, setTab] = useState<Tab>("ready");
  const [showsAll, setShowsAll] = useState(false);
  const { run, busy, error } = useAction();
  const listed = rows.filter((row) => tabOf(row) === tab);

  return (
    <section className={styles.returns} aria-label="Returns nobody has started">
      <header>
        <nav>
          {TABS.map(({ tab: id, label, icon }) => (
            <button key={id} aria-pressed={id === tab} onClick={() => { setTab(id); setShowsAll(false); }}>{icon} {label} <b>{rows.filter((row) => tabOf(row) === id).length}</b></button>
          ))}
        </nav>
        {listed.length > FIRST && <button onClick={() => setShowsAll(!showsAll)}>{showsAll ? "Show fewer" : `Show all ${listed.length}`}</button>}
      </header>
      {error && <p className="problem" role="alert">{error}</p>}
      {listed.length === 0 && <p>Nothing here right now.</p>}
      <ul data-busy={busy || undefined}>
        {(showsAll ? listed : listed.slice(0, FIRST)).map((row) => (
          <li key={row.id} data-ready={tab === "ready" || undefined}>
            <Sheets row={row} />
            <div className={styles.front}>
              <Link href={`/households/${row.id}`}>{row.name}</Link>
              <p>{noteOf(row)}</p>
              <footer><span>{row.preparer}</span><NextStep row={row} busy={busy} run={run} /></footer>
            </div>
          </li>
        ))}
      </ul>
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
