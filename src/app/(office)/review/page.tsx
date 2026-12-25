import type { Metadata } from "next";
import { ReviewScreen } from "@/components/review/ReviewScreen";

export const metadata: Metadata = { title: "Review queue" };

export default function ReviewPage() {
  return <ReviewScreen />;
}
