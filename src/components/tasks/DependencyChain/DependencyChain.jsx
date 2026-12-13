import { useMemo } from "react";
import { ArrowDown, CheckCircle2, Circle, Lock, Timer } from "lucide-react";
import { TASK_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { useDeadlineProjections } from "@/hooks/useInsights";
import { getTaskChain, indexTasks, isTaskDone, isTaskLocked } from "@/services/engines";
import { formatDateTime, formatDuration, HOUR } from "@/utils/date";
import { cx } from "@/utils/classNames";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import "./DependencyChain.css";

/** Vertical chain (upstream → downstream) with handoff SLA and projected slip. */
export function DependencyChain({ task, onOpen }) {
  const tasks = useCollection("tasks");
  const projections = useDeadlineProjections();
  const { employee } = useLookups();
  const chain = useMemo(() => getTaskChain(task, tasks), [task, tasks]);
  const index = useMemo(() => indexTasks(tasks), [tasks]);

  if (chain.length <= 1) return <p className="subtle">This task has no dependencies.</p>;

  return (
    <ol className="dep-chain">
      {chain.map((t, i) => {
        const done = isTaskDone(t);
        const locked = isTaskLocked(t, index);
        const projection = projections.get(t.id);
        const slip = projection?.slipHours ?? 0;
        const late = t.completedAt && new Date(t.completedAt) > new Date(t.plannedDueAt);
        return (
          <li key={t.id} className={cx("dep-chain__step", t.id === task.id && "is-current", done && "is-done")}>
            {i > 0 && (
              <div className="dep-chain__handoff">
                <ArrowDown size={12} aria-hidden />
                <span>{t.dependsOn.length ? `${t.slaHours}h SLA from handoff` : ""}</span>
              </div>
            )}
            <button type="button" className="dep-chain__card" onClick={() => onOpen(t)}>
              <span className="dep-chain__icon">
                {done ? <CheckCircle2 size={15} /> : locked ? <Lock size={14} /> : t.status === "IN_PROGRESS" ? <Timer size={15} /> : <Circle size={15} />}
              </span>
              <span className="dep-chain__body">
                <span className="dep-chain__title">{t.title}</span>
                <span className="dep-chain__meta">
                  {TASK_TYPES[t.type].label} · {t.assigneeId ? employee.get(t.assigneeId)?.name : "Unassigned"}
                </span>
                <span className="dep-chain__meta">
                  {done ? (
                    <>
                      Completed {formatDateTime(t.completedAt)}
                      {late && <em className="dep-chain__late"> · {formatDuration(new Date(t.completedAt).getTime() - new Date(t.plannedDueAt).getTime())} late</em>}
                    </>
                  ) : (
                    <>
                      Due {formatDateTime(t.dueAt)}
                      {Math.abs(slip) >= 0.25 && (
                        <em className={slip > 0 ? "dep-chain__late" : "dep-chain__early"}>
                          {" "}
                          · projected {slip > 0 ? "+" : "−"}
                          {formatDuration(Math.abs(slip) * HOUR)} vs plan
                        </em>
                      )}
                    </>
                  )}
                </span>
              </span>
              <StatusBadge map={TASK_STATUSES} value={locked && !done ? "WAITING" : t.status} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
