import { Pause, Play, Timer } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { startTimer, stopTimer } from "@/services/task.service";
import { formatDateTime, formatHours } from "@/utils/date";
import { RunningClock } from "@/components/tasks/ActiveTimer/ActiveTimer";
import { Button } from "@/components/ui/Button/Button";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import "./TimeTracker.css";

/** Timer + estimate vs actual for the current task. Running timers sync across tabs via the store. */
export function TimeTracker({ task }) {
  const user = useRequiredUser();
  const run = useAction();
  const entries = useCollection("timeEntries").filter((e) => e.taskId === task.id);
  const running = entries.find((e) => e.employeeId === user.id && !e.endedAt);
  const recent = entries.filter((e) => e.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 4);
  const ratio = task.estimatedHours ? task.actualHours / task.estimatedHours : 0;
  const isMine = task.assigneeId === user.id;

  return (
    <Panel title="Timer" icon={Timer}>
      <div className="time-tracker">
        <div className="time-tracker__clock">
          {running ? <RunningClock startedAt={running.startedAt} /> : <span className="mono subtle">0:00:00</span>}
          {isMine &&
            (running ? (
              <Button size="sm" variant="secondary" icon={Pause} onClick={() => run(() => stopTimer(user.id), "Time logged")}>
                Stop
              </Button>
            ) : (
              <Button size="sm" variant="primary" icon={Play} onClick={() => run(() => startTimer(user.id, task.id), "Timer started")}>
                Start
              </Button>
            ))}
        </div>
        <div className="time-tracker__budget">
          <span className="subtle">
            {formatHours(task.actualHours)} of {formatHours(task.estimatedHours)} estimated
          </span>
          <ProgressBar value={ratio} tone={ratio > 1 ? "danger" : ratio > 0.8 ? "warning" : "success"} size="sm" />
        </div>
        {recent.length > 0 && (
          <ul className="time-tracker__entries">
            {recent.map((e) => (
              <li key={e.id}>
                <span>{formatDateTime(e.startedAt)}</span>
                <span className="mono">{formatHours(e.hours)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
