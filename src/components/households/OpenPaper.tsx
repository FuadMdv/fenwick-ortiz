import { ExternalLink, RotateCcw, SearchCheck } from "lucide-react";
import Link from "next/link";
import { REVIEW_REASON } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { FORM_MEANING } from "@/lib/forms";
import type { DocumentView, HouseholdView } from "@/lib/office";
import { namesOf, type Line } from "./OpenFolder";
import styles from "./folder.module.css";

/** The paper that was pulled out of the folder: what it is, when it came and who looked at it. */
export function OpenPaper({ document, line, canReopen }: { document: DocumentView; line: Line | undefined; canReopen: boolean }) {
  const { run, busy, error } = useAction();
  const { title, from } = line ? namesOf(line) : { title: document.kind === "other" ? document.fileName : document.kind, from: document.payer };
  const isOpen = document.status === "review";
  return (
    <article className={styles.paper} data-open={isOpen || undefined}>
      <header>
        <small>{FORM_MEANING[document.kind]}</small>
        <h2>{title}</h2>
        <p>{from ?? "No sender on it"}</p>
        <b>{document.taxYear ?? "No year"}</b>
      </header>
      {line && !document.text && <p className={styles.reason}>{line.reason}</p>}
      {isOpen && <p className={styles.problem}>{REVIEW_REASON[document.reviewReason!].short}</p>}
      {document.text && <p className={styles.text}>{document.text}</p>}
      <dl>
        <div><dt>Came in</dt><dd>{shortDay(document.uploadedOn)}</dd></div>
        <div><dt>File</dt><dd>{document.fileName}</dd></div>
        <div><dt>Checked by</dt><dd>{isOpen ? "Nobody yet" : (document.checkedBy ?? "The AI, it was clear")}</dd></div>
      </dl>
      {error && <p className="problem" role="alert">{error}</p>}
      <footer>
        {isOpen && <Link className="btn" href="/review"><SearchCheck /> Check it</Link>}
        {document.fileUrl && <a className="btn" href={document.fileUrl} target="_blank" rel="noreferrer"><ExternalLink /> Open the file</a>}
        {canReopen && <button className="btn" disabled={busy} onClick={() => run(`/api/staff/review/${document.id}`, "POST", { action: "reopen" })}><RotateCcw /> Check it again</button>}
      </footer>
    </article>
  );
}

/** The empty place of a paper that has not come, with the words the client got about it. */
export function MissingPaper({ line, reminders }: { line: Line; reminders: HouseholdView["reminders"] }) {
  const { title, from } = namesOf(line);
  const isExpected = line.state === "missing";
  return (
    <article className={styles.paper} data-missing={isExpected ? "" : "not-this-year"}>
      <header>
        <small>{FORM_MEANING[line.kind]}</small>
        <h2>{title}</h2>
        <p>{from}</p>
        <b>{isExpected ? "Missing" : "Not this year"}</b>
      </header>
      <p className={styles.reason}>{line.reason}</p>
      {isExpected && <dl><div><dt>Last reminder</dt><dd>{reminders[0] ? `${shortDay(reminders[0].sentOn)}, ${reminders[0].sentBy}` : "None yet"}</dd></div></dl>}
    </article>
  );
}
