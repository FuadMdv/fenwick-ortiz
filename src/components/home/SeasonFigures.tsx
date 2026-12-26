import { CirclePlay, FileClock, Files } from "lucide-react";
import type { ReactNode } from "react";
import { count } from "@/components/office/words";
import type { QueueView } from "@/lib/office";
import styles from "./figures.module.css";

/** Where the season stands. */
export function SeasonFigures({ view, ready }: { view: QueueView; ready: number }) {
  const complete = view.started + view.finished + ready;
  const lead = complete - view.completeByNowLastYear;
  const missing = view.field.flatMap(({ papers }) => papers).filter(({ state }) => state === "missing").length;
  return (
    <section className={styles.figures} aria-label="The season in figures">
      <Figure icon={<CirclePlay />} label="Can start today" value={ready}>of {count(view.total, "household")}</Figure>
      <Figure icon={<Files />} label="Sent everything" value={complete}>{lead === 0 ? "level with last year" : `${Math.abs(lead)} ${lead > 0 ? "ahead of" : "behind"} last year`}</Figure>
      <Figure icon={<FileClock />} label="Still missing" value={missing}>{missing === 1 ? "paper" : "papers"} due April 15</Figure>
    </section>
  );
}

function Figure({ icon, label, value, children }: { icon: ReactNode; label: string; value: number; children: ReactNode }) {
  return <div className={styles.figure}><h2>{icon}{label}</h2><p><strong>{value}</strong>{children}</p></div>;
}
