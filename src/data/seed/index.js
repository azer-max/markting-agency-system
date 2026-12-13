import { DB_VERSION } from "@/lib/db/schema";
import { seedClients } from "./clients.seed";
import { seedFinance } from "./finance.seed";
import { createContext } from "./helpers";
import { seedPeople } from "./people.seed";
import { seedSchedule } from "./schedule.seed";
import { seedSystem } from "./system.seed";
import { seedTasks } from "./tasks.seed";

/** Demo dataset. All timestamps are relative to `now` so the demo is always "live". */
export function createSeed(now) {
  const ctx = createContext(now);
  const { departments, employees } = seedPeople(ctx);
  const { clients, projects, campaigns } = seedClients(ctx);
  const amByClient = Object.fromEntries(clients.map((c) => [c.id, c.accountManagerId]));
  const { tasks, taskComments, files, approvalEvents, revisions } = seedTasks(ctx, projects, amByClient);
  const schedule = seedSchedule(ctx, employees, tasks, projects);
  const finance = seedFinance(ctx, clients);
  const system = seedSystem(ctx);

  return {
    version: DB_VERSION,
    seededAt: now.toISOString(),
    departments,
    employees,
    clients,
    projects,
    campaigns,
    tasks,
    taskComments,
    files,
    approvalEvents,
    revisions,
    meetings: schedule.meetings,
    timeEntries: schedule.timeEntries,
    attendance: schedule.attendance,
    leaveRequests: schedule.leaveRequests,
    holidays: schedule.holidays,
    payrollAdjustments: schedule.payrollAdjustments,
    payrollRuns: schedule.payrollRuns,
    quotes: finance.quotes,
    invoices: finance.invoices,
    payments: finance.payments,
    expenses: finance.expenses,
    notifications: system.notifications,
    activityLogs: system.activityLogs,
  };
}
