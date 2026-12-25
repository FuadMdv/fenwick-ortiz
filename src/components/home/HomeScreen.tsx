"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import { RemindersDrawer } from "@/components/office/RemindersDrawer";
import { count, countInWords } from "@/components/office/words";
import { Loading } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { longDay } from "@/lib/clock";
import type { HouseholdSummary, QueueView } from "@/lib/office";
import { FilingCard } from "./FilingCard";
import { ReturnsList } from "./ReturnsList";
import { SeasonCard } from "./SeasonCard";
import styles from "./home.module.css";

/** Returns nobody has started, by what they wait for. */
export type Lists = Record<"ready" | "client" | "office", HouseholdSummary[]>;
/** What the list shows: returns that wait for the same thing, or the papers of one week. */
export type Choice = { list: keyof Lists } | { week: string[] };

/** The point of the day in one line, with small numbers as words. */
const headline = (ready: number) => `${countInWords(ready, "return")} can start today`;

/** Which returns can we start today, and who is holding up the rest? */
export function HomeScreen() {
  const { data, error } = useApi<QueueView>("/api/staff/queue");
  const [isReminding, setIsReminding] = useState(false);
  const [choice, setChoice] = useState<Choice>({ list: "ready" });
  if (!data) return <Loading error={error} />;

  const waiting = data.rows.filter((row) => row.group !== "ready");
  const lists: Lists = {
    ready: data.rows.filter((row) => row.group === "ready"),
    client: waiting.filter((row) => row.heldBy === "client"),
    office: waiting.filter((row) => row.heldBy === "office"),
  };
  const toRemind = waiting.filter((row) => row.reminder.allowed);

  return (
    <div className={styles.home}>
      <header className={styles.head}>
        <div>
          <h1>{headline(lists.ready.length)}</h1>
          <p>{longDay(data.today)}</p>
        </div>
        <button disabled={toRemind.length === 0} onClick={() => setIsReminding(true)}>
          <BellRing /> {toRemind.length === 0 ? "No reminders due" : `Remind ${count(toRemind.length, "client")}`}
        </button>
      </header>

      <SeasonCard view={data} ready={lists.ready.length} chosen={"week" in choice ? choice.week[0] : null} onChoose={(week) => setChoice({ week })} />
      <div className={styles.work}>
        <ReturnsList key={"week" in choice ? choice.week[0] : choice.list} view={data} lists={lists} choice={choice} onChoose={setChoice} />
        <FilingCard filing={data.filing} toCheck={data.toCheck} />
      </div>
      {isReminding && <RemindersDrawer rows={toRemind} onClose={() => setIsReminding(false)} />}
    </div>
  );
}
