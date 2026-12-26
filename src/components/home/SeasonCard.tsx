import { ChartColumn, CirclePlay, FileClock, Files } from "lucide-react";
import type { ReactNode } from "react";
import { count } from "@/components/office/words";
import type { QueueView } from "@/lib/office";
import { WeekColumns } from "./WeekColumns";
import styles from "./season.module.css";

type SeasonProps = { view: QueueView; ready: number; chosen: string | null; onChoose: (week: string[]) => void };

/** Where the season stands in three figures, and the papers of every week. A click on a week lists its papers under it. */
export function SeasonCard({ view, ready, chosen, onChoose }: SeasonProps) {
  const complete = view.started + view.finished + ready;
  const lead = complete - view.completeByNowLastYear;
  const missing = view.field.flatMap(({ papers }) => papers).filter(({ state }) => state === "missing").length;

  return (
    <section className={styles.season}>
      <div className={styles.figures}>
        <Figure icon={<CirclePlay />} label="Can start today" value={ready}>of {count(view.total, "household")}</Figure>
        <Figure icon={<Files />} label="Sent everything" value={complete}>{lead === 0 ? "level with last year" : `${Math.abs(lead)} ${lead > 0 ? "ahead of" : "behind"} last year`}</Figure>
        <Figure icon={<FileClock />} label="Still missing" value={missing}>{missing === 1 ? "paper" : "papers"} due April 15</Figure>
      </div>
      <div className={styles.weeks}>
        <header>
          <h2><ChartColumn />Papers by week</h2>
          <ul>
            <li data-state="other">Arrived</li>
            <li data-state="completes">Last one needed</li>
            <li data-state="last-year">Last year</li>
          </ul>
        </header>
        <WeekColumns field={view.field} today={view.today} chosen={chosen} onChoose={onChoose} />
      </div>
    </section>
  );
}

function Figure({ icon, label, value, children }: { icon: ReactNode; label: string; value: number; children: ReactNode }) {
  return <div className={styles.figure}><h2>{icon}{label}</h2><p><strong>{value}</strong>{children}</p></div>;
}
