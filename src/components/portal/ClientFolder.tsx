"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import type { PortalView } from "@/lib/portal";
import styles from "./client-folder.module.css";

type Line = PortalView["lines"][number];
type FolderProps = { portal: PortalView; onDropFile?: (file: File) => void; children?: ReactNode };

/** What we have stands at the back, what is still to come stands in front of it. */
const ORDER: Line["state"][] = ["received", "review", "not-this-year", "missing"];
const byState = (a: Line, b: Line) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (a.uploadedOn ?? "").localeCompare(b.uploadedOn ?? "");

/** The client's own folder at our office. A file can be dropped into it, and every paper it still needs says why. */
export function ClientFolder({ portal: { lines, stage }, onDropFile, children }: FolderProps) {
  const { run, busy, error } = useAction();
  const [isOver, setIsOver] = useState(false);
  const needed = lines.filter((line) => line.state !== "not-this-year");
  const arrived = needed.filter((line) => line.state === "received").length;
  const isOpen = stage === "collecting";
  const mark = (line: Line, notThisYear: boolean) => run(`/api/portal/items/${line.id}`, "PATCH", { notThisYear });

  function drop(event: DragEvent) {
    event.preventDefault();
    setIsOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onDropFile?.(file);
  }
  const dropTarget = onDropFile && {
    onDragOver: (event: DragEvent) => { event.preventDefault(); setIsOver(true); },
    onDragLeave: () => setIsOver(false),
    onDrop: drop,
  };

  return (
    <section className={styles.folder} aria-label="Your folder" data-over={isOver || undefined} {...dropTarget}>
      <p className={styles.tab}>{needed.length === 0 ? "Your folder" : `${arrived} of ${needed.length} are in`}</p>
      <ul>
        {lines.toSorted(byState).map((line, i) => {
          const [form, sender] = line.name.split(" from ");
          return (
            // The state is part of the key, so a paper that has just arrived is put in anew.
            <li key={`${line.id}-${line.state}`} data-state={line.state} style={{ animationDelay: `${i * 45}ms` }}>
              <div>
                <p><b>{form}</b> <span>{sender}</span></p>
                {line.state === "missing" ? <p>{line.reason}</p> : <small>{noteOf(line)}</small>}
                {isOpen && line.state === "missing" && <button disabled={busy} onClick={() => mark(line, true)}>I will not have this</button>}
                {isOpen && line.state === "not-this-year" && <button disabled={busy} onClick={() => mark(line, false)}>I do have it</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {(children || error) && <div className={styles.front}>{error && <p role="alert">{error}</p>}{children}</div>}
    </section>
  );
}

function noteOf({ state, uploadedOn }: Line) {
  if (state === "review") return "We are checking it";
  return state === "received" && uploadedOn ? shortDay(uploadedOn) : "Not this year";
}
