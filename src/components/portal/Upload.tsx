"use client";

import { Camera, Upload as UploadIcon } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { useAction } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import styles from "./upload.module.css";

type Result = { ticked: boolean; text: string };
const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.heic,.txt";

/** Sends one paper at a time, a real file or a sample, and keeps the answer to it. */
export function useUpload() {
  const { run, busy, error } = useAction();
  const [result, setResult] = useState<Result | null>(null);
  async function send(field: "file" | "sample", value: File | string) {
    const form = new FormData();
    form.set(field, value);
    setResult(await run<Result>("/api/portal/documents", "POST", form));
  }
  return { send, busy, error, result };
}

type UploadProps = Pick<PortalView, "samples" | "usesSavedAnswers" | "acceptsFiles"> & { upload: ReturnType<typeof useUpload> };

/** The front of the folder, where the next paper goes in. */
export function Upload({ samples, usesSavedAnswers, acceptsFiles, upload: { send, busy, error, result } }: UploadProps) {
  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void send("file", file);
    // Lets the same file be chosen again after a refusal.
    event.target.value = "";
  }

  return (
    <div className={styles.upload} data-busy={busy || undefined}>
      {acceptsFiles && <>
        <label className={`btn ${styles.camera}`}><Camera /> Take a photo<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={choose} /></label>
        <label className={`btn ${styles.file}`}><UploadIcon /> <b>Choose<span> or drop</span> a file</b><input type="file" accept={ACCEPTED} disabled={busy} onChange={choose} /></label>
      </>}

      <div role="status">
        {busy && <p>Reading your document</p>}
        {!busy && result && <p>{result.text}</p>}
        {!busy && error && <p>{error}</p>}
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
