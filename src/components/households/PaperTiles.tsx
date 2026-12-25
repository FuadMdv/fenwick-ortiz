import Link from "next/link";
import type { CSSProperties } from "react";
import { REVIEW_REASON } from "@/components/office/words";
import { shortDay } from "@/lib/clock";
import { formName } from "@/lib/forms";
import type { DocumentView, HouseholdView } from "@/lib/office";
import styles from "./household.module.css";

type Line = HouseholdView["lines"][number];

const ORDER = ["received", "review", "missing", "not-this-year"];
const arrivedOn = (line: Line) => line.document?.uploadedOn ?? "";
/** In the order the papers came, then what we still wait for. */
const inOrder = (lines: Line[]) => lines.toSorted((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || arrivedOn(a).localeCompare(arrivedOn(b)));

/** Every paper we asked for. What came in is gray and quiet, what is missing has an orange outline. */
export function PaperTiles({ household, onOpen }: { household: HouseholdView; onOpen: (document: DocumentView) => void }) {
  const { lines, answers } = household;
  if (lines.length === 0) {
    return (
      <p className={styles.none}>{answers > 0 ? "The checklist fills itself from the client’s answers." : "Nothing to ask for. Talk to the client about what they earned in 2026."}</p>
    );
  }
  return (
    <ul className={styles.papers} style={{ "--across": Math.max(3, lines.length > 4 ? Math.ceil(lines.length / 2) : lines.length) } as CSSProperties}>
      {inOrder(lines).map((line) => <li key={line.id} data-state={line.state}><Tile line={line} onOpen={onOpen} /></li>)}
    </ul>
  );
}

function Tile({ line: { kind, name, reason, state, document }, onOpen }: { line: Line; onOpen: (document: DocumentView) => void }) {
  const title = kind === "receipt" ? name : formName(kind);
  const from = kind === "receipt" ? null : name.split(" from ")[1];
  if (!document) return <div><b>{title}</b><span>{state === "missing" ? reason : from}</span><small>{state === "missing" ? "Missing" : "Not this year"}</small></div>;
  if (state === "review") return <Link href="/review"><b>{title}</b><span>{from}</span><small>{REVIEW_REASON[document.reviewReason!].short}</small></Link>;
  return <button onClick={() => onOpen(document)}><b>{title}</b><span>{from}</span><small>{shortDay(document.uploadedOn)}</small></button>;
}
