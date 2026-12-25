import type { Metadata } from "next";
import { SeasonScreen } from "@/components/season/SeasonScreen";

export const metadata: Metadata = { title: "Season" };

export default function SeasonPage() {
  return <SeasonScreen />;
}
