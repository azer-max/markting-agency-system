import { useMemo } from "react";
import { addDays, formatWeekday, isSameDay, startOfWeek, toDayKey } from "@/utils/date";
import { cx } from "@/utils/classNames";
import { EventChip } from "./EventChip";

const MAX_VISIBLE = 3;

export function MonthView({ events, month, onPickDay }) {
  const days = useMemo(() => {
    const first = startOfWeek(month);
    return Array.from({ length: 42 }, (_, i) => addDays(first, i));
  }, [month]);

  const byDay = useMemo(() => {
    const map = new Map();
    events.forEach((e) => map.set(toDayKey(e.start), [...(map.get(toDayKey(e.start)) ?? []), e]));
    return map;
  }, [events]);

  const today = new Date();

  return (
    <div className="cal-month" role="grid" aria-label="Month">
      {days.slice(0, 7).map((d) => (
        <div key={`h-${d.toISOString()}`} className="cal-month__weekday" role="columnheader">
          {formatWeekday(d)}
        </div>
      ))}
      {days.map((d) => {
        const list = byDay.get(toDayKey(d)) ?? [];
        return (
          <div key={d.toISOString()} role="gridcell" className={cx("cal-month__cell", d.getMonth() !== month.getMonth() && "is-outside", isSameDay(d, today) && "is-today")}>
            <button type="button" className="cal-month__date" onClick={() => onPickDay(d)} aria-label={`Open ${d.toDateString()}`}>
              {d.getDate()}
            </button>
            <div className="cal-month__events">
              {list.slice(0, MAX_VISIBLE).map((e) => (
                <EventChip key={e.id} event={e} compact />
              ))}
              {list.length > MAX_VISIBLE && (
                <button type="button" className="cal-month__more" onClick={() => onPickDay(d)}>
                  +{list.length - MAX_VISIBLE} more
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
