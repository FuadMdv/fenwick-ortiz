import Link from "next/link";
import type { ReactNode } from "react";
import type { HouseholdSummary } from "@/lib/office";
import styles from "./tiles.module.css";

export type Tab = "ready" | "client" | "office";
export const tabOf = ({ group, heldBy }: HouseholdSummary): Tab => (group === "ready" ? "ready" : heldBy);

const TABS: { tab: Tab; label: string }[] = [
  { tab: "ready", label: "Can start" },
  { tab: "client", label: "Waiting for papers" },
  { tab: "office", label: "Our check" },
];

type StageTilesProps = { sizes: Record<Tab, number>; toFile: number; open: Tab; onOpen: (tab: Tab) => void };

/** Where the returns are, each with its paper. The first three open their folders below. */
export function StageTiles({ sizes, toFile, open, onOpen }: StageTilesProps) {
  return (
    <div className={styles.tiles}>
      {TABS.map(({ tab, label }) => (
        <button key={tab} aria-pressed={tab === open} onClick={() => onOpen(tab)}>
          <Words label={label} value={sizes[tab]} />
          <Paper kind={tab} />
        </button>
      ))}
      <Link href="/filing">
        <Words label="Sign and file" value={toFile} />
        <Paper kind="sign" />
      </Link>
    </div>
  );
}

const Words = ({ label, value }: { label: string; value: number }) => <span>{label}<b>{value}</b></span>;

/** Printed lines of a small paper: their left edge, their top and their width. */
const LINES = [[12, 26, 44], [12, 36, 52], [12, 46, 36]];

const DRAWINGS: Record<Tab | "sign", ReactNode> = {
  ready: <path data-mark d="m42 60 7 7 13-15" />,
  client: null,
  office: <rect data-lit x="10" y="55" width="34" height="13" rx="3" />,
  sign: <path data-mark d="M12 68c6-14 11-13 9-3-1 7 6-9 9-8 4 1-1 8 4 8 5 0 5-8 9-8s1 7 7 6l12-2" />,
};

/** A paper that looks out of the lower corner: complete, missing, with a marked line, or signed. */
function Paper({ kind }: { kind: Tab | "sign" }) {
  return (
    <svg className={styles.paper} viewBox="0 0 80 84" aria-hidden="true" data-missing={kind === "client" || undefined}>
      <path data-sheet d="M7 1h52l20 20v63H1V7a6 6 0 0 1 6-6Z" />
      <path data-fold d="M59 1v14a6 6 0 0 0 6 6h14" />
      {LINES.map(([x, y, width]) => <rect key={y} data-line x={x} y={y} width={width} height="3" rx="1.5" />)}
      {DRAWINGS[kind]}
    </svg>
  );
}
