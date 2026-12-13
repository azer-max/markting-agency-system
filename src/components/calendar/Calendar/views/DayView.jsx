import { useMemo } from "react";
import { HOUR, isSameDay, toDate, toDayKey } from "@/utils/date";
import { EventChip } from "./EventChip";

const START_HOUR = 7;
const END_HOUR = 22;
const ROW = 44;

/** Hour grid with absolutely positioned events; point events (deadlines) get a 30-min slot. */
export function DayView({ events, day }) {
  const list = useMemo(() => events.filter((e) => toDayKey(e.start) === toDayKey(day)), [events, day]);
  const allDay = list.filter((e) => e.allDay);
  const timed = list.filter((e) => !e.allDay);
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  const lanes = useMemo(() => {
    const ends = [];
    return timed.map((e) => {
      const s = toDate(e.start).getTime();
      const end = e.end ? toDate(e.end).getTime() : s + HOUR / 2;
      let lane = ends.findIndex((x) => x <= s);
      if (lane === -1) lane = ends.length;
      ends[lane] = end;
      return { e, s, end, lane };
    });
  }, [timed]);
  const laneCount = Math.max(1, ...lanes.map((l) => l.lane + 1));

  const now = new Date();
  const nowTop = isSameDay(now, day) ? (now.getHours() + now.getMinutes() / 60 - START_HOUR) * ROW : null;

  return (
    <div className="cal-day">
      {allDay.length > 0 && (
        <div className="cal-day__allday">
          <span className="cal-day__allday-label">All day</span>
          {allDay.map((e) => (
            <EventChip key={e.id} event={e} showTime={false} />
          ))}
        </div>
      )}
      <div className="cal-day__grid" style={{ height: hours.length * ROW }}>
        {hours.map((h, i) => (
          <div key={h} className="cal-day__hour" style={{ top: i * ROW }}>
            <span className="cal-day__hour-label mono">{`${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`}</span>
          </div>
        ))}
        {nowTop !== null && nowTop >= 0 && <div className="cal-day__now" style={{ top: nowTop }} aria-hidden />}
        {lanes.map(({ e, s, end, lane }) => {
          const startH = new Date(s).getHours() + new Date(s).getMinutes() / 60;
          const top = Math.max(0, (startH - START_HOUR) * ROW);
          const height = Math.max(22, ((end - s) / HOUR) * ROW - 2);
          return (
            <div
              key={e.id}
              className="cal-day__slot"
              style={{ top, height, left: `calc(56px + (100% - 60px) * ${lane / laneCount})`, width: `calc((100% - 60px) / ${laneCount} - 4px)` }}
            >
              <EventChip event={e} />
            </div>
          );
        })}
      </div>
      {!list.length && <p className="cal-day__empty subtle">Nothing scheduled for this day.</p>}
    </div>
  );
}
