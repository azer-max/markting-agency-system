import { useMemo } from "react";
import { CONTENT_BLOCKS, CONTENT_BLOCK_LABELS, PLATFORMS } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { canEditTask } from "@/lib/auth/taskAccess";
import { getUpstream, indexTasks } from "@/services/engines";
import { formatDateTime } from "@/utils/date";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { SLAIndicator } from "@/components/indicators/SLAIndicator/SLAIndicator";
import { TaskBrief } from "@/components/tasks/TaskBrief/TaskBrief";
import { TaskChecklist } from "@/components/tasks/TaskChecklist/TaskChecklist";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./CurrentTask.css";

/** Everything a designer needs: specs, brief, brand, approved copy from upstream tasks, checklist. */
export function CurrentTask({ task }) {
  const tasks = useCollection("tasks");
  const files = useCollection("files");
  const { employee } = useLookups();
  const user = useRequiredUser();
  const { can } = usePermissions();

  const copy = useMemo(() => {
    const sources = [task, ...getUpstream(task, indexTasks(tasks))];
    return sources.flatMap((t) =>
      CONTENT_BLOCKS.filter((b) => t.content?.[b]).map((b) => ({ key: `${t.id}-${b}`, label: CONTENT_BLOCK_LABELS[b], from: t.id === task.id ? "This task" : t.code, text: t.content[b] })),
    );
  }, [task, tasks]);
  const assets = files.filter((f) => f.clientId === task.clientId && (f.category === "BRAND" || (f.taskId === task.id && f.category === "REFERENCE")));

  return (
    <div className="stack">
      <Panel title="Current task">
        <DefinitionList
          columns={3}
          items={[
            { label: "Required size", value: task.requiredSize || "—" },
            { label: "Platform", value: task.platform ? PLATFORMS[task.platform].label : "—" },
            { label: "Deadline", value: <DeadlineIndicator task={task} showDate /> },
            { label: "SLA", value: <SLAIndicator task={task} /> },
            { label: "Reviewer", value: (task.reviewerId && employee.get(task.reviewerId)?.name) || "—" },
            { label: "Publish", value: task.publishAt ? formatDateTime(task.publishAt) : "—" },
          ]}
        />
      </Panel>
      <Panel title="Brief, references & brand">
        <TaskBrief task={task} />
        {assets.length > 0 && (
          <p className="current-task__assets subtle">
            {assets.length} brand / reference asset{assets.length === 1 ? "" : "s"} available in the file workspace below.
          </p>
        )}
      </Panel>
      <Panel title="Copy" subtitle="Approved copy from this task and upstream copy tasks">
        {copy.length === 0 ? (
          <p className="subtle">No copy attached yet. It appears here once the copywriter saves it.</p>
        ) : (
          <div className="current-task__copy">
            {copy.map((c) => (
              <article key={c.key}>
                <header>
                  <strong>{c.label}</strong>
                  <span className="subtle mono">{c.from}</span>
                </header>
                <p>{c.text}</p>
              </article>
            ))}
          </div>
        )}
      </Panel>
      <Panel>
        <TaskChecklist task={task} editable={canEditTask(user, task, can)} />
      </Panel>
    </div>
  );
}
