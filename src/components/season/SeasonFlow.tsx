"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { longDay, shortDay } from "@/lib/clock";
import type { SeasonView } from "@/lib/office";
import type { Counts } from "@/lib/season";
import styles from "./season.module.css";

type FlowProps = { days: string[]; group: SeasonView["groups"][number]; height?: number };

const HEIGHT = 400;
const PHONE_HEIGHT = 300;
const LEFT = 34;
const TOP = 14;
const LABELS = 34;
const NARROW = 480;
const PHONE = 380;
/** Room for a date, so the last one is not cut off. */
const DATE_WIDTH = 60;

/** Steps of the scale that suit both one preparer and the whole firm. */
const stepFor = (top: number) => (top > 30 ? 20 : top > 12 ? 5 : 2);

/**
 * Finished returns day by day, against the same days last year. The dashed line runs on to the deadline, to show what is
 * still coming.
 */
export function SeasonFlow({ days, group, height: wanted = HEIGHT }: FlowProps) {
  // Drawn at the real width, so the text keeps its size on every screen.
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1100);
  const [hovered, setHovered] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const { thisYear, lastYear, households } = group;
  const step = stepFor(households);
  const marks = Array.from({ length: Math.floor(households / step) + 1 }, (_, i) => i * step);
  const isNarrow = width < NARROW;
  const height = width < PHONE ? Math.min(PHONE_HEIGHT, wanted) : wanted;
  const floor = height - LABELS;
  const x = (day: number) => LEFT + (day / (days.length - 1)) * (width - LEFT - 6);
  const y = (n: number) => floor - (n / Math.max(households, 1)) * (floor - TOP);
  const today = thisYear.length - 1;
  const nowAt = x(today);

  const line = (counts: Counts[]) => `M${counts.map(({ finished }, i) => `${x(i)},${y(finished)}`).join("L")}`;

  function follow(event: MouseEvent<SVGSVGElement>) {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const day = Math.round(((left - LEFT) / (width - LEFT - 6)) * (days.length - 1));
    setHovered(Math.min(Math.max(day, 0), days.length - 1));
  }

  return (
    <div className={styles.flow}>
      <ul>
        <li><b>{thisYear[today].finished}</b> finished this year</li>
        <li data-past><b>{lastYear[today].finished}</b> by this day last year</li>
      </ul>
      <div ref={box} onMouseLeave={() => setHovered(null)}>
        <svg height={height} role="img" aria-label={`Finished returns: ${thisYear[today].finished} so far, ${lastYear[today].finished} by this day last year`} onMouseMove={follow}>
          {marks.map((mark) => (
            <g key={mark}>
              <line className={styles.rule} x1={LEFT} x2={width} y1={y(mark)} y2={y(mark)} />
              <text x={0} y={y(mark) + 5}>{mark}</text>
            </g>
          ))}
          <path className={styles.past} d={line(lastYear)} />
          <path className={styles.current} d={line(thisYear)} />
          <circle cx={nowAt} cy={y(thisYear[today].finished)} r={6} />
          {hovered !== null && <line className={styles.pointer} x1={x(hovered)} x2={x(hovered)} y1={0} y2={floor} />}
          {days.map((day, i) => i % (isNarrow ? 28 : 14) === 0 && (x(i) < nowAt - 80 || x(i) > nowAt + 40) && x(i) < width - DATE_WIDTH && <text key={day} x={x(i)} y={height - 8}>{shortDay(day)}</text>)}
        </svg>

        <b className={styles.marker} style={{ left: nowAt }}>Today</b>

        {hovered !== null && (
          <dl className={styles.tip} data-left={hovered > days.length / 2 || undefined} style={{ left: x(hovered) }}>
            <dt>{longDay(days[hovered])}</dt>
            {thisYear[hovered] && <><div><dt>Papers all in</dt><dd>{thisYear[hovered].papersIn}</dd></div><div><dt>Started</dt><dd>{thisYear[hovered].started}</dd></div><div><dt>Finished</dt><dd>{thisYear[hovered].finished}</dd></div></>}
            <div><dt>Finished last year</dt><dd>{lastYear[hovered].finished}</dd></div>
          </dl>
        )}
      </div>
    </div>
  );
}
