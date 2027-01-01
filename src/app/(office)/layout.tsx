import { OfficeShell } from "@/components/office/OfficeShell";
import { requireSide } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  await requireSide("office");
  return <OfficeShell>{children}</OfficeShell>;
}
