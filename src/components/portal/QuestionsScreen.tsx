"use client";

import Link from "next/link";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import { QuestionCard } from "./QuestionCard";
import styles from "./questions.module.css";

/** One question at a time, in large type. The answers given so far stay below and can be changed. */
export function QuestionsScreen() {
  const { data, error } = useApi<PortalView>("/api/portal");
  if (!data) return <Loading error={error} />;

  const { questions, stage } = data;
  const next = questions.find((q) => q.answer === null);
  const answered = questions.filter((q) => q.answer !== null);

  return (
    <div className={styles.questions}>
      <section key={next?.id}>
        {next ? (
          <>
            {questions.length > 1 && <p className={styles.step}>Question {answered.length + 1} of {questions.length}</p>}
            <QuestionCard question={next} isLarge isLocked={stage === "finished"} />
          </>
        ) : (
          <>
            <h1>{answered.length > 0 ? "Thank you, that is all" : "No questions for you"}</h1>
            <Link className="btn btn-main" href="/portal">See your documents</Link>
          </>
        )}
      </section>
      {answered.length > 0 && (
        <section>
          <h2>Your answers</h2>
          <ul>{answered.map((question) => <li key={question.id}><QuestionCard question={question} isLocked={stage === "finished"} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
