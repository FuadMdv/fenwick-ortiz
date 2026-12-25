"use client";

import { Camera, Upload as UploadIcon } from "lucide-react";
import { useState, type ChangeEvent, type DragEvent } from "react";
import { useAction } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import styles from "./documents.module.css";

type UploadProps = Pick<PortalView, "samples" | "usesSavedAnswers" | "acceptsFiles"> & { isNeeded: boolean };
type Result = { ticked: boolean; text: string };
const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.heic,.txt";

export function Upload({ samples, usesSavedAnswers, acceptsFiles, isNeeded }: UploadProps) {
  const { run, busy, error } = useAction();
  const [result, setResult] = useState<Result | null>(null);
  const [isOver, setIsOver] = useState(false);

  async function send(field: "file" | "sample", value: File | string) {
    const form = new FormData();
    form.set(field, value);
    setResult(await run<Result>("/api/portal/documents", "POST", form));
  }
  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void send("file", file);
    // Lets the same file be chosen again after a refusal.
    event.target.value = "";
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    setIsOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy && acceptsFiles) void send("file", file);
  }

  return (
    <div className={styles.upload} data-over={isOver || undefined} data-busy={busy || undefined} data-needed={isNeeded || undefined} onDragOver={(e) => { e.preventDefault(); setIsOver(true); }} onDragLeave={() => setIsOver(false)} onDrop={drop}>
      {acceptsFiles && <>
        <label className={`btn ${styles.camera}`}><Camera /> Take a photo<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={choose} /></label>
        <label className={`btn ${styles.file}`}><UploadIcon /> <b>Choose<span> or drop</span> a file</b><input type="file" accept={ACCEPTED} disabled={busy} onChange={choose} /></label>
      </>}

      <div role="status">
        {busy && <p>Reading your document</p>}
        {!busy && result && <p>{result.text}</p>}
        {!busy && error && <p className="problem">{error}</p>}
      </div>

      {samples.length > 0 && (
        <details className={styles.samples} open={!acceptsFiles}>
          <summary>{acceptsFiles ? "No paper at hand?" : "Sample papers"}</summary>
          <p>Send a sample.{usesSavedAnswers && " It shows a saved AI answer."}</p>
          {samples.map(({ id, fileName }) => <button key={id} disabled={busy} onClick={() => send("sample", id)}>{fileName}</button>)}
        </details>
      )}
    </div>
  );
}
