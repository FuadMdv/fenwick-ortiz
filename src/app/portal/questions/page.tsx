import type { Metadata } from "next";
import { QuestionsScreen } from "@/components/portal/QuestionsScreen";

export const metadata: Metadata = { title: "Questions" };

export default function QuestionsPage() {
  return <QuestionsScreen />;
}
