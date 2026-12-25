"use client";

import { useAction } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import styles from "./questions.module.css";

type QuestionProps = { question: PortalView["questions"][number]; isLocked?: boolean; isLarge?: boolean };

/** One question with two buttons. An answer can be changed the same way it was given. */
export function QuestionCard({ question: { id, text, answer }, isLocked, isLarge }: QuestionProps) {
  const { run, busy, error } = useAction();
  return (
    <div className={styles.question} data-large={isLarge || undefined}>
      <p>{text}</p>
      <div role="group" aria-label={text}>
        {(["yes", "no"] as const).map((value) => (
          <button key={value} className="btn" aria-pressed={answer === value} disabled={busy || isLocked} onClick={() => run(`/api/portal/questions/${id}`, "PATCH", { answer: value })}>{value === "yes" ? "Yes" : "No"}</button>
        ))}
      </div>
      {error && <p className="problem" role="alert">{error}</p>}
    </div>
  );
}
