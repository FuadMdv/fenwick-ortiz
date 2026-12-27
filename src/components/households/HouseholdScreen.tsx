"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { count, countInWords, FILING_STEP } from "@/components/office/words";
import { Loading, PageHead } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { HouseholdView } from "@/lib/office";
import { stageOf } from "@/lib/stages";
import { inOrder, OpenFolder } from "./OpenFolder";
import { MissingPaper, OpenPaper } from "./OpenPaper";
import folder from "./folder.module.css";
import styles from "./household.module.css";

/** What is still missing here? The open folder, one paper of it to read, and one next step. */
export function HouseholdScreen({ id }: { id: string }) {
  const { data: household, error } = useApi<HouseholdView>(`/api/staff/households/${id}`);
  const { run, busy, error: refusal } = useAction();
  const [askedId, setAskedId] = useState<string | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  // On a phone the paper lies under the folder, so a press brings it into view.
  useEffect(() => { if (askedId) paper.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [askedId]);
  if (!household) return <Loading error={error} />;

  const change = (body: object) => run(`/api/staff/households/${id}`, "PATCH", body);
  const stage = stageOf(household);
  const { otherDocuments, questions, reminders, reminder, lines, answers } = household;
  const papers = inOrder(lines);
  /** Until somebody asks for a paper, the one that needs us or the client lies open. */
  const chosenId = askedId ?? (papers.find(({ state }) => state === "review") ?? papers.find(({ state }) => state === "missing") ?? papers[0])?.id ?? null;
  const line = lines.find(({ id }) => id === chosenId);
  const document = line ? line.document : otherDocuments.find(({ id }) => id === chosenId);
  const hasTalk = questions.length + reminders.length + otherDocuments.length > 0;

  return (
    <div className={styles.household}>
      <Link className={styles.back} href="/households"><ArrowLeft /> All households</Link>
      <PageHead title={household.members} note={standing(household)}>
        {stage === "waiting" && household.toCheck > 0 && !reminder.allowed && <Link className="btn btn-main" href="/review">Check the upload</Link>}
        {stage === "waiting" && !(household.toCheck > 0 && !reminder.allowed) && <button className="btn btn-main" title={reminder.allowed ? undefined : reminder.why} disabled={busy || !reminder.allowed} onClick={() => run("/api/staff/reminders", "POST", { householdIds: [id] })}>{reminder.allowed || household.noChecklist ? "Send a reminder" : "Reminded this week"}</button>}
        {stage === "ready" && <button className="btn btn-main" disabled={busy} onClick={() => change({ action: "start" })}>Start this return</button>}
        {stage === "working" && <button className="btn btn-main" disabled={busy} onClick={() => change({ action: "finish" })}>Send to the partner check</button>}
        {household.filingStep && household.filingStep !== "accepted" && <Link className="btn" href="/filing">Open sign and file</Link>}
      </PageHead>
      {refusal && <p className="problem" role="alert">{refusal}</p>}

      {household.sentBack && <p className={styles.note}><b>{household.sentBack.by} sent this return back.</b> {household.sentBack.note}</p>}

      <div className={folder.desk}>
        <OpenFolder household={household} chosenId={chosenId} onChoose={setAskedId}>
          <dl>
            <div>
              <dt><label htmlFor="preparer">Preparer</label></dt>
              <dd>{household.preparers.length === 0 ? household.preparer : (
                <select id="preparer" value={household.preparerId} disabled={busy} onChange={(e) => change({ action: "assign", preparerId: e.target.value })}>
                  {household.preparers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}</dd>
            </div>
            <div><dt>Due</dt><dd>{shortDay(household.deadline)}{household.extensionFiled && ", extended"}</dd></div>
            {household.filingStep
              ? <div><dt>Now</dt><dd>{FILING_STEP[household.filingStep]}</dd></div>
              : <div><dt>Last year</dt><dd>{household.isNew ? "New client" : `${household.state}, ${household.dependents === 0 ? "no dependents" : count(household.dependents, "dependent")}`}</dd></div>}
          </dl>
        </OpenFolder>
        <div key={chosenId} ref={paper} className={folder.place}>
          {document ? <OpenPaper document={document} line={line} canReopen={document.status === "accepted" && stage !== "finished"} />
            : line ? <MissingPaper line={line} reminders={reminders} />
              : <p className={folder.empty}>{answers > 0 ? "The checklist fills itself from the client’s answers." : "Nothing to ask for. Talk to the client about what they earned in 2026."}</p>}
        </div>
      </div>

      {hasTalk && (
        <section className={styles.talk}>
          <h2>With the client</h2>
          <ul>
            {questions.map((q) => <li key={q.id}><span>{q.text}</span><b data-open={q.answer === null || undefined}>{q.answer === null ? "No answer yet" : q.answer === "yes" ? "Yes" : "No"}</b></li>)}
            {otherDocuments.map((d) => (
              <li key={d.id}>
                <button onClick={() => setAskedId(d.id)}>{d.fileName}</button>
                <b data-open={d.status === "review" || undefined}>{d.status === "review" ? "Needs our check" : d.status === "returned" ? "Sent back" : "Extra copy"}</b>
              </li>
            ))}
            {reminders.map((r) => <li key={r.id}><span title={r.text}>Reminder from {r.sentBy}</span><b>{shortDay(r.sentOn)}</b></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

/** One sentence on where the return stands. */
function standing(household: HouseholdView) {
  if (household.finishedOn) return `Finished on ${shortDay(household.finishedOn)}`;
  if (household.startedOn) return `In preparation since ${shortDay(household.startedOn)}`;
  if (household.group === "ready") return "Everything is in, this return can start today";
  if (household.noChecklist) return "The client answered no to every question. Please check with them";
  const { arrived, expected, toCheck, answers } = household;
  if (arrived === 0 && expected > 0) return "Nothing is in yet";
  if (arrived < expected) return `${arrived} of ${expected} papers are in`;
  return toCheck > 0 ? "One of us has to check an upload" : `${countInWords(answers, "answer")} to go`;
}
