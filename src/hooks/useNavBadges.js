import { useMemo } from "react";
import { PERMISSIONS as P } from "@/config/permissions";
import { isTaskOpen } from "@/services/engines";
import { useCollection } from "./useData";
import { usePermissions } from "./useCurrentUser";
import { useInvoiceSummaries } from "./useInsights";

/** Counts shown next to navigation items for the signed-in user. */
export function useNavBadges() {
  const { user, can } = usePermissions();
  const tasks = useCollection("tasks");
  const notifications = useCollection("notifications");
  const leaveRequests = useCollection("leaveRequests");
  const invoiceSummaries = useInvoiceSummaries();

  return useMemo(() => {
    if (!user) return { tasks: 0, approvals: 0, notifications: 0, leave: 0, invoices: 0 };
    return {
      tasks: tasks.filter((t) => t.assigneeId === user.id && isTaskOpen(t) && t.status !== "BACKLOG").length,
      approvals: tasks.filter((t) => t.status === "IN_REVIEW" && t.approvalStatus === "PENDING_INTERNAL" && (t.reviewerId === user.id || can(P.TASKS_VIEW_ALL))).length,
      notifications: notifications.filter((n) => n.recipientId === user.id && !n.readAt).length,
      leave: can(P.LEAVE_APPROVE) ? leaveRequests.filter((l) => l.status === "PENDING").length : 0,
      invoices: can(P.INVOICES_MANAGE) ? Array.from(invoiceSummaries.values()).filter((s) => s.status === "OVERDUE").length : 0,
    };
  }, [user, can, tasks, notifications, leaveRequests, invoiceSummaries]);
}
