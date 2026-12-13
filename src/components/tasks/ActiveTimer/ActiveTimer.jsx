import { useMemo } from "react";
import { Square } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { useSecondTicker } from "@/hooks/useNow";
import { stopTimer } from "@/services/task.service";
import "./ActiveTimer.css";

export const formatElapsed = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function RunningClock({ startedAt }) {
  const now = useSecondTicker();
  return <span className="active-timer__clock mono">{formatElapsed(now.getTime() - new Date(startedAt).getTime())}</span>;
}

/** Header pill for the signed-in user's running time entry (synced via the store). */
export function ActiveTimer() {
  const user = useRequiredUser();
  const entries = useCollection("timeEntries");
  const tasks = useCollection("tasks");
  const run = useAction();
  const { open } = useTaskDrawer();
  const active = useMemo(() => entries.find((e) => e.employeeId === user.id && !e.endedAt), [entries, user.id]);
  if (!active) return null;
  const task = tasks.find((t) => t.id === active.taskId);

  return (
    <div className="active-timer" role="timer" aria-label="Running timer">
      <span className="active-timer__dot" aria-hidden />
      <button type="button" className="active-timer__task truncate" onClick={() => task && open(task.id)}>
        {task?.title ?? "Timer"}
      </button>
      <RunningClock startedAt={active.startedAt} />
      <button type="button" className="active-timer__stop" aria-label="Stop timer" onClick={() => run(() => stopTimer(user.id), "Time logged")}>
        <Square size={11} />
      </button>
    </div>
  );
}
