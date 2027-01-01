import { hasRealClock, wallTime } from "@/company/clock";

/** The demo stands still on this day, so every date on every screen agrees. */
export const TODAY = "2027-03-09"; // a Tuesday
export const TAX_YEAR = 2026;
export const TIME_ZONE = "America/Chicago";

export const today = () => (hasRealClock() ? wallTime(TIME_ZONE).slice(0, 10) : TODAY);
const yearOf = (day: string) => Number(day.slice(0, 4));

/** Returns are for the year before the one we are in. */
export const taxYear = () => yearOf(today()) - 1;
export const deadline = () => `${yearOf(today())}-04-15`;
export const extendedDeadline = () => `${yearOf(today())}-10-15`;

const DAY = 86_400_000;
// Noon in UTC keeps a plain date on the same day in every time zone.
const at = (day: string) => new Date(`${day}T12:00:00Z`).getTime();

export const addDays = (day: string, n: number) => new Date(at(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);

const write = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (day: string) => format.format(at(day));
};
export const shortDay = write({ month: "short", day: "numeric" });
export const longDay = write({ weekday: "long", month: "long", day: "numeric" });
export const weekday = write({ weekday: "long" });
