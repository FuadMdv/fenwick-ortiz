"use client";

import { ChartColumn } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import type { QueueView } from "@/lib/office";
import { WeekColumns } from "./WeekColumns";
import { WeekPapers } from "./WeekPapers";
import styles from "./weeks.module.css";

/** The papers of every week. A click on a week lists its papers under it. */
export function PapersByWeek() {
  const { data, error } = useApi<QueueView>("/api/staff/queue");
  const [week, setWeek] = useState<string[] | null>(null);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <section className={styles.weeks}>
        <header>
          <h2><ChartColumn />Papers by week</h2>
          <ul>
            <li data-state="other">Arrived</li>
            <li data-state="completes">Last one needed</li>
            <li data-state="last-year">Last year</li>
          </ul>
        </header>
        <WeekColumns field={data.field} today={data.today} chosen={week?.[0] ?? null} onChoose={setWeek} />
      </section>
      {week && <WeekPapers key={week[0]} view={data} week={week} onClose={() => setWeek(null)} />}
    </>
  );
}
