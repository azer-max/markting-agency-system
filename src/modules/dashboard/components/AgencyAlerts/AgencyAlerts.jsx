import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertOctagon, AlertTriangle, CalendarOff, CheckCheck, ChevronRight, Clock, Flame, Receipt, TrendingDown, Users } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap, useInvoiceSummaries, useProjectHealthMap } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, hasLeaveConflicts, isLowMargin, isTaskOpen } from "@/services/engines";
import { formatMoney } from "@/utils/format";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import "./AgencyAlerts.css";

/** "What requires management attention right now?" — ranked, permission-filtered. */
export function AgencyAlerts({ limit = 8 }) {
  const { can } = usePermissions();
  const tasks = useCollection("tasks");
  const leave = useCollection("leaveRequests");
  const projects = useCollection("projects");
  const invoices = useCollection("invoices");
  const health = useProjectHealthMap();
  const capacity = useCapacityMap();
  const summaries = useInvoiceSummaries();
  const profit = useProjectProfitabilityMap();
  const { employee, client } = useLookups();
  const now = useNow();

  const alerts = useMemo(() => {
    const list = [];
    const open = tasks.filter(isTaskOpen);
    const emergencies = open.filter((t) => evaluateSla(t, now).state === "EMERGENCY" || t.isEmergency);
    emergencies.forEach((t) =>
      list.push({
        key: `em-${t.id}`,
        tone: "emergency",
        icon: Flame,
        title: `Emergency: ${t.title}`,
        detail: `${client.get(t.clientId)?.companyName} · ${t.assigneeId ? employee.get(t.assigneeId)?.name : "Unassigned"}`,
        to: `?task=${t.id}`,
        permission: P.TASKS_VIEW_ALL,
      }),
    );
    const overdue = open.filter((t) => evaluateSla(t, now).state === "OVERDUE");
    if (overdue.length)
      list.push({
        key: "overdue",
        tone: "danger",
        icon: Clock,
        title: `${overdue.length} overdue task${overdue.length > 1 ? "s" : ""}`,
        detail: overdue
          .slice(0, 2)
          .map((t) => t.title)
          .join(", "),
        to: "/tasks?view=overdue",
        permission: P.TASKS_VIEW_ALL,
      });

    projects.forEach((p) => {
      const h = health.get(p.id);
      if (h && (h.health === "BLOCKED" || h.health === "AT_RISK")) {
        list.push({
          key: `p-${p.id}`,
          tone: h.health === "BLOCKED" ? "orange" : "warning",
          icon: AlertTriangle,
          title: `${p.name} is ${h.health === "BLOCKED" ? "blocked" : "at risk"}`,
          detail: h.reasons.join(" · "),
          to: `/projects/${p.id}`,
          permission: P.PROJECTS_VIEW,
        });
      }
    });

    const overloaded = Array.from(capacity.values()).filter((s) => s.status === "OVERLOADED");
    if (overloaded.length)
      list.push({
        key: "overloaded",
        tone: "orange",
        icon: Users,
        title: `${overloaded.length} overloaded team member${overloaded.length > 1 ? "s" : ""}`,
        detail: overloaded.map((s) => employee.get(s.employeeId)?.name).join(", "),
        to: "/team?view=capacity",
        permission: P.CAPACITY_VIEW,
      });

    const pendingReview = open.filter((t) => t.approvalStatus === "PENDING_INTERNAL");
    if (pendingReview.length)
      list.push({
        key: "review",
        tone: "violet",
        icon: CheckCheck,
        title: `${pendingReview.length} deliverable${pendingReview.length > 1 ? "s" : ""} awaiting approval`,
        detail: pendingReview
          .slice(0, 2)
          .map((t) => t.title)
          .join(", "),
        to: "/approvals",
        permission: P.APPROVALS_REVIEW,
      });

    const overdueInvoices = invoices.filter((i) => summaries.get(i.id)?.status === "OVERDUE");
    if (overdueInvoices.length) {
      const total = overdueInvoices.reduce((acc, i) => acc + (summaries.get(i.id)?.balance ?? 0), 0);
      list.push({
        key: "inv",
        tone: "danger",
        icon: Receipt,
        title: `${formatMoney(total)} overdue`,
        detail: overdueInvoices.map((i) => client.get(i.clientId)?.companyName).join(", "),
        to: "/invoices?status=OVERDUE",
        permission: P.INVOICES_VIEW,
      });
    }

    leave
      .filter((l) => l.status === "PENDING")
      .forEach((l) =>
        list.push({
          key: `lv-${l.id}`,
          tone: hasLeaveConflicts(l.conflicts) ? "warning" : "info",
          icon: CalendarOff,
          title: `Leave request: ${employee.get(l.employeeId)?.name}`,
          detail: hasLeaveConflicts(l.conflicts) ? `${l.conflicts.deadlines} deadlines, ${l.conflicts.emergencyTasks} emergency in range` : `${l.startDate} → ${l.endDate}`,
          to: "/leave",
          permission: P.LEAVE_APPROVE,
        }),
      );

    projects
      .filter((p) => p.status === "ACTIVE" && profit.get(p.id) && isLowMargin(profit.get(p.id)))
      .forEach((p) =>
        list.push({
          key: `m-${p.id}`,
          tone: "warning",
          icon: TrendingDown,
          title: `Low margin: ${p.name}`,
          detail: `${Math.round(profit.get(p.id).marginPct)}% gross margin`,
          to: `/projects/${p.id}`,
          permission: P.FINANCE_PROFITABILITY,
        }),
      );

    return list.filter((a) => can(a.permission));
  }, [tasks, leave, projects, invoices, health, capacity, summaries, profit, employee, client, now, can]);

  return (
    <Panel title="Agency alerts" subtitle="What needs attention right now" icon={AlertOctagon} flush actions={<span className="agency-alerts__count">{alerts.length}</span>}>
      {alerts.length === 0 ? (
        <EmptyState compact title="All clear" description="No emergencies, blockers or overdue items." />
      ) : (
        <ul className="agency-alerts">
          {alerts.slice(0, limit).map((a) => (
            <li key={a.key}>
              <Link to={a.to} className="agency-alerts__item" data-tone={a.tone}>
                <span className="agency-alerts__icon">
                  <a.icon size={14} />
                </span>
                <span className="agency-alerts__text">
                  <strong className="truncate">{a.title}</strong>
                  <span className="truncate">{a.detail}</span>
                </span>
                <ChevronRight size={14} className="subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
