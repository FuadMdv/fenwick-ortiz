import { shortDay, taxYear } from "@/lib/clock";
import type { ReturnSheetView } from "@/lib/return-sheet";
import styles from "./sheet.module.css";

/** The return on the desk. The lines at the bottom show how far it got: the first empty one is orange. `typing` is a name somebody is signing with right now. */
export function ReturnSheet({ sheet, typing }: { sheet: ReturnSheetView; typing?: { signer: string; text: string } }) {
  const { members, papers, signatures } = sheet;
  const next = signatures.find((line) => !line.on);
  const newest = signatures.findLast((line) => line.on);
  return (
    <div className={styles.desk}>
      <article className={styles.sheet} aria-label={`Tax return of ${members}`}>
        <header>
          <h3>Tax return</h3>
          <b>{taxYear()}</b>
          <p>{members}</p>
        </header>
        <ul>
          {papers.map(({ id, name, meaning, arrivedOn }) => <li key={id}><b>{name}</b><span>{meaning}</span><span>{arrivedOn && shortDay(arrivedOn)}</span></li>)}
        </ul>
        <ol>
          {signatures.map((line) => {
            const { role, name, on } = line;
            const isTyping = !on && typing?.signer === name;
            return (
              <li key={role + name} data-next={line === next || undefined}>
                <i key={on} data-newest={line === newest || undefined}>{on ? name : isTyping ? typing.text : ""}</i>
                <small>{role}{role === "Taxpayer" || on ? ` ${name}` : ""}{on && `, ${shortDay(on)}`}</small>
              </li>
            );
          })}
        </ol>
      </article>
    </div>
  );
}
