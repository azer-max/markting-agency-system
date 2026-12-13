import { useMemo } from "react";
import { Siren, UserRoundCheck } from "lucide-react";
import { CAPACITY_STATUSES, PROJECT_HEALTH } from "@/config/statuses";
import { PERMISSIONS as P } from "@/config/permissions";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useCapacityMap, useProjectHealthMap } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, isTaskOpen, suggestReassignment } from "@/services/engines";
import { assignTask } from "@/services/task.service";
import { formatHours, formatRelative } from "@/utils/date";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import "./TaskEmergencyBanner.css";

/** Emergency response panel: who was notified, conflicts, reassignment and project risk. */
export function TaskEmergencyBanner({ task }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const now = useNow();
  const employees = useCollection("employees");
  const tasks = useCollection("tasks");
  const capacity = useCapacityMap();
  const health = useProjectHealthMap();
  const { employee, client, project } = useLookups();

  const sla = evaluateSla(task, now);
  const active = task.isEmergency || sla.state === "EMERGENCY";

  const conflicts = useMemo(() => {
    if (!task.assigneeId) return [];
    const horizon = new Date(task.dueAt).getTime() + 24 * 3_600_000;
    return tasks.filter((t) => t.id !== task.id && t.assigneeId === task.assigneeId && isTaskOpen(t) && new Date(t.dueAt).getTime() <= horizon);
  }, [tasks, task]);

  const suggestions = useMemo(() => suggestReassignment(task, employees, capacity), [task, employees, capacity]);

  if (!active) return null;

  const assignee = task.assigneeId ? employee.get(task.assigneeId) : null;
  const am = client.get(task.clientId)?.accountManagerId;
  const pm = task.projectId ? project.get(task.projectId)?.projectManagerId : null;
  const notified = [task.assigneeId, am, pm].filter((id, i, arr) => Boolean(id) && arr.indexOf(id) === i);
  const projectRisk = task.projectId ? health.get(task.projectId) : undefined;
  const snap = task.assigneeId ? capacity.get(task.assigneeId) : undefined;

  return (
    <section className="emergency-banner" aria-label="Emergency" role="alert">
      <div className="emergency-banner__head">
        <Siren size={16} className="emergency-banner__icon" />
        <strong>EMERGENCY</strong>
        <span>{sla.remainingMs < 0 ? `Overdue ${formatRelative(task.dueAt, now)}` : `Due ${formatRelative(task.dueAt, now)}`}</span>
      </div>

      <dl className="emergency-banner__grid">
        <div>
          <dt>Notified</dt>
          <dd className="emergency-banner__people">
            {notified.map((id) => (
              <span key={id} title={employee.get(id)?.name}>
                <Avatar id={id} name={employee.get(id)?.name ?? "?"} size="xs" />
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt>Assignee load</dt>
          <dd>{assignee ? `${assignee.name.split(" ")[0]} · ${snap ? CAPACITY_STATUSES[snap.status].label : "—"}` : "Unassigned"}</dd>
        </div>
        <div>
          <dt>Conflicting work</dt>
          <dd>{conflicts.length ? `${conflicts.length} other task${conflicts.length > 1 ? "s" : ""} due in window` : "None"}</dd>
        </div>
        <div>
          <dt>Project risk</dt>
          <dd>{projectRisk ? PROJECT_HEALTH[projectRisk.health].label : "—"}</dd>
        </div>
      </dl>

      {conflicts.length > 0 && (
        <ul className="emergency-banner__conflicts">
          {conflicts.slice(0, 3).map((t) => (
            <li key={t.id}>
              <span className="mono subtle">{t.code}</span> {t.title} <span className="subtle">· due {formatRelative(t.dueAt, now)}</span>
            </li>
          ))}
        </ul>
      )}

      {can(P.TASKS_ASSIGN) && (
        <div className="emergency-banner__suggest">
          <span className="emergency-banner__label">Suggested reassignment</span>
          {suggestions.length === 0 && <span className="subtle">No same-role teammate has free capacity today.</span>}
          {suggestions.map((s) => {
            const e = employee.get(s.employeeId);
            if (!e) return null;
            return (
              <Button
                key={s.employeeId}
                size="sm"
                variant="secondary"
                icon={UserRoundCheck}
                onClick={() => run(() => assignTask(user.id, task.id, s.employeeId), `Reassigned to ${e.name}`)}
              >
                {e.name.split(" ")[0]} · {formatHours(s.availableHours)} free
              </Button>
            );
          })}
        </div>
      )}
    </section>
  );
}
