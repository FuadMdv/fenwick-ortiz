"use client";

import { Files } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAction, useApi } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import styles from "./shell.module.css";

/** A few households at different points of the season, to look at the portal from each. */
const EXAMPLES = [
  { id: "harper", label: "Harper, papers missing" },
  { id: "okafor", label: "Okafor, new client" },
  { id: "aldridge", label: "Aldridge, everything in" },
  { id: "osborne", label: "Osborne, in preparation" },
  { id: "jamison", label: "Jamison, one signature missing" },
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useApi<PortalView>("/api/portal");
  const { run, busy } = useAction();
  const open = data?.questions.filter((q) => q.answer === null).length;

  return (
    <div className={styles.portal}>
      <header className={styles.bar}>
        <b><i><Files /></i>Fenwick &amp; Ortiz</b>
        <nav>
          <Link href="/portal" aria-current={path === "/portal" ? "page" : undefined}>Documents</Link>
          <Link href="/portal/questions" aria-current={path === "/portal/questions" ? "page" : undefined}>Questions{open ? ` ${open}` : ""}</Link>
          {data?.signing && <Link href="/portal/sign" aria-current={path === "/portal/sign" ? "page" : undefined}>Sign and pay</Link>}
        </nav>
        <span>{data?.household.members}</span>
      </header>
      <main>{children}</main>
      <footer>
        <label>
          <span>Look at the portal as</span>
          <select className="input" value={data?.household.id ?? "harper"} disabled={busy} onChange={(e) => run("/api/session", "POST", { side: "client", id: e.target.value })}>
            {EXAMPLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <Link href="/">Go to the office side</Link>
      </footer>
    </div>
  );
}
