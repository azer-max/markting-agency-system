import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PERMISSIONS as P } from "@/config/permissions";
import { TASK_TYPES } from "@/config/taskTypes";
import { usePermissions, useRequiredUser } from "./useCurrentUser";
import { sortByUrgency, useVisibleTasks } from "./useInsights";
import { useNow } from "./useNow";

/**
 * Tasks for a production workspace ("content" | "creative") plus the selected task (?item=).
 * Staff with agency-wide visibility can switch between their own queue and the whole team's.
 */
export function useWorkspace(workspace) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const visible = useVisibleTasks();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const canSeeTeam = can(P.TASKS_VIEW_ALL);
  const [scope, setScope] = useState(() => {
    const linked = visible.find((t) => t.id === params.get("item"));
    return canSeeTeam && linked && linked.assigneeId !== user.id ? "team" : "mine";
  });

  const tasks = useMemo(
    () => visible.filter((t) => TASK_TYPES[t.type].workspace === workspace && (scope === "team" && canSeeTeam ? true : t.assigneeId === user.id)),
    [visible, workspace, scope, canSeeTeam, user.id],
  );

  const selectedId = params.get("item");
  const selected = tasks.find((t) => t.id === selectedId) ?? sortByUrgency(tasks.filter((t) => t.status !== "COMPLETED" && t.status !== "CANCELLED"), now)[0] ?? null;
  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set("item", id);
    setParams(next, { replace: true });
  };

  return { tasks, selected, select, scope, setScope, canSeeTeam };
}
