"use client";

import { ArrowLeft, CalendarClock, CalendarPlus, Send, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import desk from "@/components/desk.module.css";
import { count, countInWords } from "@/components/office/words";
import { Tile, Tiles, type PaperKind } from "@/components/Tiles";
import { Loading, PageHead, Panel } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { shareOfWay, type ExtensionStep } from "@/lib/extension";
import type { ExtensionRow, ExtensionsView } from "@/lib/extension-office";
import { ExtensionSheet } from "./ExtensionSheet";
import styles from "./extensions.module.css";

const PILES: { step: ExtensionStep; name: string; paper: PaperKind }[] = [
  { step: "none", name: "May be late", paper: "missing" },
  { step: "client", name: "With the client", paper: "marked" },
  { step: "file", name: "Ready to file", paper: "signed" },
  { step: "filed", name: "Extended", paper: "ready" },
];

/** Whose papers will come too late for April 15? The form that buys them time lies on the desk. */
export function ExtensionsScreen() {
  const { data, error } = useApi<ExtensionsView>("/api/staff/extensions");
  const [step, setStep] = useState<ExtensionStep>("none");
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  if (!data) return <Loading error={error} />;

  const { rows, deadline, lastDayForPapers } = data;
  const rowsOf = (wanted: ExtensionStep) => rows.filter((row) => row.step === wanted);
  const late = rowsOf("none").filter((row) => row.isLate);
  const others = rowsOf("none").length - late.length;
  const shown = step !== "none" ? rowsOf(step) : showsAll ? rowsOf("none") : late;
  // A form that just moved on stays on the desk, although it left its pile.
  const picked = rows.find((row) => row.id === chosenId);
  const chosen = picked ?? shown[0];

  return (
    <div className={desk.screen} data-picked={Boolean(picked)}>
      <PageHead
        title={late.length ? `${countInWords(late.length, "return")} may miss ${shortDay(deadline)}` : `Everyone can make ${shortDay(deadline)}`}
        note={`We need every paper by ${shortDay(lastDayForPapers)}. Last year shows when each one comes.`}
      />
      <Tiles label="Extensions">
        {PILES.map((pile) => (
          <Tile key={pile.step} label={pile.name} value={pile.step === "none" ? late.length : rowsOf(pile.step).length} paper={pile.paper} isOpen={pile.step === step} onClick={() => { setStep(pile.step); setChosenId(null); }} />
        ))}
      </Tiles>
      <div className={`${desk.work} ${styles.work}`}>
        <nav aria-label="Returns">
          <Panel title={step === "none" && showsAll ? "Waiting for papers" : PILES.find((pile) => pile.step === step)!.name} side={<small>{count(shown.length, "return")}</small>}>
            {step === "none" && shown.length > 0 && <Days view={data} />}
            <ul className={desk.list}>
              {shown.map((row) => (
                <li key={row.id}>
                  <button aria-current={row === chosen} data-act={(row.step === "none" && row.isLate) || undefined} onClick={() => setChosenId(row.id)}>
                    <i><CalendarClock /></i>
                    <span><b>{row.members}</b><small>{noteOf(row)}</small></span>
                    {row.step === "none" && row.expected && <Track on={row.expected.on} isLate={row.isLate} view={data} />}
                  </button>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="empty">Nothing waits here.</p>}
            {step === "none" && others > 0 && <button className={styles.more} onClick={() => setShowsAll(!showsAll)}>{showsAll ? "Only those who may be late" : `Show ${others} who should make it`}</button>}
          </Panel>
        </nav>
        {chosen && <ChosenForm key={chosen.id} row={chosen} view={data} onStay={() => setChosenId(chosen.id)} onBack={() => setChosenId(null)} />}
      </div>
    </div>
  );
}

function noteOf({ step, expected, form }: ExtensionRow) {
  if (step === "none") return expected!.name;
  if (step === "client") return `Asked on ${shortDay(form!.askedOn)}`;
  return step === "file" ? `Agreed on ${shortDay(form!.agreed!.on)}` : `Filed on ${shortDay(form!.filedOn!)}`;
}

/** The days under which every track of the list runs. */
function Days({ view: { today, deadline, lastDayForPapers } }: { view: ExtensionsView }) {
  return (
    <p className={styles.days} aria-hidden="true">
      <span>Today</span>
      <span style={{ left: `${shareOfWay(lastDayForPapers, today, deadline) * 100}%` }}>Last day {shortDay(lastDayForPapers)}</span>
    </p>
  );
}

/** From today to the deadline: where the last paper should come, and the day after which it is too late. */
function Track({ on, isLate, view: { today, deadline, lastDayForPapers } }: { on: string; isLate: boolean; view: ExtensionsView }) {
  const left = `${shareOfWay(on, today, deadline) * 100}%`;
  return (
    <span className={styles.track} data-late={isLate || undefined}>
      <s style={{ width: left }} />
      <s data-limit style={{ left: `${shareOfWay(lastDayForPapers, today, deadline) * 100}%` }} />
      <em style={{ left }} />
      <small>{on < today ? `Came by ${shortDay(on)} last year` : `About ${shortDay(on)}`}</small>
    </span>
  );
}

/** One sentence on what the form waits for. */
function standing({ step, expected, form, members }: ExtensionRow, extendedDeadline: string) {
  if (step === "client") return `${members} can agree in the portal.`;
  if (step === "file") return "The client agreed. It can go to the IRS.";
  if (step === "filed") return `The return is due on ${shortDay(extendedDeadline)}. The tax itself is still due in April.`;
  return form ? "" : `${expected!.name} should come about ${shortDay(expected!.on)}.`;
}

type ChosenProps = { row: ExtensionRow; view: ExtensionsView; onStay: () => void; onBack: () => void };

function ChosenForm({ row, view, onStay, onBack }: ChosenProps) {
  const { run, busy, error } = useAction();
  const [amounts, setAmounts] = useState({ tax: "", paid: "" });
  const { step } = row;
  const isReady = amounts.tax !== "" && amounts.paid !== "";
  const change = (body: object) => {
    onStay();
    void run(`/api/staff/extensions/${row.id}`, "PATCH", body);
  };

  return (
    <section className={`${desk.chosen} ${styles.chosen}`}>
      <button className={desk.back} onClick={onBack}><ArrowLeft /> All returns</button>
      <header>
        <div>
          <h2><Link href={`/households/${row.id}`}>{row.members}</Link></h2>
          <p>{standing(row, view.extendedDeadline)}</p>
        </div>
        <div className={styles.actions}>
          {step === "none" && <button className="btn btn-main" disabled={busy || !isReady} onClick={() => change({ action: "ask", tax: Number(amounts.tax), paid: Number(amounts.paid) })}><CalendarPlus /> Ask the client</button>}
          {(step === "client" || step === "file") && <button className="btn" disabled={busy} onClick={() => change({ action: "take-back" })}><Undo2 /> Take back</button>}
          {step === "file" && <button className="btn btn-main" disabled={busy} onClick={() => change({ action: "file" })}><Send /> File with the IRS</button>}
        </div>
      </header>
      {error && <p className="problem" role="alert">{error}</p>}
      <ExtensionSheet members={row.members} form={row.form} view={view} amounts={amounts} onAmounts={step === "none" ? setAmounts : undefined} />
    </section>
  );
}
