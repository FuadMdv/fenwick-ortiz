import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/PortalShell";
import { requireSide } from "@/lib/session";

export const metadata: Metadata = { title: "Your tax documents" };

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  await requireSide("portal");
  return <PortalShell>{children}</PortalShell>;
}
