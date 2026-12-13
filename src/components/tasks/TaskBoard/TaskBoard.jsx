import { useMemo, useState } from "react";
import { BOARD_COLUMNS, TASK_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { sortByUrgency } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { indexTasks, isTaskLocked } from "@/services/engines";
import { changeStatus } from "@/services/task.service";
import { cx } from "@/utils/classNames";
import { TaskCard } from "../TaskCard/TaskCard";
import "./TaskBoard.css";

/** Kanban board; dragging a card between columns runs the status transition (with lock checks). */
export function TaskBoard({ tasks, onOpen }) {
  const user = useRequiredUser();
  const allTasks = useCollection("tasks");
  const comments = useCollection("taskComments");
  const files = useCollection("files");
  const now = useNow();
  const run = useAction();
  const [over, setOver] = useState(null);
  const index = useMemo(() => indexTasks(allTasks), [allTasks]);

  const columns = useMemo(
    () =>
      BOARD_COLUMNS.map((status) => ({
        status,
        tasks: sortByUrgency(
          tasks.filter((t) => t.status === status || (status === "COMPLETED" && t.status === "APPROVED")),
          now,
        ),
      })),
    [tasks, now],
  );

  const counts = useMemo(() => {
    const c = new Map();
    comments.forEach((cm) => c.set(cm.taskId, { comments: (c.get(cm.taskId)?.comments ?? 0) + 1, files: c.get(cm.taskId)?.files ?? 0 }));
    files.forEach((f) => f.taskId && c.set(f.taskId, { comments: c.get(f.taskId)?.comments ?? 0, files: (c.get(f.taskId)?.files ?? 0) + 1 }));
    return c;
  }, [comments, files]);

  return (
    <div className="task-board">
      {columns.map(({ status, tasks: columnTasks }) => (
        <section
          key={status}
          className={cx("task-board__column", over === status && "is-over")}
          aria-label={TASK_STATUSES[status].label}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(status);
          }}
          onDragLeave={() => setOver((s) => (s === status ? null : s))}
          onDrop={(e) => {
            e.preventDefault();
            setOver(null);
            const id = e.dataTransfer.getData("text/task-id");
            if (id) run(() => changeStatus(user.id, id, status));
          }}
        >
          <header className="task-board__header" data-tone={TASK_STATUSES[status].tone}>
            <span className="task-board__dot" />
            <span>{TASK_STATUSES[status].label}</span>
            <span className="task-board__count">{columnTasks.length}</span>
          </header>
          <div className="task-board__list">
            {columnTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                locked={isTaskLocked(task, index)}
                onOpen={onOpen}
                showStatus={false}
                draggable
                commentCount={counts.get(task.id)?.comments}
                fileCount={counts.get(task.id)?.files}
              />
            ))}
            {!columnTasks.length && <p className="task-board__empty">Drop tasks here</p>}
          </div>
        </section>
      ))}
    </div>
  );
}
