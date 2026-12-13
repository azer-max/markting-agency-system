import { useMemo } from "react";
import { Siren } from "lucide-react";
import { useCollection } from "@/hooks/useData";
import { sortByUrgency, useTaskDrawer } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, indexTasks, isAttentionState, isTaskLocked, isTaskOpen } from "@/services/engines";
import { TaskCard } from "@/components/tasks/TaskCard/TaskCard";
import "./EmergencyRail.css";

/** Horizontal strip of emergency / critical / overdue work. Renders nothing when clear. */
export function EmergencyRail({ tasks, title = "Emergency rail" }) {
  const now = useNow();
  const all = useCollection("tasks");
  const { open } = useTaskDrawer();
  const index = useMemo(() => indexTasks(all), [all]);
  const urgent = useMemo(
    () =>
      sortByUrgency(
        tasks.filter((t) => isTaskOpen(t) && (t.isEmergency || isAttentionState(evaluateSla(t, now).state))),
        now,
      ),
    [tasks, now],
  );

  if (!urgent.length) return null;
  return (
    <section className="emergency-rail" aria-label={title}>
      <header className="emergency-rail__head">
        <Siren size={14} />
        <span>{title}</span>
        <span className="emergency-rail__count">{urgent.length}</span>
      </header>
      <div className="emergency-rail__track">
        {urgent.map((t) => (
          <div key={t.id} className="emergency-rail__item">
            <TaskCard task={t} locked={isTaskLocked(t, index)} onOpen={(task) => open(task.id)} />
          </div>
        ))}
      </div>
    </section>
  );
}
