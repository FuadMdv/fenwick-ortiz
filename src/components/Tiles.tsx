import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./tiles.module.css";

/** What the small paper of a tile looks like. */
export type PaperKind = "ready" | "missing" | "marked" | "signed" | "plain";

/** Figures in a row, each with its paper. The same row stands on top of every screen. */
export function Tiles({ children, label }: { children: ReactNode; label?: string }) {
  return <div className={styles.tiles} role="group" aria-label={label}>{children}</div>;
}

type TileProps = {
  label: string;
  value: ReactNode;
  /** A few quiet words after the figure. */
  note?: string;
  paper: PaperKind;
  /** Opens a page. */
  href?: string;
  /** Changes what stands below. */
  onClick?: () => void;
  isOpen?: boolean;
};

export function Tile({ label, value, note, paper, href, onClick, isOpen }: TileProps) {
  const body = (
    <>
      <span>{label}<b>{value}{note && <em>{note}</em>}</b></span>
      <Paper kind={paper} />
    </>
  );
  if (href) return <Link href={href} aria-current={isOpen ? "page" : undefined}>{body}</Link>;
  if (onClick) return <button aria-pressed={isOpen} onClick={onClick}>{body}</button>;
  return <div>{body}</div>;
}

/** Printed lines of a small paper: their left edge, their top and their width. */
const LINES = [[12, 26, 44], [12, 36, 52], [12, 46, 36]];

const DRAWINGS: Record<PaperKind, ReactNode> = {
  ready: <path data-mark d="m42 60 7 7 13-15" />,
  missing: null,
  marked: <rect data-lit x="10" y="55" width="34" height="13" rx="3" />,
  signed: <path data-mark d="M12 68c6-14 11-13 9-3-1 7 6-9 9-8 4 1-1 8 4 8 5 0 5-8 9-8s1 7 7 6l12-2" />,
  plain: null,
};

/** A paper that looks out of the lower corner: complete, missing, with a marked line, or signed. */
function Paper({ kind }: { kind: PaperKind }) {
  return (
    <svg className={styles.paper} viewBox="0 0 80 84" aria-hidden="true" data-missing={kind === "missing" || undefined}>
      <path data-sheet d="M7 1h52l20 20v63H1V7a6 6 0 0 1 6-6Z" />
      <path data-fold d="M59 1v14a6 6 0 0 0 6 6h14" />
      {LINES.map(([x, y, width]) => <rect key={y} data-line x={x} y={y} width={width} height="3" rx="1.5" />)}
      {DRAWINGS[kind]}
    </svg>
  );
}
