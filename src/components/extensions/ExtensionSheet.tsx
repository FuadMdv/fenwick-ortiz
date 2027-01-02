import sheet from "@/components/filing/sheet.module.css";
import { shortDay, taxYear } from "@/lib/clock";
import { balanceOf } from "@/lib/extension";
import type { ExtensionRow, ExtensionsView } from "@/lib/extension-office";
import { dollars } from "@/lib/filing";
import styles from "./extensions.module.css";

type Amounts = { tax: string; paid: string };
type SheetProps = {
  members: string;
  form: ExtensionRow["form"];
  view: Pick<ExtensionsView, "deadline" | "extendedDeadline">;
  amounts: Amounts;
  /** Only while the form is being filled in. */
  onAmounts?: (amounts: Amounts) => void;
};

/** Form 4868 with its own line numbers. The preparer fills in two amounts, the rest follows. */
export function ExtensionSheet({ members, form, view, amounts, onAmounts }: SheetProps) {
  const { tax, paid } = form ?? { tax: Number(amounts.tax), paid: Number(amounts.paid) };
  const isFilled = form !== null || (amounts.tax !== "" && amounts.paid !== "");
  const amount = (key: keyof Amounts, label: string, value: number) => onAmounts
    ? <span className={styles.amount}>$<input aria-label={label} inputMode="numeric" placeholder="0" value={amounts[key]} onChange={(e) => onAmounts({ ...amounts, [key]: e.target.value.replace(/\D/g, "").slice(0, 7) })} /></span>
    : dollars(value);
  const lines = [
    { number: 4, name: "Tax we expect for the year", value: amount("tax", "Tax we expect for the year", tax) },
    { number: 5, name: "Paid so far", value: amount("paid", "Paid so far", paid) },
    { number: 6, name: `Still owed on ${shortDay(view.deadline)}`, value: isFilled ? dollars(balanceOf({ tax, paid })) : "" },
    { number: 7, name: "Paid with this form", value: form?.agreed ? dollars(form.agreed.pays) : "" },
  ];
  return (
    <div className={`${sheet.desk} ${styles.sheetPlace}`}>
      <article className={`${sheet.sheet} ${styles.form}`} aria-label={`Extension for ${members}`}>
        <header>
          <h3>Extension of time to file</h3>
          <b>4868</b>
          <p>{members}</p>
        </header>
        <dl className={styles.lines}>
          {lines.map(({ number, name, value }) => <div key={number}><dt><small>{number}</small>{name}</dt><dd>{value}</dd></div>)}
        </dl>
        <p className={styles.move} data-done={Boolean(form?.filedOn) || undefined}>
          <span>{taxYear()} return due<b>{shortDay(view.deadline)}</b></span>
          <span data-arrow aria-hidden="true" />
          <span>With this form<b>{shortDay(view.extendedDeadline)}</b></span>
        </p>
        <ol>
          <li data-next={!form || undefined}><i>{form?.askedBy}</i><small>{form ? `Prepared by ${form.askedBy}, ${shortDay(form.askedOn)}` : "Prepared by"}</small></li>
          <li data-next={(form && !form.agreed) || undefined}><i>{form?.agreed && members}</i><small>{form?.agreed ? `Agreed in the portal, ${shortDay(form.agreed.on)}` : "Agreed in the portal"}</small></li>
        </ol>
      </article>
    </div>
  );
}
