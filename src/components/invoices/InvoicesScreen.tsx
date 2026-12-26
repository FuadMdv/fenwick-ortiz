"use client";

import { Check, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Drawer } from "@/components/Drawer";
import { count } from "@/components/office/words";
import { Loading, PageHead } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { dollars } from "@/lib/filing";
import type { InvoicesView } from "@/lib/filing-office";
import { InvoiceLines } from "./InvoiceLines";
import styles from "./invoices.module.css";

type Row = InvoicesView["open"][number];

/** What did clients not pay yet? One bar for all invoices, and the unpaid ones below it. */
export function InvoicesScreen() {
  const { data, error } = useApi<InvoicesView>("/api/staff/invoices");
  const [openId, setOpenId] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const { open, paid, totals } = data;
  const parts = [
    { id: "paid", name: "Paid", amount: totals.paid },
    { id: "late", name: "Late", amount: totals.late },
    { id: "notDue", name: "Not due yet", amount: totals.notDue },
  ].filter((part) => part.amount > 0);
  const chosen = [...open, ...paid].find((row) => row.id === openId);

  return (
    <div className={styles.invoices}>
      <PageHead title={open.length ? `${dollars(totals.late + totals.notDue)} is not paid yet` : "Every invoice is paid"} note="An invoice goes out with the return, and clients have two weeks." />
      <ul className={styles.bar}>
        {parts.map(({ id, name, amount }) => <li key={id} data-part={id} style={{ flexGrow: amount }}><b>{dollars(amount)}</b><span>{name}</span><i /></li>)}
      </ul>
      <Invoices title="Unpaid" rows={open} onOpen={setOpenId} />
      <Invoices title="Paid" rows={paid} onOpen={setOpenId} />
      {chosen && <InvoiceDrawer row={chosen} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Invoices({ title, rows, onOpen }: { title: string; rows: Row[]; onOpen: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <li key={row.id}>
            <button onClick={() => onOpen(row.id)}>
              <b>{row.members}</b>
              <span>Invoice {row.number}</span>
              <span className={row.daysLate ? styles.late : undefined}>{dayOf(row)}</span>
              <b>{dollars(row.total)}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const dayOf = ({ paidOn, daysLate, dueOn }: Row) => (paidOn ? `Paid ${shortDay(paidOn)}` : daysLate ? `${count(daysLate, "day")} late` : `Due ${shortDay(dueOn)}`);

function InvoiceDrawer({ row, onClose }: { row: Row; onClose: () => void }) {
  const { run, busy, error } = useAction();
  const setPaid = (paid: boolean) => run(`/api/staff/invoices/${row.id}`, "PATCH", { paid });
  return (
    <Drawer title={`Invoice ${row.number}`} onClose={onClose}>
      <div className={styles.drawer}>
        <p><Link href={`/households/${row.id}`}>{row.members}</Link><span className={row.daysLate ? styles.late : undefined}>{dayOf(row)}</span></p>
        <InvoiceLines lines={row.lines} total={row.total} />
        {row.paidOn
          ? <button className="btn" disabled={busy} onClick={() => setPaid(false)}><Undo2 /> Not paid after all</button>
          : <button className="btn btn-main" disabled={busy} onClick={() => setPaid(true)}><Check /> Mark as paid</button>}
        {error && <p className="problem" role="alert">{error}</p>}
      </div>
    </Drawer>
  );
}
