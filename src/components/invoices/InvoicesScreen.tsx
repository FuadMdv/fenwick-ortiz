"use client";

import { ArrowLeft, Check, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { count } from "@/components/office/words";
import { Empty, Loading, PageHead } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { dollars } from "@/lib/filing";
import type { InvoicesView } from "@/lib/filing-office";
import { InvoiceLines } from "./InvoiceLines";
import styles from "./invoices.module.css";

type Row = InvoicesView["open"][number];

/** What did clients not pay yet? The late invoices stand first, and the chosen one lies on the desk. */
export function InvoicesScreen() {
  const { data, error } = useApi<InvoicesView>("/api/staff/invoices");
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { open, paid, totals } = data;
  const groups = [
    { id: "late", name: "Late", amount: totals.late, rows: open.filter((row) => row.daysLate) },
    { id: "notDue", name: "Not due yet", amount: totals.notDue, rows: open.filter((row) => !row.daysLate) },
    { id: "paid", name: "Paid", amount: totals.paid, rows: paid },
  ].filter((group) => group.rows.length);
  const picked = [...open, ...paid].find((row) => row.id === chosenId);
  const chosen = picked ?? groups[0]?.rows[0];

  return (
    <div className={styles.invoices} data-picked={Boolean(picked)}>
      <PageHead title={open.length ? `${dollars(totals.late + totals.notDue)} is not paid yet` : "Every invoice is paid"} note="An invoice goes out with the return, and clients have two weeks." />
      {!chosen ? <Empty title="No invoices yet">The first one goes out with the first return.</Empty> : (
        <div className={styles.work}>
          <nav aria-label="Invoices">
            {groups.map(({ id, name, amount, rows }) => {
              const heading = <h2>{name}<b>{dollars(amount)}</b></h2>;
              const list = (
                <ul>
                  {rows.map((row) => (
                    <li key={row.id}>
                      <button aria-current={row === chosen} onClick={() => setChosenId(row.id)}>
                        <b>{row.members}</b><b>{dollars(row.total)}</b>
                        <span>{dayOf(row)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              );
              // Nobody has to do anything about a paid invoice, so those stay folded.
              return id === "paid"
                ? <details key={id} open={rows.includes(chosen)}><summary>{heading}</summary>{list}</details>
                : <section key={id} data-part={id}>{heading}{list}</section>;
            })}
          </nav>
          <ChosenInvoice key={chosen.id} row={chosen} onStay={() => setChosenId(chosen.id)} onBack={() => setChosenId(null)} />
        </div>
      )}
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
    <section className={styles.chosen}>
      <button className={styles.back} onClick={onBack}><ArrowLeft /> All invoices</button>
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
