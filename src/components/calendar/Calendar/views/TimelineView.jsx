import { useMemo } from "react";
import { addDays, DAY, isSameDay, isWorkingDay, startOfDay, toDate } from "@/utils/date";
import { cx } from "@/utils/classNames";

/** Gantt-style rows (grouped by `event.group`) across a horizontal day scale. */
export function TimelineView({ events, start, days }) {
  const from = startOfDay(start).getTime();
  const to = from + days * DAY;
  const scale = Array.from({ length: days }, (_, i) => addDays(start, i));
  const today = new Date();

  const rows = useMemo(() => {
    const map = new Map();
    events
      .filter((e) => toDate(e.end ?? e.start).getTime() >= from && toDate(e.start).getTime() < to)
      .forEach((e) => map.set(e.group ?? "Other", [...(map.get(e.group ?? "Other") ?? []), e]));
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [events, from, to]);

  const pct = (t) => ((Math.min(Math.max(t, from), to) - from) / (to - from)) * 100;

  return (
    <div className="cal-timeline" style={{ ["--days"]: days }}>
      <div className="cal-timeline__scale">
        <span className="cal-timeline__corner" />
        <div className="cal-timeline__days">
          {scale.map((d) => (
            <span key={d.toISOString()} className={cx("cal-timeline__day", isSameDay(d, today) && "is-today", !isWorkingDay(d) && "is-weekend")}>
              {d.getDate()}
            </span>
          ))}
        </div>
      </div>
      {rows.length === 0 && <p className="subtle cal-timeline__empty">No scheduled items in this range.</p>}
      {rows.map(([group, list]) => (
        <div key={group} className="cal-timeline__row">
          <span className="cal-timeline__group truncate" title={group}>
            {group}
          </span>
          <div className="cal-timeline__track">
            {list.map((e) => {
              const s = toDate(e.start).getTime();
              const end = e.end ? toDate(e.end).getTime() : s + DAY / 3;
              const left = pct(s);
              const width = Math.max(pct(end) - left, 100 / days / 2.5);
              return (
                <button
                  key={e.id}
                  type="button"
                  className={cx("cal-timeline__bar", e.emphasis && "cal-event--emphasis")}
                  data-tone={e.tone}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  onClick={e.onSelect}
                  title={`${e.title}${e.subtitle ? ` — ${e.subtitle}` : ""}`}
                >
                  <span className="truncate">{e.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
