import { RotateCcw } from "lucide-react";
import { TASK_TYPES } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { useNow } from "@/hooks/useNow";
import { cx } from "@/utils/classNames";
import { formatRelative } from "@/utils/date";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { EmptyState } from "@/components/ui/States/States";
import "@/components/tasks/WorkQueue/WorkQueue.css";
import "./ApprovalQueue.css";

export function ApprovalQueue({ tasks, selectedId, onSelect, emptyTitle }) {
  const { client, employee } = useLookups();
  const now = useNow();
  return (
    <section className="work-queue" aria-label="Review queue">
      {tasks.length === 0 ? (
        <EmptyState compact title={emptyTitle} />
      ) : (
        <ul className="work-queue__list">
          {tasks.map((t) => (
            <li key={t.id}>
              <button type="button" className={cx("work-queue__item", t.id === selectedId && "is-selected", t.isEmergency && "is-emergency")} onClick={() => onSelect(t.id)} aria-current={t.id === selectedId}>
                <span className="work-queue__top">
                  <span className="mono subtle">{t.code}</span>
                  {t.revisionCount > 0 && (
                    <span className="approval-queue__rev">
                      <RotateCcw size={10} /> #{t.revisionCount}
                    </span>
                  )}
                  <span className="subtle approval-queue__when">updated {formatRelative(t.updatedAt, now)}</span>
                </span>
                <span className="work-queue__title">{t.title}</span>
                <span className="work-queue__meta approval-queue__meta">
                  {t.assigneeId && <Avatar id={t.assigneeId} name={employee.get(t.assigneeId)?.name ?? "?"} size="xs" />}
                  <span className="truncate">
                    {client.get(t.clientId)?.companyName} · {TASK_TYPES[t.type].label}
                  </span>
                  <DeadlineIndicator task={t} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
