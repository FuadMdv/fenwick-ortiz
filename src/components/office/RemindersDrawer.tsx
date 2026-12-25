"use client";

import { BellRing } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { useAction } from "@/components/useApi";
import type { HouseholdSummary } from "@/lib/office";

export function RemindersDrawer({ rows, onClose }: { rows: HouseholdSummary[]; onClose: () => void }) {
  const { run, busy, error } = useAction();

  async function send() {
    if (await run("/api/staff/reminders", "POST", { householdIds: rows.map((row) => row.id) })) onClose();
  }

  return (
    <Drawer title="Reminders due today" onClose={onClose}>
      <p>Each client sees the message in their portal. Nobody is reminded more than once a week.</p>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <b>{row.name}</b>
            <small>{[...row.missingNames, row.answers > 0 && (row.answers === 1 ? "One answer" : `${row.answers} answers`)].filter(Boolean).join(", ")}</small>
          </li>
        ))}
      </ul>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="btn btn-main" disabled={busy} onClick={send}><BellRing /> Send {rows.length === 1 ? "one reminder" : `${rows.length} reminders`}</button>
    </Drawer>
  );
}
