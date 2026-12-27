import type { ReactNode } from "react";
import { REVIEW_REASON } from "@/components/office/words";
import { shortDay } from "@/lib/clock";
import { formName } from "@/lib/forms";
import type { HouseholdView } from "@/lib/office";
import styles from "./folder.module.css";

export type Line = HouseholdView["lines"][number];

const ORDER = ["received", "review", "missing", "not-this-year"];
const arrivedOn = (line: Line) => line.document?.uploadedOn ?? "";
/** In the order the papers came, then what we still wait for. */
export const inOrder = (lines: Line[]) => lines.toSorted((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || arrivedOn(a).localeCompare(arrivedOn(b)));

/** The form and who it comes from. A receipt has only its own name. */
export function namesOf({ kind, name }: Pick<Line, "kind" | "name">) {
  return kind === "receipt" ? { title: name, from: null } : { title: formName(kind), from: name.split(" from ")[1] ?? null };
}

type OpenFolderProps = { household: HouseholdView; chosenId: string | null; onChoose: (id: string) => void; children: ReactNode };

/** The household's folder with every paper we asked for in it. The chosen one is pulled out, a missing one is only an outline. */
export function OpenFolder({ household: { lines, arrived, expected }, chosenId, onChoose, children }: OpenFolderProps) {
  return (
    <section className={styles.folder} aria-label="Papers">
      <p className={styles.tab}>{arrived} of {expected} {expected === 1 ? "paper" : "papers"}</p>
      <ul>
        {inOrder(lines).map((line, i) => {
          const { title, from } = namesOf(line);
          return (
            <li key={line.id} data-state={line.state} style={{ animationDelay: `${i * 45}ms` }}>
              <button aria-pressed={line.id === chosenId} onClick={() => onChoose(line.id)}>
                <b>{title}</b><span>{from}</span><small>{noteOf(line)}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.front}>{children}</div>
    </section>
  );
}

function noteOf({ state, document }: Line) {
  if (state === "review") return REVIEW_REASON[document!.reviewReason!].short;
  if (state === "received") return shortDay(document!.uploadedOn);
  return state === "missing" ? "Missing" : "Not this year";
}
