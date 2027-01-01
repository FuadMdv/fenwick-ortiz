"use client";

import Link from "next/link";
import { useState } from "react";
import { count, STAGE_PAPER } from "@/components/office/words";
import { Tile, Tiles } from "@/components/Tiles";
import { Empty, Loading, PageHead } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { deadline, shortDay } from "@/lib/clock";
import type { HouseholdsView, HouseholdSummary } from "@/lib/office";
import { STAGES, stageOf, type StageId } from "@/lib/stages";
import { Folder } from "./Folder";
import styles from "./households.module.css";

/** Three rows of folders on a laptop. */
const FIRST = 12;

const placeOf = (row: HouseholdSummary) => STAGES.findIndex(({ id }) => id === stageOf(row));

/** Where does everyone stand? Four figures that filter the folders. Each folder shows the papers that came and the gaps that are left. */
export function HouseholdsScreen({ search }: { search: string }) {
  const { data, error } = useApi<HouseholdsView>("/api/staff/households");
  const [stage, setStage] = useState<StageId | null>(null);
  const [showsAll, setShowsAll] = useState(false);
  if (!data) return <Loading error={error} />;

  const words = search.trim().toLowerCase();
  const found = data.rows.filter((row) => `${row.name} ${row.members}`.toLowerCase().includes(words));
  const rows = found.filter((row) => stage === null || stageOf(row) === stage).sort((a, b) => placeOf(a) - placeOf(b));
  const stages = STAGES.map((s) => ({ ...s, size: found.filter((row) => stageOf(row) === s.id).length })).filter((s) => s.size > 0);

  return (
    <div className={styles.households}>
      <PageHead title={words ? `${count(found.length, "household")} with “${search}”` : count(found.length, "household")}>
        {words ? <Link className="btn" href="/households">Show everyone</Link> : stage && <button className="btn" onClick={() => setStage(null)}>Show everyone</button>}
      </PageHead>
      {found.length === 0 ? <Empty title="No household found">Try a shorter name, or show everyone.</Empty> : (
        <>
          {!words && (
            <Tiles label="Where the returns stand">
              {stages.map(({ id, name, size }) => <Tile key={id} label={name} value={size} paper={STAGE_PAPER[id]} isOpen={stage === id} onClick={() => setStage(stage === id ? null : id)} />)}
            </Tiles>
          )}
          <ul className={styles.folders}>
            {(showsAll || words ? rows : rows.slice(0, FIRST)).map((row) => <li key={row.id}><Folder row={row} status={status(row)} /></li>)}
          </ul>
          {!showsAll && !words && rows.length > FIRST && <button className={`btn ${styles.more}`} onClick={() => setShowsAll(true)}>Show all {rows.length}</button>}
        </>
      )}
    </div>
  );
}

function status(row: HouseholdSummary) {
  if (row.finishedOn) return `Finished ${shortDay(row.finishedOn)}`;
  if (row.startedOn) return `Started ${shortDay(row.startedOn)}`;
  const state = row.group === "ready" ? "Ready to start" : row.waitingFor === "Our check" ? "Needs our check" : `Needs ${row.waitingFor.toLowerCase()}`;
  return row.deadline === deadline() ? state : `${state}, due ${shortDay(row.deadline)}`;
}
