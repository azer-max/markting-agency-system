import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatMonth, formatShortDate, startOfMonth, startOfWeek, toDate } from "@/utils/date";
import { Button, IconButton } from "@/components/ui/Button/Button";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { DayView } from "./views/DayView";
import { MonthView } from "./views/MonthView";
import { TimelineView } from "./views/TimelineView";
import { WeekView } from "./views/WeekView";
import "./Calendar.css";

const STEP = {
  month: (d, dir) => new Date(d.getFullYear(), d.getMonth() + dir, 1),
  week: (d, dir) => addDays(d, 7 * dir),
  day: (d, dir) => addDays(d, dir),
  timeline: (d, dir) => addDays(d, 14 * dir),
};

/** Month / Week / Day / Timeline calendar used by the content and team calendars. */
export function Calendar({ events, view, onViewChange, date, onDateChange, views = ["month", "week", "day", "timeline"], toolbar }) {
  const sorted = useMemo(() => [...events].sort((a, b) => a.start.localeCompare(b.start)), [events]);

  const label =
    view === "month"
      ? formatMonth(date)
      : view === "day"
        ? toDate(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
        : view === "week"
          ? `${formatShortDate(startOfWeek(date))} – ${formatShortDate(addDays(startOfWeek(date), 6))}`
          : `${formatShortDate(startOfWeek(date))} – ${formatShortDate(addDays(startOfWeek(date), 20))}`;

  return (
    <div className="calendar">
      <div className="calendar__toolbar">
        <div className="calendar__nav">
          <IconButton icon={ChevronLeft} label="Previous" size="sm" onClick={() => onDateChange(STEP[view](date, -1))} />
          <IconButton icon={ChevronRight} label="Next" size="sm" onClick={() => onDateChange(STEP[view](date, 1))} />
          <Button size="sm" variant="ghost" onClick={() => onDateChange(new Date())}>
            Today
          </Button>
          <h2 className="calendar__label">{label}</h2>
        </div>
        <div className="calendar__controls">
          {toolbar}
          <Tabs variant="segmented" value={view} onChange={onViewChange} ariaLabel="Calendar view" items={views.map((v) => ({ key: v, label: v[0].toUpperCase() + v.slice(1) }))} />
        </div>
      </div>
      {view === "month" && <MonthView events={sorted} month={startOfMonth(date)} onPickDay={(d) => (onDateChange(d), onViewChange("day"))} />}
      {view === "week" && <WeekView events={sorted} weekStart={startOfWeek(date)} />}
      {view === "day" && <DayView events={sorted} day={date} />}
      {view === "timeline" && <TimelineView events={sorted} start={startOfWeek(date)} days={21} />}
    </div>
  );
}
