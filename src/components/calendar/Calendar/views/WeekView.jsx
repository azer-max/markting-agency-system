import { addDays, formatShortDate, formatWeekday, isSameDay, toDayKey } from "@/utils/date";
import { cx } from "@/utils/classNames";
import { EventChip } from "./EventChip";

export function WeekView({ events, weekStart }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();
  return (
    <div className="cal-week">
      {days.map((d) => {
        const list = events.filter((e) => toDayKey(e.start) === toDayKey(d));
        return (
          <section key={d.toISOString()} className={cx("cal-week__day", isSameDay(d, today) && "is-today")} aria-label={d.toDateString()}>
            <header className="cal-week__head">
              <span>{formatWeekday(d)}</span>
              <span className="subtle">{formatShortDate(d)}</span>
              <span className="cal-week__count">{list.length || ""}</span>
            </header>
            <div className="cal-week__list">
              {list.map((e) => (
                <EventChip key={e.id} event={e} />
              ))}
              {!list.length && <span className="cal-week__empty">—</span>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
