"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import { RemindersDrawer } from "@/components/office/RemindersDrawer";
import { count, countInWords } from "@/components/office/words";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { longDay } from "@/lib/clock";
import type { QueueView } from "@/lib/office";
import { FilingDesk } from "./FilingDesk";
import { ReturnFolders } from "./ReturnFolders";
import { SeasonCard } from "./SeasonCard";
import { SeasonFigures } from "./SeasonFigures";
import { WeekPapers } from "./WeekPapers";
import styles from "./home.module.css";

/** The point of the day in one line, with small numbers as words. */
const headline = (ready: number) => `${countInWords(ready, "return")} can start today`;

/** Which returns can we start today, and who is holding up the rest? */
export function HomeScreen() {
  const { data, error } = useApi<QueueView>("/api/staff/queue");
  const [isReminding, setIsReminding] = useState(false);
  const [week, setWeek] = useState<string[] | null>(null);
  if (!data) return <Loading error={error} />;

  const ready = data.rows.filter((row) => row.group === "ready").length;
  const toRemind = data.rows.filter((row) => row.group !== "ready" && row.reminder.allowed);

  return (
    <div className={styles.home}>
      <header className={styles.head}>
        <div>
          <h1>{headline(ready)}</h1>
          <p>{longDay(data.today)}</p>
        </div>
        <button disabled={toRemind.length === 0} onClick={() => setIsReminding(true)}>
          <BellRing /> {toRemind.length === 0 ? "No reminders due" : `Remind ${count(toRemind.length, "client")}`}
        </button>
      </header>

      <SeasonFigures view={data} ready={ready} />
      <ReturnFolders rows={data.rows} />
      <SeasonCard view={data} chosen={week?.[0] ?? null} onChoose={setWeek} />
      {week && <WeekPapers key={week[0]} view={data} week={week} onClose={() => setWeek(null)} />}
      <FilingDesk filing={data.filing} toCheck={data.toCheck} />
      {isReminding && <RemindersDrawer rows={toRemind} onClose={() => setIsReminding(false)} />}
    </div>
  );
}
