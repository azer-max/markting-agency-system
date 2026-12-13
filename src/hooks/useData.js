import { useMemo, useSyncExternalStore } from "react";
import { SYSTEM_CONFIG } from "@/config/system";
import { store } from "@/lib/db/store";

/** Subscribe to a slice of the database. Selector results must be referentially stable. */
export function useDb(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}

/** Tenant-scoped, non-deleted rows of a collection. */
export function useCollection(key) {
  const raw = useDb((db) => db[key]);
  return useMemo(() => raw.filter((row) => row.organizationId === SYSTEM_CONFIG.organizationId && !row.deletedAt), [raw]);
}

export function useEntity(key, id) {
  const rows = useCollection(key);
  return useMemo(() => (id ? rows.find((row) => row.id === id) : undefined), [rows, id]);
}

export function useActivityLogs() {
  const raw = useDb((db) => db.activityLogs);
  return useMemo(() => raw.filter((log) => log.organizationId === SYSTEM_CONFIG.organizationId), [raw]);
}

/** id → entity maps for rendering names without repeated lookups. */
export function useLookups() {
  const employees = useCollection("employees");
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const campaigns = useCollection("campaigns");
  return useMemo(
    () => ({
      employee: new Map(employees.map((e) => [e.id, e])),
      client: new Map(clients.map((c) => [c.id, c])),
      project: new Map(projects.map((p) => [p.id, p])),
      campaign: new Map(campaigns.map((c) => [c.id, c])),
    }),
    [employees, clients, projects, campaigns],
  );
}
