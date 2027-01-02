"use client";

import { BellRing } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RemindersDrawer } from "@/components/office/RemindersDrawer";
import { count, countInWords } from "@/components/office/words";
import { SeasonFlow } from "@/components/season/SeasonFlow";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { longDay } from "@/lib/clock";
import type { MenuView, QueueView, SeasonView } from "@/lib/office";
import { NewPapers } from "./NewPapers";
import { ReturnFolders } from "./ReturnFolders";
import { StageTiles, type Tab, tabOf } from "./StageTiles";
import styles from "./home.module.css";

/** The point of the day in one line, with small numbers as words. */
const headline = (ready: number) => `${countInWords(ready, "return")} can start today`;

/** Which returns can we start today, and who is holding up the rest? */
export function HomeScreen() {
  const { data, error } = useApi<QueueView>("/api/staff/queue");
  const { data: menu } = useApi<MenuView>("/api/staff/me");
  const [tab, setTab] = useState<Tab>("ready");
  const [isReminding, setIsReminding] = useState(false);
  if (!data || !menu) return <Loading error={error} />;

  const sizes = { ready: 0, client: 0, office: 0 };
  for (const row of data.rows) sizes[tabOf(row)] += 1;
  const toRemind = data.rows.filter((row) => row.group !== "ready" && row.reminder.allowed);

  return (
    <div className={styles.home}>
      <header className={styles.head}>
        <div>
          <h1>{headline(sizes.ready)}</h1>
          <p>{longDay(data.today)}. {data.daysLeft < 0 ? "April 15 has passed." : `${count(data.daysLeft, "day")} left until April 15.`}{data.mayBeLate > 0 && <> <Link href="/extensions">{count(data.mayBeLate, "return")} may be late</Link></>}</p>
        </div>
        <button disabled={toRemind.length === 0} onClick={() => setIsReminding(true)}>
          <BellRing /> {toRemind.length === 0 ? "No reminders due" : `Remind ${count(toRemind.length, "client")}`}
        </button>
      </header>

      <StageTiles sizes={sizes} toFile={menu.toFile} open={tab} onOpen={setTab} />
      <div className={styles.middle}>
        {menu.person.role === "partner" && <FinishedReturns />}
        <NewPapers papers={data.latest} filing={data.filing} toCheck={data.toCheck} />
      </div>
      <ReturnFolders key={tab} rows={data.rows.filter((row) => tabOf(row) === tab)} />
      {isReminding && <RemindersDrawer rows={toRemind} onClose={() => setIsReminding(false)} />}
    </div>
  );
}

/** The season of the whole firm. The server gives it to partners only. */
function FinishedReturns() {
  const { data, error } = useApi<SeasonView>("/api/staff/season");
  return (
    <section className={styles.panel}>
      <h2>Finished returns</h2>
      {data ? <SeasonFlow days={data.days} group={data.groups[0]} height={214} /> : <Loading error={error} />}
    </section>
  );
}
