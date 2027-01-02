"use client";

import { Files } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOut } from "@/components/sign-in/SignOut";
import { Tile, Tiles } from "@/components/Tiles";
import { useAction, useApi } from "@/components/useApi";
import type { PortalView } from "@/lib/portal";
import styles from "./shell.module.css";

/** A few households at different points of the season, to look at the portal from each. */
const EXAMPLES = [
  { id: "harper", label: "Harper, papers missing" },
  { id: "boateng", label: "Boateng, needs more time" },
  { id: "okafor", label: "Okafor, new client" },
  { id: "aldridge", label: "Aldridge, everything in" },
  { id: "osborne", label: "Osborne, in preparation" },
  { id: "jamison", label: "Jamison, one signature missing" },
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useApi<PortalView>("/api/portal");

  return (
    <div className={styles.portal}>
      <header className={styles.bar}>
        <b><i><Files /></i>Fenwick &amp; Ortiz</b>
        <span>{data?.household.members}</span>
      </header>
      {data && <PortalTiles portal={data} path={path} />}
      <main>{children}</main>
      <footer>
        {data?.isDemo === false ? <SignOut name={data.household.members} /> : <DemoSwitch householdId={data?.household.id ?? "harper"} />}
      </footer>
    </div>
  );
}

function DemoSwitch({ householdId }: { householdId: string }) {
  const { run, busy } = useAction();
  return (
    <>
        <label>
          <span>Look at the portal as</span>
          <select className="input" value={householdId} disabled={busy} onChange={(e) => run("/api/session", "POST", { side: "client", id: e.target.value })}>
            {EXAMPLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <Link href="/">Go to the office side</Link>
    </>
  );
}

/** The three things a client does here, and how far each one is. */
function PortalTiles({ portal: { lines, questions, signing }, path }: { portal: PortalView; path: string }) {
  const needed = lines.filter((line) => line.state !== "not-this-year");
  const missing = needed.filter((line) => line.state === "missing").length;
  const unanswered = questions.filter((question) => question.answer === null).length;
  const unsigned = signing?.signers.filter((signer) => !signer.signedOn).length;
  return (
    <nav aria-label="Your return">
      <Tiles>
        <Tile href="/portal" isOpen={path === "/portal"} label="Documents" value={needed.length - missing} note={`of ${needed.length}`} paper={missing ? "missing" : "ready"} />
        <Tile href="/portal/questions" isOpen={path === "/portal/questions"} label="Questions" value={unanswered} note="open" paper="marked" />
        <Tile href="/portal/sign" isOpen={path === "/portal/sign"} label="Sign and pay" value={unsigned ?? "Later"} note={unsigned === undefined ? undefined : "to sign"} paper="signed" />
      </Tiles>
    </nav>
  );
}
