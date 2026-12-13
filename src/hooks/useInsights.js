import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { PERMISSIONS as P } from "@/config/permissions";
import { PRIORITY_WEIGHT } from "@/config/statuses";
import { assessProjectHealth, computeCapacity, deriveInvoiceStatus, documentTotals, evaluateSla, invoicePaid, projectDeadlines } from "@/services/engines";
import { useCollection } from "./useData";
import { usePermissions } from "./useCurrentUser";
import { useNow } from "./useNow";

export function useCapacityMap() {
  const employees = useCollection("employees");
  const tasks = useCollection("tasks");
  const meetings = useCollection("meetings");
  const leaveRequests = useCollection("leaveRequests");
  const holidays = useCollection("holidays");
  const now = useNow();
  return useMemo(
    () => new Map(employees.filter((e) => e.role !== "OWNER").map((e) => [e.id, computeCapacity(e, { tasks, meetings, leaveRequests, holidays }, now)])),
    [employees, tasks, meetings, leaveRequests, holidays, now],
  );
}

export function useProjectHealthMap() {
  const projects = useCollection("projects");
  const tasks = useCollection("tasks");
  const now = useNow();
  return useMemo(() => new Map(projects.map((p) => [p.id, assessProjectHealth(p, tasks, now)])), [projects, tasks, now]);
}

export function useDeadlineProjections() {
  const tasks = useCollection("tasks");
  const now = useNow();
  return useMemo(() => projectDeadlines(tasks, now), [tasks, now]);
}

/** Emergencies pinned first, then SLA urgency, priority and due date. */
export function sortByUrgency(tasks, now) {
  return [...tasks].sort((a, b) => {
    const pin = Number(b.pinned || b.isEmergency) - Number(a.pinned || a.isEmergency);
    if (pin) return pin;
    const sa = evaluateSla(a, now).remainingMs;
    const sb = evaluateSla(b, now).remainingMs;
    if (Math.abs(sa - sb) > 60_000) return sa - sb;
    return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  });
}

/** Data scoping: staff without tasks.view.all only see work they're involved in. */
export function useVisibleTasks() {
  const tasks = useCollection("tasks");
  const { user, can } = usePermissions();
  return useMemo(() => {
    if (!user) return [];
    if (can(P.TASKS_VIEW_ALL)) return tasks;
    return tasks.filter((t) => t.assigneeId === user.id || t.reviewerId === user.id || t.createdById === user.id);
  }, [tasks, user, can]);
}

export function useInvoiceSummaries() {
  const invoices = useCollection("invoices");
  const payments = useCollection("payments");
  const now = useNow();
  return useMemo(
    () =>
      new Map(
        invoices.map((invoice) => {
          const total = documentTotals(invoice.items).total;
          const paid = invoicePaid(invoice, payments);
          return [invoice.id, { total, paid, balance: Math.max(total - paid, 0), status: deriveInvoiceStatus(invoice, payments, now) }];
        }),
      ),
    [invoices, payments, now],
  );
}

/** Opens the global task drawer via the ?task= query parameter. */
export function useTaskDrawer() {
  const [params, setParams] = useSearchParams();
  const open = useCallback(
    (taskId) => {
      const next = new URLSearchParams(params);
      next.set("task", taskId);
      setParams(next);
    },
    [params, setParams],
  );
  const close = useCallback(() => {
    const next = new URLSearchParams(params);
    next.delete("task");
    setParams(next);
  }, [params, setParams]);
  return { taskId: params.get("task"), open, close };
}
