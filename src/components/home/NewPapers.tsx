"use client";

import { FileText, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { FilingView, QueueView } from "@/lib/office";
import styles from "./papers.module.css";

const SHOWN = 4;

type NewPapersProps = { papers: QueueView["latest"]; filing: FilingView | null; toCheck: number };

/** The papers that came in last. On top the one the AI has read and only a person may file. */
export function NewPapers({ papers, filing, toCheck }: NewPapersProps) {
  const [search, setSearch] = useState("");
  const { run, busy, error } = useAction();
  const words = search.trim().toLowerCase();
  const found = papers.filter(({ id, name, household }) => (words || id !== filing?.document.id) && `${name} ${household.name}`.toLowerCase().includes(words));
  const file = ({ document: { id, kind, payer } }: FilingView) => run(`/api/staff/review/${id}`, "POST", { action: "file", kind, payer, line: "new" });

  return (
    <section className={styles.papers}>
      <header>
        <h2>New papers</h2>
        <label><Search /><input type="search" placeholder="Paper or client" aria-label="Find a paper" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      </header>
      {error && <p className="problem" role="alert">{error}</p>}
      <ul>
        {filing && !words && (
          <li data-open>
            <i><FileText /></i>
            <p><Link href="/review">{filing.newLine}</Link><small>Not on the checklist of {filing.household.name}</small></p>
            <button disabled={busy} onClick={() => file(filing)}>Add it</button>
          </li>
        )}
        {found.slice(0, filing && !words ? SHOWN - 1 : SHOWN).map(({ id, name, household, on, needsPerson }) => (
          <li key={id}>
            <i><FileText /></i>
            <p><Link href={needsPerson ? "/review" : `/households/${household.id}`}>{name}</Link><small>{household.name}</small></p>
            <span>{needsPerson ? "To check" : shortDay(on)}</span>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p>No paper like this.</p>}
      {toCheck > 0 && !words && <Link className={styles.all} href="/review">All {toCheck} papers that need a person</Link>}
    </section>
  );
}
