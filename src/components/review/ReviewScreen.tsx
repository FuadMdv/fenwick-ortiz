"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { countInWords, REVIEW_REASON } from "@/components/office/words";
import { Loading, PageHead } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { ReviewView } from "@/lib/office";
import { DecisionForm } from "./DecisionForm";
import { PaperSheet } from "./PaperSheet";
import styles from "./review.module.css";

/** Where does this paper belong? The paper, what the AI read on it, and the checklist it has to fit. */
export function ReviewScreen() {
  const { data, error } = useApi<ReviewView>("/api/staff/review");
  const [chosen, setChosen] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { documents } = data;
  if (documents.length === 0) return <NothingToCheck />;
  // After a paper is dealt with it leaves the queue, and the first one left opens by itself.
  const paper = documents.find((d) => d.id === chosen) ?? documents[0];

  return (
    <div className={styles.review}>
      <PageHead title={`${countInWords(documents.length, "paper")} ${documents.length === 1 ? "needs" : "need"} a person`} />
      <ul className={styles.queue}>
        {documents.map((d) => (
          <li key={d.id}>
            <button title={REVIEW_REASON[d.reviewReason!].full} aria-current={d.id === paper.id || undefined} onClick={() => setChosen(d.id)}>
              <b>{d.household.name}</b>
              <small>{REVIEW_REASON[d.reviewReason!].short}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.work} key={paper.id}>
        <section>
          <header>
            <div>
              <h2>{paper.fileName}</h2>
              <p>Sent {shortDay(paper.uploadedOn)}</p>
            </div>
            {paper.fileUrl && <a className="btn" href={paper.fileUrl} target="_blank" rel="noreferrer"><ExternalLink /> Open the file</a>}
          </header>
          <PaperSheet paper={paper} />
        </section>
        <DecisionForm paper={paper} />
      </div>
    </div>
  );
}

function NothingToCheck() {
  return (
    <div className={styles.done}>
      <h1>Every paper is filed</h1>
      <p>Clear uploads are ticked off without you. The next unclear one will wait here.</p>
      <Link className="btn btn-main" href="/">See what can start</Link>
    </div>
  );
}
