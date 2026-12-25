"use client";

import Link from "next/link";
import { useState } from "react";
import { RETURN_REASONS, STATE_NAME } from "@/components/office/words";
import { useAction } from "@/components/useApi";
import { FORM_MEANING, formName, CHECKLIST_KINDS, type FormKind } from "@/lib/forms";
import { RETURN_NOTE } from "@/lib/return-notes";
import type { ReturnReason, ReviewReason } from "@/lib/types";
import type { Paper } from "./reading";
import styles from "./review.module.css";

const USUAL_RETURN: Partial<Record<ReviewReason, ReturnReason>> = { "wrong-year": "wrong-year", unreadable: "unreadable", "unknown-type": "not-needed" };

/** Where this kind of problem usually ends up. A person can always choose another place. */
function likelyPlace(paper: Paper) {
  if (USUAL_RETURN[paper.reviewReason!]) return "return";
  if (paper.itemId) return paper.itemId;
  if (paper.reviewReason === "duplicate") return "extra";
  if (paper.reviewReason === "unsure") return "return";
  return paper.kind === "other" ? null : "new";
}

/** The client's checklist with the places a paper can go to. One choice, one button. */
export function DecisionForm({ paper }: { paper: Paper }) {
  const { run, busy, error } = useAction();
  const [place, setPlace] = useState(likelyPlace(paper));
  const [kind, setKind] = useState<FormKind>(paper.kind === "other" ? "W-2" : paper.kind);
  const [payer, setPayer] = useState(paper.payer ?? "");
  const [reason, setReason] = useState<ReturnReason>(USUAL_RETURN[paper.reviewReason!] ?? "unreadable");
  // The AI has filled these in already, so they stay closed until someone wants to change them.
  const [isEditing, setIsEditing] = useState(paper.kind === "other");
  const taken = paper.lines.filter((l) => l.state === "received");
  // A new line with the name of an old one would look like a mistake.
  const isNameTaken = paper.kind === "other" || paper.lines.some((l) => l.name === paper.newLine);
  const line = paper.lines.find((l) => l.id === place);

  function decide() {
    // A line of the checklist already knows its type; only a new line takes one from the form.
    const type = line?.kind ?? (place === "new" ? kind : paper.kind);
    const body = place === "return" ? { action: "return", reason } : { action: "file", kind: type, payer: (place === "new" ? payer : paper.payer) || null, line: place };
    void run(`/api/staff/review/${paper.id}`, "POST", body);
  }

  const option = (value: string, name: string, note?: string) => (
    <label key={value}>
      <input type="radio" name="place" value={value} checked={place === value} onChange={() => setPlace(value)} />
      <span>{name}</span>
      {note && <small>{note}</small>}
    </label>
  );
  const button = line ? "File this paper" : { new: "Add it to the checklist", extra: "Keep the extra copy", return: "Send it back" }[place ?? ""] ?? "Choose a place";

  return (
    <form className={styles.decision} onSubmit={(e) => { e.preventDefault(); decide(); }}>
      <h2><Link href={`/households/${paper.household.id}`}>{paper.household.name}</Link> checklist</h2>
      {taken.length > 0 && (
        <details>
          <summary>{taken.length} of {paper.lines.length} are in</summary>
          <ul>{taken.map((l) => <li key={l.id}>{l.name}</li>)}</ul>
        </details>
      )}
      <fieldset>
        <legend>Where does this paper go?</legend>
        {paper.lines.filter((l) => l.state !== "received").map((l) => option(l.id, l.name, STATE_NAME[l.state]))}
        {option("new", isNameTaken ? "A new line" : paper.newLine, isNameTaken ? undefined : "New line")}
        {place === "new" && !isEditing && <button type="button" className={styles.change} onClick={() => setIsEditing(true)}>Change type or name</button>}
        {place === "new" && isEditing && (
          <div className={styles.more}>
            <label><small>Type</small>
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as FormKind)}>
                {CHECKLIST_KINDS.map((k) => <option key={k} value={k}>{formName(k)}, {FORM_MEANING[k].toLowerCase()}</option>)}
              </select>
            </label>
            <label><small>From</small>
              <input className="input" value={payer} maxLength={80} placeholder="Employer or bank" onChange={(e) => setPayer(e.target.value)} />
            </label>
          </div>
        )}
        {option("extra", "Keep it, tick nothing off")}
        {option("return", "Send it back to the client")}
        {place === "return" && (
          <div className={styles.more}>
            <select className="input" aria-label="Why it goes back" value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)}>
              {RETURN_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <p>They will read: “{RETURN_NOTE[reason]}”</p>
          </div>
        )}
      </fieldset>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="btn btn-main" disabled={busy || !place}>{button}</button>
    </form>
  );
}
