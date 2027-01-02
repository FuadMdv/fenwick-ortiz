"use client";

import { PenLine } from "lucide-react";
import Link from "next/link";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { shortDay, taxYear } from "@/lib/clock";
import type { PortalView } from "@/lib/portal";
import { ClientFolder } from "./ClientFolder";
import { ExtensionCard } from "./ExtensionCard";
import { QuestionCard } from "./QuestionCard";
import { QuestionsScreen } from "./QuestionsScreen";
import { Upload, useUpload } from "./Upload";
import styles from "./documents.module.css";

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** One headline and one sentence that say where the client stands and what happens next. */
function standing({ stage, lines, questions, preparer, otherUploads, signing }: PortalView) {
  const missing = lines.filter((line) => line.state === "missing").length;
  const inCheck = lines.filter((line) => line.state === "review").length + otherUploads.filter((d) => d.isBeingChecked).length;
  const unanswered = questions.filter((q) => q.answer === null).length;

  if (signing?.acceptedOn) return { headline: `Your ${taxYear()} return is filed`, next: "The IRS accepted it. There is nothing else to send." };
  if (signing?.signers.some((signer) => !signer.signedOn)) return { headline: "Your return is ready to sign", next: "We file it as soon as everyone has signed." };
  if (stage === "finished") return { headline: `Your ${taxYear()} return is finished`, next: signing ? "It is signed, and we take care of the filing." : "A partner checks it now. Then we ask you to sign it." };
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
  const upload = useUpload();
  if (!data) return <Loading error={error} />;
  if (data.isNew && data.questions.some((q) => q.answer === null)) return <QuestionsScreen />;

  const { headline, next } = standing(data);
  const { stage, lines, reminder, otherUploads, signing, acceptsFiles } = data;
  const canSend = stage === "collecting" && lines.length > 0;
  const openQuestions = stage === "collecting" ? data.questions.filter((q) => q.answer === null) : [];
  return (
    <div className={styles.documents}>
      <section className={styles.lead}>
        <h1>{headline}</h1>
        <p>{next}{canSend && reminder && ` We asked you on ${shortDay(reminder.sentOn)}.`}</p>
        {signing?.signers.some((signer) => !signer.signedOn) && <Link className={`btn btn-main ${styles.sign}`} href="/portal/sign"><PenLine /> Sign the return</Link>}
        {data.extension && stage !== "finished" && <ExtensionCard extension={data.extension} />}
        {openQuestions.length + otherUploads.length > 0 && (
          <ul className={styles.also}>
            {openQuestions.map((question) => <li key={question.id}><QuestionCard question={question} /></li>)}
            {otherUploads.map((d) => <li key={d.id}><b>{d.fileName}</b><time>{shortDay(d.uploadedOn)}</time><p data-act={d.needsAction || undefined}>{d.note}</p></li>)}
          </ul>
        )}
      </section>
      {lines.length > 0 && (
        <div className="desk"><ClientFolder portal={data} onDropFile={canSend && acceptsFiles && !upload.busy ? (file) => void upload.send("file", file) : undefined}>
          {canSend && <Upload samples={data.samples} usesSavedAnswers={data.usesSavedAnswers} acceptsFiles={acceptsFiles} upload={upload} />}
        </ClientFolder></div>
      )}
    </div>
  );
}
