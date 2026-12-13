import { formatTime } from "@/utils/date";
import { cx } from "@/utils/classNames";

export function EventChip({ event, showTime = true, compact }) {
  return (
    <button
      type="button"
      className={cx("cal-event", compact && "cal-event--compact", event.emphasis && "cal-event--emphasis")}
      data-tone={event.tone}
      onClick={event.onSelect}
      title={`${event.title}${event.subtitle ? ` — ${event.subtitle}` : ""}`}
    >
      {showTime && !event.allDay && <span className="cal-event__time mono">{formatTime(event.start)}</span>}
      <span className="cal-event__title truncate">{event.title}</span>
      {!compact && event.subtitle && <span className="cal-event__subtitle truncate">{event.subtitle}</span>}
    </button>
  );
}
