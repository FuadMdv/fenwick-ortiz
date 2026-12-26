"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DocumentDrawer } from "@/components/office/DocumentDrawer";
import { count, countInWords, FILING_STEP } from "@/components/office/words";
import { Loading, PageHead } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { DocumentView, HouseholdView } from "@/lib/office";
import { stageOf } from "@/lib/stages";
import { PaperTiles } from "./PaperTiles";
import styles from "./household.module.css";

/** What is still missing here? Every paper we asked for as a tile, and one next step. */
export function HouseholdScreen({ id }: { id: string }) {
  const { data: household, error } = useApi<HouseholdView>(`/api/staff/households/${id}`);
  const { run, busy, error: refusal } = useAction();
  const [open, setOpen] = useState<DocumentView | null>(null);
  if (!household) return <Loading error={error} />;

  const change = (body: object) => run(`/api/staff/households/${id}`, "PATCH", body);
  const stage = stageOf(household);
  const { otherDocuments, questions, reminders, reminder, lines } = household;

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

      <PaperTiles household={household} onOpen={setOpen} />

      <div className={styles.details}>
        <section>
          <h2>With the client</h2>
          <ul>
            {questions.map((q) => <li key={q.id}><span>{q.text}</span><b data-open={q.answer === null || undefined}>{q.answer === null ? "No answer yet" : q.answer === "yes" ? "Yes" : "No"}</b></li>)}
            {otherDocuments.map((d) => (
              <li key={d.id}>
                <span>{d.status === "review" ? <Link href="/review">{d.fileName}</Link> : <button onClick={() => setOpen(d)}>{d.fileName}</button>}</span>
                <b data-open={d.status === "review" || undefined}>{d.status === "review" ? "Needs our check" : d.status === "returned" ? "Sent back" : "Extra copy"}</b>
              </li>
            ))}
            {reminders.map((r) => <li key={r.id}><span title={r.text}>Reminder from {r.sentBy}</span><b>{shortDay(r.sentOn)}</b></li>)}
            {questions.length + reminders.length + otherDocuments.length === 0 && <li><span>No questions and no reminders so far</span></li>}
          </ul>
        </section>
        <section>
          <h2>Return</h2>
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
            {household.filingStep && <div><dt>Now</dt><dd>{FILING_STEP[household.filingStep]}</dd></div>}
            <div><dt>Last year</dt><dd>{household.isNew ? "New client" : `${household.state}, ${household.dependents === 0 ? "no dependents" : count(household.dependents, "dependent")}`}</dd></div>
          </dl>
        </section>
      </div>
      {open && <DocumentDrawer document={open} reason={lines.find((line) => line.document?.id === open.id)?.reason} canReopen={open.status === "accepted" && stage !== "finished"} onClose={() => setOpen(null)} />}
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
