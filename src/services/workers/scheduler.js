import { SYSTEM_CONFIG } from "@/config/system";
import { syncLeaveStatuses } from "../people.service";
import { runFinanceSweep } from "./finance.worker";
import { runSlaSweep } from "./sla.worker";

/**
 * Browser stand-in for the queue workers (BullMQ / cron in production).
 * Each job is idempotent so it can safely run on every tick.
 */
const JOBS = [
  { name: "sla-monitor", intervalMs: SYSTEM_CONFIG.workers.slaSweepIntervalMs, run: () => runSlaSweep(new Date()) },
  { name: "finance-sweep", intervalMs: SYSTEM_CONFIG.workers.financeSweepIntervalMs, run: () => runFinanceSweep(new Date()) },
  { name: "leave-status-sync", intervalMs: SYSTEM_CONFIG.workers.financeSweepIntervalMs, run: () => syncLeaveStatuses(new Date()) },
];

export function startWorkers() {
  const safeRun = (job) => {
    try {
      job.run();
    } catch (error) {
      console.error(`[worker:${job.name}]`, error);
    }
  };
  JOBS.forEach(safeRun);
  const timers = JOBS.map((job) => setInterval(() => safeRun(job), job.intervalMs));
  return () => timers.forEach(clearInterval);
}
