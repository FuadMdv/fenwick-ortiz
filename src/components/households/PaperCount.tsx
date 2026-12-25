import { shortDay } from "@/lib/clock";
import type { HouseholdSummary } from "@/lib/office";
import styles from "./households.module.css";

/** How many of the papers we asked for are in, and when the last one came. */
export function PaperCount({ row }: { row: HouseholdSummary }) {
  const papers = row.cells.flatMap((cell) => cell?.papers ?? []);
  const arrived = papers.filter((paper) => paper.on !== null);
  const lastOn = arrived.map((paper) => paper.on!).sort().at(-1);

  return (
    <div className={styles.papers}>
      <span><i style={{ width: `${(arrived.length / Math.max(papers.length, 1)) * 100}%` }} /></span>
      <b>{arrived.length} of {papers.length}</b>
      <small>{lastOn ? `Last on ${shortDay(lastOn)}` : "None yet"}</small>
    </div>
  );
}
