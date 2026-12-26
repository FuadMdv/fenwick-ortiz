"use client";

import { FileCheck, FolderInput, ScanText } from "lucide-react";
import Link from "next/link";
import { marksOf, pieces } from "@/components/office/marks";
import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import type { FilingView } from "@/lib/office";
import styles from "./filing.module.css";

/** One upload the sorter has already read. A person looks at the paper and files it. */
export function FilingDesk({ filing, toCheck }: { filing: FilingView | null; toCheck: number }) {
  return filing ? <PaperToFile key={filing.document.id} filing={filing} /> : <NothingToFile toCheck={toCheck} />;
}

function PaperToFile({ filing: { document, household, newLine, lines } }: { filing: FilingView }) {
  const { run, busy, error } = useAction();
  const { id, kind, payer } = document;
  const file = () => run(`/api/staff/review/${id}`, "POST", { action: "file", kind, payer, line: "new" });

  return (
    <section className={styles.desk} data-busy={busy || undefined}>
      <Paper document={document} />
      <div className={styles.question}>
        <h2><ScanText /> New paper to file</h2>
        <h3>{newLine}</h3>
        <p>The AI read it and it belongs to the <Link href={`/households/${household.id}`}>{household.name}</Link> household. Their checklist has {count(lines.length, "paper")}, and this one is not on it.</p>
        {error && <p className="problem" role="alert">{error}</p>}
        <button className={styles.file} disabled={busy} onClick={file}><FolderInput /> File under {household.name}</button>
      </div>
    </section>
  );
}

/** The client's paper, line by line, with the words the AI went by. */
function Paper({ document }: { document: FilingView["document"] }) {
  // The numbers were hidden before the AI saw the paper, and they stay hidden here.
  const [title, ...lines] = (document.text ?? document.fileName).replaceAll("[amount]", "•••••").split("\n");
  const marks = marksOf(document);
  const marked = (text: string) => pieces(text, marks).map((part, i) => (typeof part === "string" ? part : <mark key={i}>{part.found}</mark>));
  return (
    <div className={styles.paper}>
      <h4>{marked(title.replace(/\s{2,}/g, " "))}</h4>
      <dl>
        {lines.map((line, i) => {
          // Printed forms put a wide gap between a label and its value.
          const [label, ...value] = line.split(/\s{2,}/).filter(Boolean);
          return value.length > 0 ? <div key={i}><dt>{label}</dt><dd>{marked(value.join(" "))}</dd></div> : label && <div key={i}><dd>{marked(label)}</dd></div>;
        })}
      </dl>
    </div>
  );
}

function NothingToFile({ toCheck }: { toCheck: number }) {
  return (
    <section className={styles.desk}>
      <div className={styles.question}>
        <h2><FileCheck /> {toCheck > 0 ? "The rest needs a person" : "All papers are filed"}</h2>
        <p>{toCheck > 0 ? `The AI could not place ${count(toCheck, "upload")} with certainty.` : "New uploads that need a person will show up here."}</p>
        {toCheck > 0 && <Link className={styles.file} href="/review">Open the review queue</Link>}
      </div>
    </section>
  );
}
