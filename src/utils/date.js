import { SYSTEM_CONFIG } from "@/config/system";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const toDate = (value) => (value instanceof Date ? value : new Date(value));

export const addHours = (date, hours) => new Date(toDate(date).getTime() + hours * HOUR);
export const addMinutes = (date, minutes) => new Date(toDate(date).getTime() + minutes * MINUTE);
export const addDays = (date, days) => {
  const d = new Date(toDate(date));
  d.setDate(d.getDate() + days);
  return d;
};

export const startOfDay = (date) => {
  const d = new Date(toDate(date));
  d.setHours(0, 0, 0, 0);
  return d;
};
export const endOfDay = (date) => {
  const d = new Date(toDate(date));
  d.setHours(23, 59, 59, 999);
  return d;
};
export const startOfWeek = (date) => {
  const d = startOfDay(date);
  d.setDate(d.getDate() - d.getDay());
  return d;
};
export const startOfMonth = (date) => {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
};

export const isSameDay = (a, b) => toDayKey(a) === toDayKey(b);

/** Local YYYY-MM-DD key. */
export const toDayKey = (date) => {
  const d = toDate(date);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};
export const toPeriodKey = (date) => toDayKey(date).slice(0, 7);
export const fromDayKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const hoursBetween = (a, b) => (toDate(b).getTime() - toDate(a).getTime()) / HOUR;

export const rangesOverlap = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

export const isWorkingDay = (date) => SYSTEM_CONFIG.workingDays.includes(toDate(date).getDay());

/** Working days between today and the target (inclusive, min 1). */
export const workingDaysUntil = (from, to) => {
  let count = 0;
  const cursor = startOfDay(from);
  const end = startOfDay(to);
  while (cursor <= end) {
    if (isWorkingDay(cursor)) count++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(1, count);
};

export const eachDay = (start, end) => {
  const days = [];
  const cursor = startOfDay(start);
  while (cursor <= end) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
};

const hour12 = SYSTEM_CONFIG.timeFormat === "12h";

export const formatTime = (date) => toDate(date).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12 });

export const formatDate = (date) => {
  const d = toDate(date);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return SYSTEM_CONFIG.dateFormat.replace("DD", dd).replace("MM", mm).replace("YYYY", String(d.getFullYear()));
};

export const formatShortDate = (date) => toDate(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export const formatDateTime = (date) => `${formatShortDate(date)}, ${formatTime(date)}`;

export const formatWeekday = (date, style = "short") => toDate(date).toLocaleDateString("en-GB", { weekday: style });

export const formatMonth = (date) => toDate(date).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

/** "in 3h 20m", "45m ago", "2d" style relative durations. */
export const formatDuration = (ms) => {
  const abs = Math.abs(ms);
  const days = Math.floor(abs / DAY);
  const hours = Math.floor((abs % DAY) / HOUR);
  const minutes = Math.floor((abs % HOUR) / MINUTE);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${Math.max(minutes, 0)}m`;
};

export const formatRelative = (date, now = new Date()) => {
  const diff = toDate(date).getTime() - now.getTime();
  if (Math.abs(diff) < MINUTE) return "just now";
  return diff > 0 ? `in ${formatDuration(diff)}` : `${formatDuration(diff)} ago`;
};

export const formatHours = (hours) => `${Math.round(hours * 10) / 10}h`;

export const toInputDateTime = (date) => {
  const d = toDate(date);
  return `${toDayKey(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export const parseClock = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return { h, m };
};

export const atClock = (day, hhmm) => {
  const { h, m } = parseClock(hhmm);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
};
