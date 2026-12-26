import type { Metadata } from "next";
import { SignScreen } from "@/components/portal/SignScreen";

export const metadata: Metadata = { title: "Sign and pay" };

export default function SignPage() {
  return <SignScreen />;
}
