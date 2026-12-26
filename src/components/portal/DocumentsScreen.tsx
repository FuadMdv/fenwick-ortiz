"use client";

import { PenLine } from "lucide-react";
import Link from "next/link";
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
function standing({ stage, lines, questions, preparer, otherUploads, signing }: PortalView) {
  const missing = lines.filter((line) => line.state === "missing").length;
  const inCheck = lines.filter((line) => line.state === "review").length + otherUploads.filter((d) => d.isBeingChecked).length;
  const unanswered = questions.filter((q) => q.answer === null).length;

  if (signing?.acceptedOn) return { headline: "Your 2026 return is filed", next: "The IRS accepted it. There is nothing else to send." };
  if (signing?.signers.some((signer) => !signer.signedOn)) return { headline: "Your return is ready to sign", next: "We file it as soon as everyone has signed." };
  if (stage === "finished") return { headline: "Your 2026 return is finished", next: signing ? "It is signed, and we take care of the filing." : "A partner checks it now. Then we ask you to sign it." };
  if (stage === "started") return { headline: "We are working on your return", next: `${preparer} has everything and is preparing it now.` };
  if (missing > 0) return { headline: `${inWords(missing)} ${missing === 1 ? "document" : "documents"} to go`, next: `${preparer} starts your return when ${missing === 1 ? "it arrives" : "they arrive"}.` };
  if (unanswered > 0) return { headline: `${inWords(unanswered)} ${unanswered === 1 ? "answer" : "answers"} to go`, next: `${preparer} can start your return after that.` };
  if (inCheck > 0) return { headline: "We are checking your last upload", next: "Nothing else is needed from you." };
  if (lines.length === 0) return { headline: "Nothing to send yet", next: `${preparer} will look at your answers and get back to you.` };
  return { headline: "All your documents are in", next: `${preparer} will start your return soon.` };
}

/** A paper as a small page, with its form and who sent it. A missing one is only an outline. */
function PaperSheet({ line: { name, state } }: { line: PortalView["lines"][number] }) {
  const [form, sender] = name.split(" from ");
  return <li data-missing={state === "missing" || undefined}><b>{form}</b>{sender}</li>;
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
        {data.signing?.signers.some((signer) => !signer.signedOn) && <Link className={`btn btn-main ${styles.sign}`} href="/portal/sign"><PenLine /> Sign the return</Link>}
        {needed.length > 0 && (
          <div className={styles.progress}>
            <b>{arrived} of {needed.length} are in</b>
            <ul aria-hidden="true">
              {needed.toSorted((a, b) => Number(a.state === "missing") - Number(b.state === "missing")).map((line) => <PaperSheet key={line.id} line={line} />)}
            </ul>
          </div>
        )}
        {data.stage === "collecting" && data.lines.length > 0 && <Upload samples={data.samples} usesSavedAnswers={data.usesSavedAnswers} acceptsFiles={data.acceptsFiles} isNeeded={arrived < needed.length} />}
      </section>
      <DocumentLines portal={data} />
    </div>
  );
}
