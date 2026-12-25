"use client";

import Link from "next/link";
import { useState } from "react";
import { count } from "@/components/office/words";
import { Empty, Loading, PageHead } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { DEADLINE, shortDay } from "@/lib/clock";
import type { HouseholdsView, HouseholdSummary } from "@/lib/office";
import { STAGES, stageOf, type StageId } from "@/lib/stages";
import { PaperCount } from "./PaperCount";
import styles from "./households.module.css";

/** Where does everyone stand? A bar of all returns that filters the list, and how many papers each household has sent. */
export function HouseholdsScreen({ search }: { search: string }) {
  const { data, error } = useApi<HouseholdsView>("/api/staff/households");
  const [stage, setStage] = useState<StageId | null>(null);
  if (!data) return <Loading error={error} />;

  const words = search.trim().toLowerCase();
  const found = data.rows.filter((row) => `${row.name} ${row.members}`.toLowerCase().includes(words));
  const rows = found.filter((row) => stage === null || stageOf(row) === stage);
  const stages = STAGES.map((s) => ({ ...s, size: found.filter((row) => stageOf(row) === s.id).length })).filter((s) => s.size > 0);

  return (
    <div className={styles.households}>
      <PageHead title={words ? `${count(found.length, "household")} with “${search}”` : count(found.length, "household")}>
        {words ? <Link className="btn" href="/households">Show everyone</Link> : stage && <button className="btn" onClick={() => setStage(null)}>Show everyone</button>}
      </PageHead>
      {found.length === 0 ? <Empty title="No household found">Try a shorter name, or show everyone.</Empty> : (
        <>
          {!words && <div className={styles.stages} role="group" aria-label="Where the returns stand">
            {stages.map(({ id, name, size }) => (
              <button key={id} data-stage={id} aria-pressed={stage === id} style={{ flexGrow: size }} onClick={() => setStage(stage === id ? null : id)}>
                <b>{size}</b><span>{name}</span>
                <i />
              </button>
            ))}
          </div>}
          <table className={styles.table}>
            <thead>
              <tr><th>Household</th><th>Status</th><th>Papers in</th><th>Preparer</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td><Link href={`/households/${row.id}`}>{row.members}</Link></td>
                  <td data-stage={stageOf(row)}>{status(row)}</td>
                  <td><PaperCount row={row} /></td>
                  <td>{row.preparer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function status(row: HouseholdSummary) {
  if (row.finishedOn) return `Finished ${shortDay(row.finishedOn)}`;
  if (row.startedOn) return `Started ${shortDay(row.startedOn)}`;
  const state = row.group === "ready" ? "Ready to start" : row.waitingFor === "Our check" ? "Needs our check" : `Needs ${row.waitingFor.toLowerCase()}`;
  return row.deadline === DEADLINE ? state : `${state}, due ${shortDay(row.deadline)}`;
}
