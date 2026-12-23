/* Calendar maths on plain yyyy-mm-dd strings, in the visitor's own time zone. */

export type Period = { min: string; max: string };

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parse(iso: string) {
  return new Date(`${iso}T12:00:00`);
}

export function todayISO() {
  return toISO(new Date());
}

export function addDays(iso: string, days: number) {
  const d = parse(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Whole days from `a` to `b`; negative when `b` is earlier. */
export function daysBetween(a: string, b: string) {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

export function dayOfMonth(iso: string) {
  return Number(iso.slice(8, 10));
}

/** Day `day` in the month that is `shift` months from `iso`, held to that month's last day. */
function dayInMonth(iso: string, shift: number, day: number) {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) - 1 + shift;
  const last = new Date(y, m + 1, 0).getDate();
  return toISO(new Date(y, m, Math.min(day, last), 12));
}

export function clampStartDay(day: number) {
  return Number.isFinite(day) ? Math.max(1, Math.min(28, Math.round(day))) : 1;
}

/** The budget month containing `iso`. It runs from `startDay` to the day before the next one. */
export function monthFor(iso: string, startDay: number): Period {
  const day = clampStartDay(startDay);
  const shift = dayOfMonth(iso) >= day ? 0 : -1;
  return { min: dayInMonth(iso, shift, day), max: addDays(dayInMonth(iso, shift + 1, day), -1) };
}

/** The budget month `count` months before `period`. */
export function monthsBefore(period: Period, count: number): Period {
  const day = dayOfMonth(period.min);
  return { min: dayInMonth(period.min, -count, day), max: addDays(dayInMonth(period.min, 1 - count, day), -1) };
}

/** The part of last month up to the same day, so a part month is compared with a part month. */
export function sameDaysLastMonth(period: Period, today: string): Period {
  const last = monthsBefore(period, 1);
  if (today >= period.max) return last;
  const upTo = addDays(last.min, daysBetween(period.min, today));
  return { min: last.min, max: upTo < last.max ? upTo : last.max };
}

/** Where a bill due on `dueDay` lands inside a budget month. */
export function dueDateIn(period: Period, dueDay: number) {
  const first = dayInMonth(period.min, 0, dueDay);
  return first >= period.min ? first : dayInMonth(period.min, 1, dueDay);
}

export function inPeriod(iso: string, p: Period) {
  return iso >= p.min && iso <= p.max;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortDate(iso: string) {
  return `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${dayOfMonth(iso)}`;
}

export function periodLabel(p: Period) {
  return `${shortDate(p.min)} to ${shortDate(p.max)}`;
}

export function monthName(p: Period) {
  return MONTHS[Number(p.min.slice(5, 7)) - 1];
}

export function friendlyDate(iso: string, today: string) {
  const gap = daysBetween(iso, today);
  if (gap === 0) return 'Today';
  if (gap === 1) return 'Yesterday';
  if (gap === -1) return 'Tomorrow';
  return iso.slice(0, 4) === today.slice(0, 4) ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`;
}

/** True only for a real calendar date written yyyy-mm-dd. */
export function isRealDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = parse(iso);
  return !Number.isNaN(d.getTime()) && toISO(d) === iso;
}

const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function longMonth(iso: string) {
  return `${LONG_MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

/** 0 for Sunday to 6 for Saturday. */
export function weekday(iso: string) {
  return parse(iso).getDay();
}
