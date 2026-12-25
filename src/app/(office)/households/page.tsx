import type { Metadata } from "next";
import { HouseholdsScreen } from "@/components/households/HouseholdsScreen";

export const metadata: Metadata = { title: "Households" };

export default async function HouseholdsPage({ searchParams }: PageProps<"/households">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  // A new search from the top bar starts the screen afresh.
  return <HouseholdsScreen key={search} search={search} />;
}
