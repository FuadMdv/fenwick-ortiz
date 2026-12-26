import type { Metadata } from "next";
import { FilingScreen } from "@/components/filing/FilingScreen";

export const metadata: Metadata = { title: "Sign and file" };

export default function FilingPage() {
  return <FilingScreen />;
}
