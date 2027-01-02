"use client";

import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { dollars } from "@/lib/filing";
import type { PortalView } from "@/lib/portal";
import styles from "@/components/extensions/extensions.module.css";

/** More time to file is not more time to pay, and the client has to know it before they agree. */
export function ExtensionCard({ extension }: { extension: NonNullable<PortalView["extension"]> }) {
  const { run, busy, error } = useAction();
  const { balance, agreed, filedOn, deadline, extendedDeadline } = extension;
  const [pays, setPays] = useState(String(balance));
  if (agreed) return (
    <section className={styles.ask}>
      <h2>{filedOn ? `Your return is due on ${shortDay(extendedDeadline)}` : "You agreed to more time"}</h2>
      <p>{filedOn ? `We asked the IRS for more time on ${shortDay(filedOn)}.` : "We send the form to the IRS now."}{agreed.pays > 0 && ` Your payment of ${dollars(agreed.pays)} is due on ${shortDay(deadline)}.`}</p>
    </section>
  );
  return (
    <section className={styles.ask}>
      <h2>May we ask the IRS for more time?</h2>
      <p>A paper of yours will come late. With Form 4868 your return is due on {shortDay(extendedDeadline)}, not {shortDay(deadline)}.</p>
      {balance > 0 && (
        <>
          <p>The tax is still due on {shortDay(deadline)}. We expect that you owe {dollars(balance)}. The IRS charges interest on what you pay later.</p>
          <label>I pay by {shortDay(deadline)}<span className={styles.amount}>$<input inputMode="numeric" value={pays} onChange={(e) => setPays(e.target.value.replace(/\D/g, "").slice(0, 7))} /></span></label>
        </>
      )}
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="btn btn-main" disabled={busy || pays === ""} onClick={() => run("/api/portal/extension", "POST", { pays: Number(pays) })}><CalendarPlus /> Yes, ask for more time</button>
    </section>
  );
}
