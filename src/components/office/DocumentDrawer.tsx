"use client";

import { ExternalLink, RotateCcw } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useAction } from "@/components/useApi";
import { shortDay } from "@/lib/clock";
import { formName } from "@/lib/forms";
import type { DocumentView } from "@/lib/office";
import { CONFIDENCE_NAME } from "./words";

export function DocumentDrawer({ document, reason, canReopen, onClose }: { document: DocumentView; reason?: string; canReopen: boolean; onClose: () => void }) {
  const { run, busy, error } = useAction();

  async function reopen() {
    if (await run(`/api/staff/review/${document.id}`, "POST", { action: "reopen" })) onClose();
  }

  return (
    <Drawer title={document.fileName} onClose={onClose}>
      {reason && <p>{reason}</p>}
      <dl>
        <div><dt>Type</dt><dd>{document.kind === "other" ? "Not known" : formName(document.kind)}</dd></div>
        <div><dt>From</dt><dd>{document.payer ?? "Not named"}</dd></div>
        <div><dt>Tax year</dt><dd>{document.taxYear ?? "Not found"}</dd></div>
        <div><dt>Uploaded</dt><dd>{shortDay(document.uploadedOn)}</dd></div>
        {document.confidence && <div><dt>AI confidence</dt><dd>{CONFIDENCE_NAME[document.confidence]}</dd></div>}
        <div><dt>Checked by</dt><dd>{document.checkedBy ?? "Nobody, it was clear"}</dd></div>
      </dl>
      {error && <p className="problem" role="alert">{error}</p>}
      {document.fileUrl && <a className="btn" href={document.fileUrl} target="_blank" rel="noreferrer"><ExternalLink /> Open the file</a>}
      {canReopen && <button className="btn" disabled={busy} onClick={reopen}><RotateCcw /> Send to the review queue</button>}
    </Drawer>
  );
}
