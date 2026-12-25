"use client";

import { FileCheck, FileText, FolderInput, ScanText } from "lucide-react";
import Link from "next/link";
import { marksOf, pieces } from "@/components/office/marks";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import type { FilingView } from "@/lib/office";
import styles from "./filing.module.css";

/** One upload the sorter has already named. A person looks at the words it went by and files it. */
export function FilingCard({ filing, toCheck }: { filing: FilingView | null; toCheck: number }) {
  return filing ? <PaperToFile key={filing.document.id} filing={filing} /> : <NothingToFile toCheck={toCheck} />;
}

function PaperToFile({ filing: { document, household, newLine } }: { filing: FilingView }) {
  const { run, busy, error } = useAction();
  const { id, kind, payer } = document;
  const file = () => run(`/api/staff/review/${id}`, "POST", { action: "file", kind, payer, line: "new" });

  return (
    <section className={styles.card} data-busy={busy || undefined}>
      <h2><ScanText />New paper to file</h2>
      <div className={styles.paper}>
        <header><i><FileText /></i><div><h3>{newLine}</h3><small>Sent by {household.name}</small></div></header>
        <dl>
          {wordsFound(document).map(({ label, line }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{line.map((part, i) => (typeof part === "string" ? part : <mark key={i}>{part.found}</mark>))}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className={styles.question}>Add it to the <Link href={`/households/${household.id}`}>{household.name}</Link> checklist?</p>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className={styles.file} disabled={busy} onClick={file}><FolderInput /> File under {household.name}</button>
    </section>
  );
}

/** The two lines of the paper that decide where it goes: what form it is, and who it is from. */
function wordsFound(document: FilingView["document"]) {
  const lines = (document.text ?? "").split("\n");
  return marksOf(document).filter(({ label }) => label !== "Tax year").flatMap((mark) => {
    const line = lines.find((text) => text.includes(mark.found));
    return line ? [{ label: mark.label, line: pieces(line, [mark]) }] : [];
  });
}

function NothingToFile({ toCheck }: { toCheck: number }) {
  return (
    <section className={styles.card}>
      <h2><FileCheck />{toCheck > 0 ? "The rest needs a person" : "All papers are filed"}</h2>
      <p className={styles.question}>{toCheck > 0 ? `The AI could not place ${count(toCheck, "upload")} with certainty.` : "New uploads that need a person will show up here."}</p>
      {toCheck > 0 && <Link className={styles.file} href="/review">Open the review queue</Link>}
    </section>
  );
}
