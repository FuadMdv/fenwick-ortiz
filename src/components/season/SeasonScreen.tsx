"use client";

import { useState } from "react";
import { STAGE_PAPER } from "@/components/office/words";
import { Tile, Tiles } from "@/components/Tiles";
import { Loading, PageHead, Panel } from "@/components/ui";
import { useApi } from "@/components/useApi";
import { weekday } from "@/lib/clock";
import type { SeasonView } from "@/lib/office";
import type { Counts } from "@/lib/season";
import { STAGES } from "@/lib/stages";
import { PapersByWeek } from "./PapersByWeek";
import { SeasonFlow } from "./SeasonFlow";
import styles from "./season.module.css";

type Group = SeasonView["groups"][number];

/** Are we ahead of last year? Papers and finished returns can give two different answers, so both are said. */
function headline(now: Counts, before: Counts) {
  const papers = now.papersIn - before.papersIn;
  const finished = now.finished - before.finished;
  const lead = (n: number) => (n === 0 ? "level" : `${Math.abs(n)} ${n > 0 ? "ahead" : "behind"}`);
  return Math.sign(papers) === Math.sign(finished)
    ? `Papers are ${lead(papers)} and finished returns ${lead(finished)}`
    : `Papers are ${lead(papers)}, but finished returns ${finished === 0 ? "are" : ""} ${lead(finished)}`.replace("  ", " ");
}

const today = (group: Group) => group.thisYear.at(-1)!;
/** The four stages of the returns of one group. They add up to all of its households. */
function sizes(group: Group) {
  const { finished, started, papersIn } = today(group);
  return { finished, working: started - finished, ready: papersIn - started, waiting: group.households - papersIn };
}

export function SeasonScreen() {
  const { data, error } = useApi<SeasonView>("/api/staff/season");
  const [groupId, setGroupId] = useState("everyone");
  const [showsWeeks, setShowsWeeks] = useState(false);
  if (!data) return <Loading error={error} />;

  const [everyone, ...preparers] = data.groups;
  const group = data.groups.find((g) => g.id === groupId)!;

  const now = sizes(group);
  const people = (
    <ul className={styles.people}>
      {preparers.map((person) => {
        const size = sizes(person);
        return (
          <li key={person.id}>
            <button aria-pressed={person.id === groupId} onClick={() => setGroupId(person.id === groupId ? everyone.id : person.id)}>
              <b>{person.name}</b>
              <span>{person.households} returns</span>
              <span className={styles.returns} role="img" aria-label={STAGES.map(({ id, name }) => `${name}: ${size[id]}`).join(", ")}>
                {STAGES.filter(({ id }) => size[id] > 0).map(({ id, name }) => <i key={id} data-stage={id} title={`${name}: ${size[id]}`} style={{ flexGrow: size[id] }}>{size[id]}</i>)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={styles.season}>
      <PageHead title={headline(today(group), group.lastYear[group.thisYear.length - 1])} note={`${group === everyone ? "Compared" : `${group.name}, compared`} with the same ${weekday(data.today)} last year`}>
        {group !== everyone && <button className="btn" onClick={() => setGroupId(everyone.id)}>Show everyone</button>}
      </PageHead>
      <Tiles label="Where the returns are">
        {STAGES.map(({ id, name }) => <Tile key={id} label={name} value={now[id]} note={`of ${group.households}`} paper={STAGE_PAPER[id]} />)}
      </Tiles>
      <div className={styles.middle}>
        <Panel title="Finished returns"><SeasonFlow days={data.days} group={group} height={372} /></Panel>
        <Panel title="By preparer" side={<ul className={styles.legend}>{STAGES.map(({ id, name }) => <li key={id} data-stage={id}>{name}</li>)}</ul>}>{people}</Panel>
      </div>
      {showsWeeks ? <PapersByWeek /> : <button className={`btn ${styles.more}`} onClick={() => setShowsWeeks(true)}>Show papers by week</button>}
    </div>
  );
}
