"use client";

import { ArrowLeft, Check, ReceiptText, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { count } from "@/components/office/words";
import desk from "@/components/desk.module.css";
import { Tile, Tiles, type PaperKind } from "@/components/Tiles";
import { Loading, PageHead, Panel } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { dollars } from "@/lib/filing";
import type { InvoicesView } from "@/lib/filing-office";
import { InvoiceLines } from "./InvoiceLines";
import styles from "./invoices.module.css";

type Row = InvoicesView["open"][number];
type Pile = "open" | "late" | "notDue" | "paid";

/** What did clients not pay yet? A figure on top opens its invoices, the late ones first, and the chosen one lies on the desk. */
export function InvoicesScreen() {
  const { data, error } = useApi<InvoicesView>("/api/staff/invoices");
  const [pile, setPile] = useState<Pile>("open");
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { open, paid, totals } = data;
  const piles: Record<Pile, { name: string; amount: number; rows: Row[]; paper: PaperKind }> = {
    open: { name: "Not paid", amount: totals.late + totals.notDue, rows: open.toSorted((a, b) => (b.daysLate ?? 0) - (a.daysLate ?? 0)), paper: "marked" },
    late: { name: "Late", amount: totals.late, rows: open.filter((row) => row.daysLate), paper: "missing" },
    notDue: { name: "Not due yet", amount: totals.notDue, rows: open.filter((row) => !row.daysLate), paper: "plain" },
    paid: { name: "Paid", amount: totals.paid, rows: paid, paper: "ready" },
  };
  const { name, rows } = piles[pile];
  // An invoice that was just marked as paid stays on the desk, although it left its pile.
  const picked = [...open, ...paid].find((row) => row.id === chosenId);
  const chosen = picked ?? rows[0];

  return (
    <div className={desk.screen} data-picked={Boolean(picked)}>
      <PageHead title={open.length ? `${dollars(totals.late + totals.notDue)} is not paid yet` : "Every invoice is paid"} note="An invoice goes out with the return, and clients have two weeks." />
      <Tiles label="Invoices">
        {(Object.keys(piles) as Pile[]).map((id) => (
          <Tile key={id} label={piles[id].name} value={dollars(piles[id].amount)} paper={piles[id].paper} isOpen={id === pile} onClick={() => { setPile(id); setChosenId(null); }} />
        ))}
      </Tiles>
      <div className={desk.work}>
        <nav aria-label="Invoices">
          <Panel title={name} side={<small>{count(rows.length, "invoice")}</small>}>
            <ul className={desk.list}>
              {rows.map((row) => (
                <li key={row.id}>
                  <button aria-current={row === chosen} data-act={(row.daysLate && !row.paidOn) || undefined} onClick={() => setChosenId(row.id)}>
                    <i><ReceiptText /></i>
                    <span><b>{row.members}</b><small>{dayOf(row)}</small></span>
                    <b>{dollars(row.total)}</b>
                  </button>
                </li>
              ))}
            </ul>
            {rows.length === 0 && <p className="empty">No invoices here.</p>}
          </Panel>
        </nav>
        {chosen && <ChosenInvoice key={chosen.id} row={chosen} onStay={() => setChosenId(chosen.id)} onBack={() => setChosenId(null)} />}
      </div>
    </div>
  );
}

const dayOf = ({ paidOn, daysLate, dueOn }: Row) => (paidOn ? `Paid ${shortDay(paidOn)}` : daysLate ? `${count(daysLate, "day")} late` : `Due ${shortDay(dueOn)}`);

/** The invoice as the client got it, with the one thing the office does with it. */
function ChosenInvoice({ row, onStay, onBack }: { row: Row; onStay: () => void; onBack: () => void }) {
  const { run, busy, error } = useAction();
  const setPaid = (paid: boolean) => {
    onStay();
    void run(`/api/staff/invoices/${row.id}`, "PATCH", { paid });
  };
  return (
    <section className={desk.chosen}>
      <button className={desk.back} onClick={onBack}><ArrowLeft /> All invoices</button>
      <div className={styles.desk}>
        <article className={styles.sheet} aria-label={`Invoice ${row.number}`}>
          <header>
            <div><h3>Invoice</h3><p>Fenwick & Ortiz</p></div>
            <b>{row.number}</b>
          </header>
          <dl className={styles.facts}>
            <div><dt>For</dt><dd><Link href={`/households/${row.id}`}>{row.members}</Link></dd></div>
            <div><dt>{row.paidOn ? "Paid" : "Due"}</dt><dd>{shortDay(row.paidOn ?? row.dueOn)}{row.daysLate > 0 && !row.paidOn && <span className={styles.late}>{count(row.daysLate, "day")} late</span>}</dd></div>
          </dl>
          <InvoiceLines lines={row.lines} total={row.total} />
          <footer>
            {row.paidOn
              ? <button className="btn" disabled={busy} onClick={() => setPaid(false)}><Undo2 /> Not paid after all</button>
              : <button className="btn btn-main" disabled={busy} onClick={() => setPaid(true)}><Check /> Mark as paid</button>}
            {error && <p className="problem" role="alert">{error}</p>}
          </footer>
        </article>
      </div>
    </section>
  );
}
