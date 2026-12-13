import { useMemo } from "react";
import { Bot } from "lucide-react";
import { useLookups } from "@/hooks/useData";
import { formatTime, formatWeekday, formatShortDate, isSameDay, toDayKey } from "@/utils/date";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { EmptyState } from "@/components/ui/States/States";
import "./ActivityTimeline.css";

const ACTION_TONE = {
  emergency: "emergency",
  overdue: "danger",
  revision: "warning",
  rejected: "danger",
  approved: "success",
  completed: "success",
  paid: "success",
  reconciled: "success",
  recalculated: "info",
};

const toneFor = (action) => Object.entries(ACTION_TONE).find(([k]) => action.includes(k))?.[1] ?? "neutral";

/** Immutable audit trail rendered as a day-grouped vertical timeline. */
export function ActivityTimeline({ logs, limit, emptyTitle = "No activity yet" }) {
  const { employee } = useLookups();
  const groups = useMemo(() => {
    const sorted = [...logs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
    const map = new Map();
    sorted.forEach((log) => map.set(toDayKey(log.createdAt), [...(map.get(toDayKey(log.createdAt)) ?? []), log]));
    return Array.from(map.entries());
  }, [logs, limit]);

  if (!groups.length) return <EmptyState compact title={emptyTitle} />;
  const today = new Date();

  return (
    <div className="timeline">
      {groups.map(([day, items]) => (
        <section key={day} className="timeline__day">
          <h3 className="timeline__date">{isSameDay(day, today) ? "Today" : `${formatWeekday(items[0].createdAt)} ${formatShortDate(items[0].createdAt)}`}</h3>
          <ol className="timeline__list">
            {items.map((log) => {
              const actor = log.actorId ? employee.get(log.actorId) : null;
              return (
                <li key={log.id} className="timeline__item" data-tone={toneFor(log.action)}>
                  <span className="timeline__time mono">{formatTime(log.createdAt)}</span>
                  <span className="timeline__node" aria-hidden />
                  <span className="timeline__actor">
                    {actor ? (
                      <Avatar id={actor.id} name={actor.name} size="xs" />
                    ) : (
                      <span className="timeline__system" title="System">
                        <Bot size={12} />
                      </span>
                    )}
                  </span>
                  <span className="timeline__summary">{log.summary}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
