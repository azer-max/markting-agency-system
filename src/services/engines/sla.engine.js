import { SYSTEM_CONFIG } from "@/config/system";
import { HOUR, toDate } from "@/utils/date";
import { isTaskDone } from "./dependency.engine";

const W = SYSTEM_CONFIG.slaWarnings;

/** Ordered warning thresholds (hours remaining) that trigger notifications. */
export const SLA_THRESHOLDS = [W.firstWarningHours, W.secondWarningHours, W.criticalWarningHours];

export function evaluateSla(task, now) {
  const due = toDate(task.dueAt).getTime();
  const remainingMs = due - now.getTime();
  const remainingHours = remainingMs / HOUR;
  const windowStart = due - task.slaHours * HOUR;
  const consumed = task.slaHours > 0 ? (now.getTime() - windowStart) / (task.slaHours * HOUR) : 0;
  const base = { remainingMs, remainingHours, consumed };

  if (task.status === "CANCELLED") return { ...base, state: "NONE" };
  if (isTaskDone(task)) {
    const completed = task.completedAt ? toDate(task.completedAt).getTime() : now.getTime();
    return { ...base, remainingMs: due - completed, state: completed <= due ? "MET" : "MISSED" };
  }
  if (task.isEmergency || task.priority === "EMERGENCY") return { ...base, state: "EMERGENCY" };
  if (remainingHours < -W.emergencyAfterOverdueHours) return { ...base, state: "EMERGENCY" };
  if (remainingHours < 0) return { ...base, state: "OVERDUE" };
  if (remainingHours <= W.criticalWarningHours) return { ...base, state: "CRITICAL" };
  if (remainingHours <= W.firstWarningHours) return { ...base, state: "WARNING" };
  return { ...base, state: "ON_TRACK" };
}

/** Thresholds already crossed for the given remaining time (e.g. 1.5h → [4, 2]). */
export const crossedThresholds = (remainingHours) => SLA_THRESHOLDS.filter((t) => remainingHours <= t);

export const isAttentionState = (state) => state === "CRITICAL" || state === "OVERDUE" || state === "EMERGENCY";
