"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import { RemindersDrawer } from "@/components/office/RemindersDrawer";
import { count, countInWords } from "@/components/office/words";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { daysBetween, DEADLINE, longDay } from "@/lib/clock";
import type { QueueView } from "@/lib/office";
import { FilingDesk } from "./FilingDesk";
import { ReturnFolders } from "./ReturnFolders";
import styles from "./home.module.css";

/** The point of the day in one line, with small numbers as words. */
const headline = (ready: number) => `${countInWords(ready, "return")} can start today`;

/** Which returns can we start today, and who is holding up the rest? */
export function HomeScreen() {
  const { data, error } = useApi<QueueView>("/api/staff/queue");
  const [isReminding, setIsReminding] = useState(false);
  if (!data) return <Loading error={error} />;

  const ready = data.rows.filter((row) => row.group === "ready").length;
  const toRemind = data.rows.filter((row) => row.group !== "ready" && row.reminder.allowed);

  return (
    <div className={styles.home}>
      <header className={styles.head}>
        <div>
          <h1>{headline(ready)}</h1>
          <p>{longDay(data.today)}. {count(daysBetween(data.today, DEADLINE), "day")} left until April 15.</p>
        </div>
        <button disabled={toRemind.length === 0} onClick={() => setIsReminding(true)}>
          <BellRing /> {toRemind.length === 0 ? "No reminders due" : `Remind ${count(toRemind.length, "client")}`}
        </button>
      </header>

      <ReturnFolders rows={data.rows} />
      <FilingDesk filing={data.filing} toCheck={data.toCheck} />
      {isReminding && <RemindersDrawer rows={toRemind} onClose={() => setIsReminding(false)} />}
    </div>
  );
}
