import { useMemo } from "react";
import { clientProfitability, collectedRevenue, employeePerformance, invoicedRevenue, monthlyRecurringRevenue, projectProfitability, receivablesAging } from "@/services/engines";
import { DAY, toDate } from "@/utils/date";
import { useCollection } from "./useData";
import { useNow } from "./useNow";

const monthStart = (d, offset = 0) => new Date(d.getFullYear(), d.getMonth() + offset, 1);

export function useProjectProfitabilityMap() {
  const projects = useCollection("projects");
  const employees = useCollection("employees");
  const timeEntries = useCollection("timeEntries");
  const expenses = useCollection("expenses");
  return useMemo(() => new Map(projects.map((p) => [p.id, projectProfitability(p, { employees, timeEntries, expenses })])), [projects, employees, timeEntries, expenses]);
}

export function useClientProfitabilityMap(windowDays = 90) {
  const clients = useCollection("clients");
  const projects = useCollection("projects");
  const invoices = useCollection("invoices");
  const employees = useCollection("employees");
  const timeEntries = useCollection("timeEntries");
  const expenses = useCollection("expenses");
  const now = useNow();
  const day = now.toDateString();
  return useMemo(
    () => new Map(clients.map((c) => [c.id, clientProfitability(c, { employees, timeEntries, expenses, invoices, projects }, new Date(), windowDays)])),
    // Recomputed per calendar day, not on every clock tick.
    [clients, projects, invoices, employees, timeEntries, expenses, windowDays, day],
  );
}

export function usePerformanceMap() {
  const employees = useCollection("employees");
  const tasks = useCollection("tasks");
  const timeEntries = useCollection("timeEntries");
  const now = useNow();
  return useMemo(
    () => new Map(employees.filter((e) => e.role !== "OWNER").map((e) => [e.id, employeePerformance(e, tasks, timeEntries, now)])),
    [employees, tasks, timeEntries, now],
  );
}

/** Agency-level financial picture used by the executive dashboard and analytics. */
export function useAgencyFinancials() {
  const clients = useCollection("clients");
  const invoices = useCollection("invoices");
  const payments = useCollection("payments");
  const expenses = useCollection("expenses");
  const employees = useCollection("employees");
  const clientProfit = useClientProfitabilityMap();
  const now = useNow();

  return useMemo(() => {
    const thisMonth = monthStart(now);
    const nextMonth = monthStart(now, 1);
    const approvedExpenses = expenses.filter((e) => e.status === "APPROVED");
    const monthly = Array.from({ length: 6 }, (_, i) => {
      const from = monthStart(now, i - 5);
      const to = monthStart(now, i - 4);
      return {
        label: from.toLocaleDateString("en-GB", { month: "short" }),
        invoiced: invoicedRevenue(invoices, from, to),
        collected: collectedRevenue(payments, from, to),
        expenses: approvedExpenses.filter((e) => toDate(e.date) >= from && toDate(e.date) < to).reduce((acc, e) => acc + e.amount, 0),
      };
    });

    const window = now.getTime() - 90 * DAY;
    const revenue90 = Array.from(clientProfit.values()).reduce((acc, r) => acc + r.revenue, 0);
    const deliveryCost90 = Array.from(clientProfit.values()).reduce((acc, r) => acc + r.totalCost, 0);
    const grossProfit90 = revenue90 - deliveryCost90;
    const payroll90 = employees.filter((e) => e.status !== "INACTIVE").reduce((acc, e) => acc + e.salary, 0) * 3;
    const overhead90 = approvedExpenses.filter((e) => !e.clientId && toDate(e.date).getTime() >= window).reduce((acc, e) => acc + e.amount, 0);
    const directExpenses90 = approvedExpenses.filter((e) => e.clientId && toDate(e.date).getTime() >= window).reduce((acc, e) => acc + e.amount, 0);
    const netProfit90 = revenue90 - payroll90 - overhead90 - directExpenses90;

    return {
      mrr: monthlyRecurringRevenue(clients),
      revenueThisMonth: invoicedRevenue(invoices, thisMonth, nextMonth),
      collectedThisMonth: collectedRevenue(payments, thisMonth, nextMonth),
      receivables: receivablesAging(invoices, payments, now),
      monthly,
      revenue90,
      grossProfit90,
      grossMarginPct: revenue90 ? (grossProfit90 / revenue90) * 100 : 0,
      netProfit90,
      netMarginPct: revenue90 ? (netProfit90 / revenue90) * 100 : 0,
      monthlyPayroll: payroll90 / 3,
    };
  }, [clients, invoices, payments, expenses, employees, clientProfit, now]);
}
