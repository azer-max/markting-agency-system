import { PERMISSIONS as P } from "@/config/permissions";
import { PLATFORMS } from "@/config/taskTypes";
import { PRIORITIES, PRIORITY_ORDER } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useTaskDrawer } from "@/hooks/useInsights";
import { assignTask, setPriority } from "@/services/task.service";
import { formatDateTime, formatHours } from "@/utils/date";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { SLAIndicator } from "@/components/indicators/SLAIndicator/SLAIndicator";
import { Select } from "@/components/ui/Field/Field";
import { DefinitionList } from "@/components/ui/Panel/Panel";
import { TaskBrief } from "../../../TaskBrief/TaskBrief";
import { TaskChecklist } from "../../../TaskChecklist/TaskChecklist";
import { AssigneePicker } from "../../../AssigneePicker/AssigneePicker";
import { DependencyChain } from "../../../DependencyChain/DependencyChain";
import "./TaskOverview.css";

export function TaskOverview({ task }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const { open } = useTaskDrawer();
  const { employee } = useLookups();
  const canEdit = task.assigneeId === user.id || task.reviewerId === user.id || can(P.TASKS_MANAGE);

  return (
    <div className="task-overview">
      <section className="task-overview__section">
        <DefinitionList
          columns={2}
          items={[
            {
              label: "Assignee",
              value: can(P.TASKS_ASSIGN) ? (
                <AssigneePicker value={task.assigneeId} onChange={(id) => run(() => assignTask(user.id, task.id, id), "Assignment updated")} />
              ) : (
                (task.assigneeId && employee.get(task.assigneeId)?.name) || "Unassigned"
              ),
            },
            {
              label: "Priority",
              value: canEdit ? (
                <Select aria-label="Priority" value={task.priority} onChange={(e) => run(() => setPriority(user.id, task.id, e.target.value))}>
                  {PRIORITY_ORDER.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITIES[p].label}
                    </option>
                  ))}
                </Select>
              ) : (
                PRIORITIES[task.priority].label
              ),
            },
            { label: "Deadline", value: <DeadlineIndicator task={task} /> },
            { label: "SLA", value: <SLAIndicator task={task} /> },
            { label: "Planned due", value: formatDateTime(task.plannedDueAt) },
            { label: "Reviewer", value: (task.reviewerId && employee.get(task.reviewerId)?.name) || "—" },
            { label: "Estimate / actual", value: `${formatHours(task.estimatedHours)} / ${formatHours(task.actualHours)}` },
            { label: "Created by", value: employee.get(task.createdById)?.name ?? "—" },
            ...(task.startedAt ? [{ label: "Started", value: formatDateTime(task.startedAt) }] : []),
            ...(task.completedAt ? [{ label: "Completed", value: formatDateTime(task.completedAt) }] : []),
            ...(task.platform ? [{ label: "Platform", value: PLATFORMS[task.platform].label }] : []),
            ...(task.publishAt ? [{ label: "Publish", value: formatDateTime(task.publishAt) }] : []),
            ...(task.requiredSize ? [{ label: "Required size", value: task.requiredSize }] : []),
          ]}
        />
      </section>

      <TaskBrief task={task} />

      <TaskChecklist task={task} editable={canEdit} />

      <section className="task-overview__section">
        <h3 className="task-overview__heading">Dependency chain</h3>
        <DependencyChain task={task} onOpen={(t) => open(t.id)} />
      </section>
    </div>
  );
}
