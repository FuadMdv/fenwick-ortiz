import { ChartColumn } from "lucide-react";
import type { QueueView } from "@/lib/office";
import { WeekColumns } from "./WeekColumns";
import styles from "./season.module.css";

type SeasonProps = { view: QueueView; chosen: string | null; onChoose: (week: string[]) => void };

/** The papers of every week. A click on a week lists its papers under it. */
export function SeasonCard({ view, chosen, onChoose }: SeasonProps) {
  return (
    <section className={styles.weeks}>
      <header>
        <h2><ChartColumn />Papers by week</h2>
        <ul>
          <li data-state="other">Arrived</li>
          <li data-state="completes">Last one needed</li>
          <li data-state="last-year">Last year</li>
        </ul>
      </header>
      <WeekColumns field={view.field} today={view.today} chosen={chosen} onChoose={onChoose} />
    </section>
  );
}
