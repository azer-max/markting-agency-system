import { formatDuration } from "@/utils/date";
import { logActivity } from "../activity.service";
import { crossedThresholds, evaluateSla, isTaskOpen } from "../engines";
import { notify } from "../notification.service";
import { repos } from "../repositories";
import { setEmergency } from "../task.service";

const accountManagerOf = (task) => repos.clients.get(task.clientId)?.accountManagerId ?? null;

/**
 * SLA monitor (background job). Emits one notification per crossed threshold
 * (4h, 2h, 1h, overdue) and auto-escalates long-overdue work to EMERGENCY.
 */
export function runSlaSweep(now = new Date()) {
  for (const task of repos.tasks.list().filter(isTaskOpen)) {
    if (task.status === "BACKLOG") continue;
    const sla = evaluateSla(task, now);
    const log = task.slaLog;
    const crossed = crossedThresholds(sla.remainingHours).filter((t) => !log.thresholds.includes(t));
    const am = accountManagerOf(task);

    if (sla.remainingHours >= 0 && crossed.length) {
      const tightest = Math.min(...crossed);
      notify({
        recipientIds: [task.assigneeId, tightest <= 1 ? am : null],
        type: "TASK_DUE_SOON",
        title: `${formatDuration(sla.remainingMs)} remaining: ${task.title}`,
        body: `SLA warning — due at the ${tightest}h threshold.`,
        link: `/tasks?task=${task.id}`,
      });
      repos.tasks.update(task.id, { slaLog: { ...log, thresholds: [...log.thresholds, ...crossed] } });
      continue;
    }

    if (sla.remainingHours < 0 && !log.overdue) {
      notify({
        recipientIds: [task.assigneeId, task.reviewerId, am],
        type: "TASK_OVERDUE",
        title: `Overdue: ${task.title}`,
        body: `Passed its deadline ${formatDuration(sla.remainingMs)} ago.`,
        link: `/tasks?task=${task.id}`,
      });
      logActivity({ actorId: null, action: "task.overdue", entityType: "task", entityId: task.id, clientId: task.clientId, summary: `"${task.title}" is overdue` });
      repos.tasks.update(task.id, { slaLog: { ...log, overdue: true, thresholds: [4, 2, 1] } });
    }

    if (sla.state === "EMERGENCY" && !task.isEmergency) {
      setEmergency(null, task.id, true);
    }
  }
}
