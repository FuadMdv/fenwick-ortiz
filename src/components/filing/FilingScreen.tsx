"use client";

import { ArrowLeft, Check, FileText, Send, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import desk from "@/components/desk.module.css";
import { count, countInWords, FILING_STEP } from "@/components/office/words";
import { Tile, Tiles, type PaperKind } from "@/components/Tiles";
import { Loading, PageHead, Panel } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { FilingStep } from "@/lib/filing";
import type { FilingRow, FilingView } from "@/lib/filing-office";
import styles from "./filing.module.css";
import { ReturnSheet } from "./ReturnSheet";

type Pile = "us" | "client" | "irs" | "accepted";

/** Who has to move next. What waits for us stands first. */
const PILES: { id: Pile; name: string; steps: FilingStep[]; paper: PaperKind }[] = [
  { id: "us", name: "Our turn", steps: ["rejected", "check", "file"], paper: "marked" },
  { id: "client", name: "With the client", steps: ["sign"], paper: "missing" },
  { id: "irs", name: "Sent to the IRS", steps: ["sent"], paper: "signed" },
  { id: "accepted", name: "Accepted", steps: ["accepted"], paper: "ready" },
];

/** Which finished returns are not filed yet, and what does each one wait for? The chosen return lies on the desk. */
export function FilingScreen() {
  const { data, error } = useApi<FilingView>("/api/staff/filing");
  const [pileId, setPileId] = useState<Pile>("us");
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { rows, canCheck } = data;
  const rowsOf = ({ steps }: { steps: FilingStep[] }) => rows.filter((row) => steps.includes(row.step)).sort((a, b) => steps.indexOf(a.step) - steps.indexOf(b.step));
  const pile = PILES.find(({ id }) => id === pileId)!;
  const shown = rowsOf(pile);
  // A return that just moved on stays on the desk, although it left its pile.
  const picked = rows.find((row) => row.id === chosenId);
  const chosen = picked ?? shown[0];
  const accepted = rows.filter((row) => row.step === "accepted").length;

  return (
    <div className={desk.screen} data-picked={Boolean(picked)}>
      <PageHead title={`${countInWords(rows.length - accepted, "return")} on the way to the IRS`} note={`${count(accepted, "return")} accepted this season`} />
      <Tiles label="Who has to move next">
        {PILES.map((item) => <Tile key={item.id} label={item.name} value={rowsOf(item).length} paper={item.paper} isOpen={item.id === pileId} onClick={() => { setPileId(item.id); setChosenId(null); }} />)}
      </Tiles>
      <div className={desk.work}>
        <nav aria-label="Finished returns">
          <Panel title={pile.name} side={<small>{count(shown.length, "return")}</small>}>
            <ul className={desk.list}>
              {shown.map((row) => (
                <li key={row.id}>
                  <button aria-current={row === chosen} data-act={row.step === "rejected" || undefined} onClick={() => setChosenId(row.id)}>
                    <i><FileText /></i>
                    <span><b>{row.members}</b><small>{FILING_STEP[row.step]}</small></span>
                  </button>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="empty">Nothing waits here.</p>}
          </Panel>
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
  return `Sent on ${shortDay(filedOn!)}. Write down what the IRS answers, usually within two days.`;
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
    <section className={`${desk.chosen} ${styles.chosen}`}>
      <button className={desk.back} onClick={onBack}><ArrowLeft /> All returns</button>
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
        {step === "sent" && note === null && (
          <div className={styles.actions}>
            <button className="btn" onClick={() => setNote("")}><Undo2 /> Rejected</button>
            <button className="btn btn-main" disabled={busy} onClick={() => change({ action: "answer", reason: null })}><Check /> Accepted</button>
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
      {step === "sent" && note !== null && (
        <form action={() => change({ action: "answer", reason: note })}>
          <input className="input" aria-label="Why did the IRS reject it?" placeholder="Why did the IRS reject it?" value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          <button className="btn" type="button" onClick={() => setNote(null)}>Cancel</button>
          <button className="btn btn-main" disabled={busy || note.trim().length < 3}>Save</button>
        </form>
      )}
      {error && <p className="problem" role="alert">{error}</p>}
      <ReturnSheet sheet={row.sheet} />
    </section>
  );
}
