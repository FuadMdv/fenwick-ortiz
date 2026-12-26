import Link from "next/link";
import type { HouseholdSummary } from "@/lib/office";
import { stageOf } from "@/lib/stages";
import styles from "./households.module.css";

/** The folder of one household. White sheets are in, dashed ones are still missing. */
export function Folder({ row, status }: { row: HouseholdSummary; status: string }) {
  // A paper that does not come this year is no gap.
  const papers = row.cells.flatMap((cell) => cell?.papers ?? []).filter((paper) => paper.state !== "not-this-year");
  const arrived = papers.filter((paper) => paper.on !== null).length;

  return (
    <Link className={styles.folder} href={`/households/${row.id}`} data-stage={stageOf(row)}>
      <span className={styles.sheets} aria-hidden="true">
        {papers.map((_, i) => <i key={i} data-missing={i >= arrived || undefined} />)}
      </span>
      <span className={styles.front}>
        <b>{row.members}</b>
        <span>{status}</span>
        <small>{arrived} of {papers.length} {papers.length === 1 ? "paper" : "papers"}<em>{row.preparer.split(" ")[0]}</em></small>
      </span>
    </Link>
  );
}
