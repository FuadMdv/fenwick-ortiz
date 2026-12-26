import { dollars } from "@/lib/filing";
import type { Invoice } from "@/lib/types";
import styles from "./invoices.module.css";

/** The lines of one invoice. The office and the client see the same ones. */
export function InvoiceLines({ lines, total }: { lines: Invoice["lines"]; total: number }) {
  return (
    <dl className={styles.lines}>
      {lines.map(({ name, amount }) => <div key={name}><dt>{name}</dt><dd>{dollars(amount)}</dd></div>)}
      <div><dt>Total</dt><dd>{dollars(total)}</dd></div>
    </dl>
  );
}
