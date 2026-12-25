"use client";

import { count } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { PortalView } from "@/lib/portal";
import { QuestionCard } from "./QuestionCard";
import styles from "./documents.module.css";

type Line = PortalView["lines"][number];

/** The checklist in the order that matters to a client: what to send, what we have, what will not come. */
export function DocumentLines({ portal }: { portal: PortalView }) {
  const { run, busy, error } = useAction();
  const { lines, otherUploads, reminder, stage, questions } = portal;
  const isOpen = stage === "collecting";
  const inState = (...states: Line["state"][]) => lines.filter((line) => states.includes(line.state));
  const missing = inState("missing");
  const openQuestions = isOpen ? questions.filter((q) => q.answer === null) : [];
  const arrived = inState("received", "review");
  const notComing = inState("not-this-year");
  const mark = (line: Line, notThisYear: boolean) => run(`/api/portal/items/${line.id}`, "PATCH", { notThisYear });

  return (
    <div className={styles.lines}>
      {error && <p className="problem" role="alert">{error}</p>}

      {missing.length + openQuestions.length > 0 && (
        <section>
          <h2>{reminder ? `We asked for this on ${shortDay(reminder.sentOn)}` : "Still to send"}</h2>
          <ul>
            {missing.map((line) => (
              <li key={line.id} className={styles.open}>
                <div><b>{line.name}</b><p>{line.reason}</p></div>
                <button disabled={busy} onClick={() => mark(line, true)}>I will not have this</button>
              </li>
            ))}
            {openQuestions.map((question) => <li key={question.id}><div><QuestionCard question={question} /></div></li>)}
          </ul>
        </section>
      )}

      {otherUploads.length > 0 && (
        <section>
          <h2>Other uploads</h2>
          <ul>
            {otherUploads.map((d) => <li key={d.id}><div><b>{d.fileName}</b><p data-act={d.needsAction || undefined}>{d.note}</p></div><time>{shortDay(d.uploadedOn)}</time></li>)}
          </ul>
        </section>
      )}

      {arrived.length > 0 && (
        // While papers are still to come, the ones we have stay folded away.
        <details open={missing.length + openQuestions.length === 0}>
          <summary>{isOpen ? `We have ${count(arrived.length, "document")}` : "Your documents"}</summary>
          <ul>
            {arrived.map((line) => (
              <li key={line.id}>
                <div><b>{line.name}</b>{line.state === "review" && <p>A person at our office is checking this one.</p>}</div>
                <time title={line.fileName ?? undefined}>{line.uploadedOn && shortDay(line.uploadedOn)}</time>
              </li>
            ))}
          </ul>
        </details>
      )}

      {notComing.length > 0 && (
        <section>
          <h2>Not this year</h2>
          <ul>
            {notComing.map((line) => (
              <li key={line.id}>
                <div><b>{line.name}</b><p>You told us you will not have this one.</p></div>
                {isOpen && <button disabled={busy} onClick={() => mark(line, false)}>I do have it</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
