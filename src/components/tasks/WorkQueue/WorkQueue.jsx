import { useMemo, useState } from "react";
import { Lock, Pin, Siren } from "lucide-react";
import { TASK_TYPES } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { QUEUE_TABS, useWorkQueue } from "@/hooks/useWorkQueue";
import { indexTasks, isTaskLocked } from "@/services/engines";
import { cx } from "@/utils/classNames";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { PriorityBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Select } from "@/components/ui/Field/Field";
import { EmptyState } from "@/components/ui/States/States";
import "./WorkQueue.css";

/** Selectable queue (Today / Priority / Upcoming / Waiting / Revision / Completed) for workspaces. */
export function WorkQueue({ tasks, selectedId, onSelect, title = "My queue" }) {
  const allTasks = useCollection("tasks");
  const { client } = useLookups();
  const q = useWorkQueue(tasks);
  const [tab, setTab] = useState("queue");
  const index = useMemo(() => indexTasks(allTasks), [allTasks]);
  const list = q[tab];

  return (
    <section className="work-queue" aria-label={title}>
      <header className="work-queue__head">
        <h2>{title}</h2>
        <Select value={tab} onChange={(e) => setTab(e.target.value)} aria-label="Queue filter">
          {QUEUE_TABS.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label} ({q[t.key].length})
            </option>
          ))}
        </Select>
      </header>
      {list.length === 0 ? (
        <EmptyState compact title={tab === "today" ? "Nothing due today" : "Nothing here"} />
      ) : (
        <ul className="work-queue__list">
          {list.map((t) => {
            const locked = isTaskLocked(t, index);
            return (
              <li key={t.id}>
                <button
                  type="button"
                  className={cx("work-queue__item", t.id === selectedId && "is-selected", t.isEmergency && "is-emergency")}
                  onClick={() => onSelect(t.id)}
                  aria-current={t.id === selectedId}
                >
                  <span className="work-queue__top">
                    <span className="mono subtle">{t.code}</span>
                    {t.isEmergency && <Siren size={12} className="text-emergency" aria-label="Emergency" />}
                    {t.pinned && <Pin size={11} aria-label="Pinned" />}
                    {locked && <Lock size={11} aria-label="Locked by dependency" />}
                    <span className="work-queue__spacer" />
                    <PriorityBadge priority={t.priority} compact />
                  </span>
                  <span className="work-queue__title">{t.title}</span>
                  <span className="work-queue__meta">
                    <span className="truncate">
                      {client.get(t.clientId)?.companyName} · {TASK_TYPES[t.type].label}
                    </span>
                    <DeadlineIndicator task={t} locked={locked} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
