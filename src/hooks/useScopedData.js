import { useMemo } from "react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection } from "./useData";
import { usePermissions } from "./useCurrentUser";
import { useVisibleTasks } from "./useInsights";

/**
 * Client-level data scoping. Staff with agency-wide visibility see every client;
 * production staff only see clients they have assigned work or campaigns for.
 */
export function useVisibleClientIds() {
  const { user, can, canAny } = usePermissions();
  const tasks = useVisibleTasks();
  const campaigns = useCollection("campaigns");
  const projects = useCollection("projects");
  const wide = canAny([P.TASKS_VIEW_ALL, P.PROJECTS_VIEW, P.INVOICES_VIEW]);
  return useMemo(() => {
    if (wide) return "all";
    const ids = new Set();
    if (!user) return ids;
    tasks.forEach((t) => ids.add(t.clientId));
    campaigns.filter((c) => c.ownerId === user.id || c.teamIds.includes(user.id)).forEach((c) => ids.add(c.clientId));
    if (can(P.PROJECTS_VIEW)) projects.filter((p) => p.teamIds.includes(user.id)).forEach((p) => ids.add(p.clientId));
    return ids;
  }, [wide, user, tasks, campaigns, projects, can]);
}

const inScope = (scope, clientId) => scope === "all" || scope.has(clientId);

export function useVisibleClients() {
  const clients = useCollection("clients");
  const scope = useVisibleClientIds();
  return useMemo(() => clients.filter((c) => inScope(scope, c.id)), [clients, scope]);
}

export function useVisibleCampaigns() {
  const campaigns = useCollection("campaigns");
  const scope = useVisibleClientIds();
  return useMemo(() => campaigns.filter((c) => inScope(scope, c.clientId)), [campaigns, scope]);
}

export function useVisibleProjects() {
  const projects = useCollection("projects");
  const scope = useVisibleClientIds();
  return useMemo(() => projects.filter((p) => inScope(scope, p.clientId)), [projects, scope]);
}

/** Files are visible for in-scope clients; production staff only see files of their own tasks or brand assets. */
export function useVisibleFiles() {
  const files = useCollection("files");
  const tasks = useVisibleTasks();
  const scope = useVisibleClientIds();
  return useMemo(() => {
    if (scope === "all") return files;
    const taskIds = new Set(tasks.map((t) => t.id));
    return files.filter((f) => scope.has(f.clientId) && (f.taskId ? taskIds.has(f.taskId) : f.category === "BRAND" || f.category === "REFERENCE"));
  }, [files, tasks, scope]);
}

export const useIsClientVisible = (clientId) => {
  const scope = useVisibleClientIds();
  return Boolean(clientId) && inScope(scope, clientId);
};
