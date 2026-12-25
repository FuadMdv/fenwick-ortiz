import type { Metadata } from "next";
import { HomeScreen } from "@/components/home/HomeScreen";

export const metadata: Metadata = { title: "Ready to start" };

export default function ReadyPage() {
  return <HomeScreen />;
}
