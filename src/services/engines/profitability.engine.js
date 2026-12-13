import { SYSTEM_CONFIG } from "@/config/system";
import { DAY, toDate } from "@/utils/date";
import { netRevenue } from "./finance.engine";

/** Fully loaded hourly cost of an employee. */
export function employeeHourlyCost(employee) {
  const { workingDaysPerMonth } = SYSTEM_CONFIG.payroll;
  const { productiveHoursPerDay, loadedCostMultiplier } = SYSTEM_CONFIG.finance;
  return (employee.salary / (workingDaysPerMonth * productiveHoursPerDay)) * loadedCostMultiplier;
}

export function computeProfitability(revenue, employeeCost, directExpenses, hours) {
  const totalCost = employeeCost + directExpenses;
  const grossProfit = revenue - totalCost;
  return {
    revenue,
    employeeCost,
    directExpenses,
    totalCost,
    grossProfit,
    marginPct: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
    hours,
  };
}

function laborCost(entries, employees) {
  const byId = new Map(employees.map((e) => [e.id, e]));
  let cost = 0;
  let hours = 0;
  for (const entry of entries) {
    const emp = byId.get(entry.employeeId);
    if (!emp) continue;
    cost += entry.hours * employeeHourlyCost(emp);
    hours += entry.hours;
  }
  return { cost, hours };
}

const approvedExpenses = (expenses) => expenses.filter((e) => e.status === "APPROVED" && !e.deletedAt);

/** Revenue − Employee cost − Direct expenses = Gross profit. */
export function projectProfitability(project, inputs) {
  const labor = laborCost(
    inputs.timeEntries.filter((t) => t.projectId === project.id && !t.deletedAt),
    inputs.employees,
  );
  const direct = approvedExpenses(inputs.expenses)
    .filter((e) => e.projectId === project.id)
    .reduce((acc, e) => acc + e.amount, 0);
  return computeProfitability(project.revenue, labor.cost, direct, labor.hours);
}

/** Client profitability over a trailing window, based on invoiced revenue. */
export function clientProfitability(client, inputs, now, windowDays = 90) {
  const from = now.getTime() - windowDays * DAY;
  const projectIds = new Set(inputs.projects.filter((p) => p.clientId === client.id).map((p) => p.id));
  const revenue = inputs.invoices
    .filter((i) => i.clientId === client.id && i.status !== "DRAFT" && i.status !== "CANCELLED" && toDate(i.issueDate).getTime() >= from)
    .reduce((acc, i) => acc + netRevenue(i.items), 0);
  const labor = laborCost(
    inputs.timeEntries.filter((t) => t.projectId && projectIds.has(t.projectId) && toDate(t.startedAt).getTime() >= from),
    inputs.employees,
  );
  const direct = approvedExpenses(inputs.expenses)
    .filter((e) => e.clientId === client.id && toDate(e.date).getTime() >= from)
    .reduce((acc, e) => acc + e.amount, 0);
  return computeProfitability(revenue, labor.cost, direct, labor.hours);
}

/** Labor cost and hours attributable to an employee over a window. */
export function employeeCostSummary(employeeId, inputs, now, windowDays = 30) {
  const from = now.getTime() - windowDays * DAY;
  const entries = inputs.timeEntries.filter((t) => t.employeeId === employeeId && toDate(t.startedAt).getTime() >= from);
  return laborCost(entries, inputs.employees);
}

export const isLowMargin = (r) => r.revenue > 0 && r.marginPct < SYSTEM_CONFIG.finance.lowMarginThresholdPct;
