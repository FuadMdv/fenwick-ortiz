"use client";

import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import { DocumentLines } from "./DocumentLines";
import { QuestionsScreen } from "./QuestionsScreen";
import { Upload } from "./Upload";
import styles from "./documents.module.css";

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** One headline and one sentence that say where the client stands and what happens next. */
function standing({ stage, lines, questions, preparer, otherUploads }: PortalView) {
  const missing = lines.filter((line) => line.state === "missing").length;
  const inCheck = lines.filter((line) => line.state === "review").length + otherUploads.filter((d) => d.isBeingChecked).length;
  const unanswered = questions.filter((q) => q.answer === null).length;

  if (stage === "finished") return { headline: "Your 2026 return is finished", next: "There is nothing else to send." };
  if (stage === "started") return { headline: "We are working on your return", next: `${preparer} has everything and is preparing it now.` };
  if (missing > 0) return { headline: `${inWords(missing)} ${missing === 1 ? "document" : "documents"} to go`, next: `${preparer} starts your return when ${missing === 1 ? "it arrives" : "they arrive"}.` };
  if (unanswered > 0) return { headline: `${inWords(unanswered)} ${unanswered === 1 ? "answer" : "answers"} to go`, next: `${preparer} can start your return after that.` };
  if (inCheck > 0) return { headline: "We are checking your last upload", next: "Nothing else is needed from you." };
  if (lines.length === 0) return { headline: "Nothing to send yet", next: `${preparer} will look at your answers and get back to you.` };
  return { headline: "All your documents are in", next: `${preparer} will start your return soon.` };
}

/** What do I still have to send? The list of a new client is built from questions, so all of those come first. */
export function DocumentsScreen() {
  const { data, error } = useApi<PortalView>("/api/portal");
  if (!data) return <Loading error={error} />;
  if (data.isNew && data.questions.some((q) => q.answer === null)) return <QuestionsScreen />;

  const { headline, next } = standing(data);
  const needed = data.lines.filter((line) => line.state !== "not-this-year");
  const arrived = needed.filter((line) => line.state === "received").length;
  return (
    <div className={styles.documents}>
      <section className={styles.lead}>
        <h1>{headline}</h1>
        <p>{next}</p>
        {needed.length > 0 && (
          <div className={styles.progress}>
            <span><i style={{ width: `${(arrived / needed.length) * 100}%` }} /></span>
            <b>{arrived} of {needed.length} are in</b>
          </div>
        )}
        {data.stage === "collecting" && data.lines.length > 0 && <Upload samples={data.samples} usesSavedAnswers={data.usesSavedAnswers} acceptsFiles={data.acceptsFiles} isNeeded={arrived < needed.length} />}
      </section>
      <DocumentLines portal={data} />
    </div>
  );
}
