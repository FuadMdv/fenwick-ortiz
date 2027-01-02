import type { Metadata } from "next";
import { ExtensionsScreen } from "@/components/extensions/ExtensionsScreen";

export const metadata: Metadata = { title: "More time" };

export default function ExtensionsPage() {
  return <ExtensionsScreen />;
}
