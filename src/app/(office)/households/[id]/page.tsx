import type { Metadata } from "next";
import { HouseholdScreen } from "@/components/households/HouseholdScreen";

export const metadata: Metadata = { title: "Household" };

export default async function HouseholdPage({ params }: PageProps<"/households/[id]">) {
  return <HouseholdScreen id={(await params).id} />;
}
