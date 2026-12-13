import { useMemo } from "react";
import { CheckCircle2, Hourglass, ListOrdered, RotateCcw, Sun, CalendarClock } from "lucide-react";
import { isTaskDone, isTaskOpen } from "@/services/engines";
import { isSameDay } from "@/utils/date";
import { sortByUrgency } from "./useInsights";
import { useNow } from "./useNow";

/** Today's Work / Priority Queue / Upcoming / Waiting / Revision / Completed. */
export const QUEUE_TABS = [
  { key: "today", label: "Today's work", icon: Sun },
  { key: "queue", label: "Priority queue", icon: ListOrdered },
  { key: "upcoming", label: "Upcoming", icon: CalendarClock },
  { key: "waiting", label: "Waiting", icon: Hourglass },
  { key: "revision", label: "Revision", icon: RotateCcw },
  { key: "completed", label: "Completed", icon: CheckCircle2 },
];

export function buildWorkQueue(tasks, now) {
  const open = tasks.filter(isTaskOpen);
  const workable = open.filter((t) => t.status !== "IN_REVIEW");
  return {
    today: sortByUrgency(
      workable.filter((t) => isSameDay(t.dueAt, now) || new Date(t.dueAt) < now),
      now,
    ),
    queue: sortByUrgency(workable, now),
    upcoming: sortByUrgency(
      workable.filter((t) => new Date(t.dueAt) > now && !isSameDay(t.dueAt, now)),
      now,
    ),
    waiting: open.filter((t) => t.status === "IN_REVIEW" || t.status === "WAITING"),
    revision: sortByUrgency(
      open.filter((t) => t.status === "REVISION"),
      now,
    ),
    completed: tasks.filter(isTaskDone).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
  };
}

export function useWorkQueue(tasks) {
  const now = useNow();
  return useMemo(() => buildWorkQueue(tasks, now), [tasks, now]);
}
