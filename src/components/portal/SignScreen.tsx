"use client";

import { FileText, PenLine } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ReturnSheet } from "@/components/filing/ReturnSheet";
import { InvoiceLines } from "@/components/invoices/InvoiceLines";
import { Loading } from "@/components/ui";
import { useAction, useApi } from "@/components/useApi";
import { shortDay, taxYear } from "@/lib/clock";
import type { PortalView, SigningView } from "@/lib/portal";
import styles from "./sign.module.css";

/** One headline and one sentence on where the return is. */
function standing({ signers, filedOn, acceptedOn }: SigningView) {
  const open = signers.filter((signer) => !signer.signedOn).length;
  if (open > 0) return { headline: open < signers.length ? "One signature to go" : "Your return is ready to sign", next: "We send it to the IRS as soon as everyone has signed." };
  if (acceptedOn) return { headline: "The IRS accepted your return", next: `The answer came on ${shortDay(acceptedOn)}. You are done for this year.` };
  return filedOn
    ? { headline: "Your return is with the IRS", next: "They usually answer within two days. We will tell you." }
    : { headline: "Everyone has signed", next: "Thank you. We send your return to the IRS now." };
}

/** The last thing a client does: sign the return, and see what our work costs. */
export function SignScreen() {
  const { data, error } = useApi<PortalView>("/api/portal");
  const [typing, setTyping] = useState({ signer: "", text: "" });
  if (!data) return <Loading error={error} />;
  if (!data.signing) return (
    <div className={styles.sign}>
      <section>
        <h1>Nothing to sign yet</h1>
        <p className={styles.next}>We will ask you as soon as {data.preparer} has finished your return and a partner has checked it.</p>
        <Link className="btn btn-main" href="/portal"><FileText /> See your documents</Link>
      </section>
      <div className="desk"><div className={styles.blank}><b>Tax return {taxYear()}</b><p>It will lie here when it is ready.</p></div></div>
    </div>
  );

  const { signing, preparer } = data;
  const { signers, invoice, checkedBy } = signing;
  const { headline, next } = standing(signing);
  return (
    <div className={styles.sign}>
      <section>
        <h1>{headline}</h1>
        <p className={styles.next}>{next}</p>
        <p>{preparer} prepared the return and {checkedBy} checked it.</p>
        {signers.filter((signer) => !signer.signedOn).map(({ name }) => (
          <SignForm key={name} name={name} text={typing.signer === name ? typing.text : ""} onType={(text) => setTyping({ signer: name, text })} />
        ))}
        <h2>Invoice {invoice.number}</h2>
        <InvoiceLines lines={invoice.lines} total={invoice.total} />
        <p>{invoice.paidOn ? `Paid ${shortDay(invoice.paidOn)}. Thank you.` : `Due ${shortDay(invoice.dueOn)}, by bank transfer or a check to our office.`}</p>
      </section>
      <ReturnSheet sheet={signing.sheet} typing={typing} />
    </div>
  );
}

/** The name appears on the sheet while it is typed. */
function SignForm({ name, text, onType }: { name: string; text: string; onType: (text: string) => void }) {
  const { run, busy, error } = useAction();
  return (
    <form action={() => void run("/api/portal/signatures", "POST", { signer: name, typedName: text })}>
      <label>
        <b>{name}</b>
        <span>Type your full name to sign. It says that you have read the return and that it is true.</span>
        <input className="input" value={text} onChange={(e) => onType(e.target.value)} autoComplete="off" />
      </label>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="btn btn-main" disabled={busy || !text.trim()}><PenLine /> Sign</button>
    </form>
  );
}
