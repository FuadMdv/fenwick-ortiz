import { Tile, Tiles, type PaperKind } from "@/components/Tiles";
import type { HouseholdSummary } from "@/lib/office";

export type Tab = "ready" | "client" | "office";
export const tabOf = ({ group, heldBy }: HouseholdSummary): Tab => (group === "ready" ? "ready" : heldBy);

const TABS: { tab: Tab; label: string; paper: PaperKind }[] = [
  { tab: "ready", label: "Can start", paper: "ready" },
  { tab: "client", label: "Waiting for papers", paper: "missing" },
  { tab: "office", label: "Our check", paper: "marked" },
];

type StageTilesProps = { sizes: Record<Tab, number>; toFile: number; open: Tab; onOpen: (tab: Tab) => void };

/** Where the returns are. The first three open their folders below. */
export function StageTiles({ sizes, toFile, open, onOpen }: StageTilesProps) {
  return (
    <Tiles label="Where the returns are">
      {TABS.map(({ tab, label, paper }) => <Tile key={tab} label={label} value={sizes[tab]} paper={paper} isOpen={tab === open} onClick={() => onOpen(tab)} />)}
      <Tile label="Sign and file" value={toFile} paper="signed" href="/filing" />
    </Tiles>
  );
}
