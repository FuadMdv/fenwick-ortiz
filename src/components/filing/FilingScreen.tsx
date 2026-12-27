"use client";

import { ArrowLeft, Check, Send, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { count, countInWords } from "@/components/office/words";
import { Loading, PageHead } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { FilingStep } from "@/lib/filing";
import type { FilingRow, FilingView } from "@/lib/filing-office";
import styles from "./filing.module.css";
import { ReturnSheet } from "./ReturnSheet";

/** What waits for us stands first. */
const GROUPS: { step: FilingStep; name: string }[] = [
  { step: "rejected", name: "Rejected by the IRS" },
  { step: "check", name: "Partner check" },
  { step: "file", name: "Ready to file" },
  { step: "sign", name: "With the client" },
  { step: "sent", name: "Sent to the IRS" },
  { step: "accepted", name: "Accepted" },
];

/** Which finished returns are not filed yet, and what does each one wait for? The chosen return lies on the desk. */
export function FilingScreen() {
  const { data, error } = useApi<FilingView>("/api/staff/filing");
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { rows, canCheck } = data;
  const groups = GROUPS.map((group) => ({ ...group, rows: rows.filter((row) => row.step === group.step) })).filter((group) => group.rows.length);
  const picked = rows.find((row) => row.id === chosenId);
  const chosen = picked ?? groups[0]?.rows[0];
  const accepted = rows.filter((row) => row.step === "accepted").length;

  return (
    <div className={styles.filing} data-picked={Boolean(picked)}>
      <PageHead title={`${countInWords(rows.length - accepted, "return")} on the way to the IRS`} note={`${count(accepted, "return")} accepted this season`} />
      <div className={styles.work}>
        <nav aria-label="Finished returns">
          {groups.map(({ step, name, rows: ofStep }) => {
            const heading = <h2>{name} <span>{ofStep.length}</span></h2>;
            const list = <ul>{ofStep.map((row) => <li key={row.id}><button aria-current={row === chosen} onClick={() => setChosenId(row.id)}>{row.members}</button></li>)}</ul>;
            // An accepted return is done, so those stay folded.
            return step === "accepted"
              ? <details key={step} data-step={step} open={ofStep.includes(chosen)}><summary>{heading}</summary>{list}</details>
              : <section key={step} data-step={step}>{heading}{list}</section>;
          })}
        </nav>
        {chosen && <ChosenReturn key={chosen.id} row={chosen} canCheck={canCheck} onStay={() => setChosenId(chosen.id)} onBack={() => setChosenId(null)} />}
      </div>
    </div>
  );
}

/** One sentence on what the return waits for. */
function standing({ step, unsigned, answer, filedOn, total }: FilingRow, canCheck: boolean) {
  if (step === "check") return canCheck ? "Look it over. After your approval it goes to the client." : "It waits for a partner.";
  if (step === "sign") return `${unsigned.join(" and ")} ${unsigned.length > 1 ? "have" : "has"} not signed yet.`;
  if (step === "file") return "Everyone has signed. It can go to the IRS.";
  if (step === "rejected") return answer!.reason;
  if (step === "accepted") return `The IRS accepted it on ${shortDay(answer!.on)}.${total ? ` The invoice was $${total}.` : ""}`;
  return `Sent on ${shortDay(filedOn!)}. The IRS usually answers within two days.`;
}

type ChosenProps = { row: FilingRow; canCheck: boolean; onStay: () => void; onBack: () => void };

function ChosenReturn({ row, canCheck, onStay, onBack }: ChosenProps) {
  const { run, busy, error } = useAction();
  const [note, setNote] = useState<string | null>(null);
  const { step } = row;
  const change = (body: object) => {
    onStay();
    void run(`/api/staff/filing/${row.id}`, "PATCH", body);
  };

  return (
    <section className={styles.chosen}>
      <button className={styles.back} onClick={onBack}><ArrowLeft /> All returns</button>
      <header>
        <div>
          <h2><Link href={`/households/${row.id}`}>{row.members}</Link></h2>
          <p data-problem={step === "rejected" || undefined}>{standing(row, canCheck)}</p>
        </div>
        {step === "check" && canCheck && note === null && (
          <div className={styles.actions}>
            <button className="btn" onClick={() => setNote("")}><Undo2 /> Send back</button>
            <button className="btn btn-main" disabled={busy} onClick={() => change({ action: "approve" })}><Check /> Approve</button>
          </div>
        )}
        {(step === "file" || step === "rejected") && (
          <div className={styles.actions}><button className="btn btn-main" disabled={busy} onClick={() => change({ action: "file" })}><Send /> {step === "file" ? "File with the IRS" : "File again"}</button></div>
        )}
      </header>
      {step === "check" && note !== null && (
        <form action={() => change({ action: "send-back", note })}>
          <input className="input" aria-label="What should change?" placeholder={`What should ${row.preparer.split(" ")[0]} change?`} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          <button className="btn" type="button" onClick={() => setNote(null)}>Cancel</button>
          <button className="btn btn-main" disabled={busy || note.trim().length < 3}>Send back</button>
        </form>
      )}
      {error && <p className="problem" role="alert">{error}</p>}
      <ReturnSheet sheet={row.sheet} />
    </section>
  );
}
