import { addDays, startOfWeek, toDate } from "./date";

/** Last `count` calendar months ending with the current one: [{ label, from, to }]. */
export function monthBuckets(now, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    return { label: from.toLocaleDateString("en-GB", { month: "short" }), from, to };
  });
}

/** Last `count` weeks ending with the current one. */
export function weekBuckets(now, count = 8) {
  const current = startOfWeek(now);
  return Array.from({ length: count }, (_, i) => {
    const from = addDays(current, -7 * (count - 1 - i));
    const to = addDays(from, 7);
    return { label: from.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), from, to };
  });
}

export const inBucket = (date, bucket) => {
  if (!date) return false;
  const d = toDate(date);
  return d >= bucket.from && d < bucket.to;
};
