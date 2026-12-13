import { PERMISSIONS as P } from "@/config/permissions";
import { ValidationError } from "@/lib/errors";
import { formatDateTime, toDate } from "@/utils/date";
import { logActivity } from "./activity.service";
import { authorize, nameOf } from "./auth.service";
import { checkMeetingConflicts } from "./engines";
import { notify } from "./notification.service";
import { repos } from "./repositories";

export const conflictInputs = () => ({
  tasks: repos.tasks.list(),
  meetings: repos.meetings.list(),
  leaveRequests: repos.leaveRequests.list(),
  holidays: repos.holidays.list(),
  employees: repos.employees.list(),
});

export function previewMeetingConflicts(input) {
  return checkMeetingConflicts(input, conflictInputs());
}

/** Schedules a meeting; returns conflicts unless the organiser chose "Schedule anyway". */
export function scheduleMeeting(actorId, input, options = {}) {
  authorize(actorId, P.MEETINGS_SCHEDULE);
  if (!input.title.trim()) throw new ValidationError("Meeting title is required.");
  if (toDate(input.endAt) <= toDate(input.startAt)) throw new ValidationError("End time must be after start time.");
  if (!input.attendeeIds.length) throw new ValidationError("Add at least one attendee.");

  const conflicts = previewMeetingConflicts(input);
  if (conflicts.length && !options.override) return { ok: false, conflicts };

  const meeting = repos.meetings.insert({
    title: input.title.trim(),
    type: input.type,
    startAt: input.startAt,
    endAt: input.endAt,
    attendeeIds: input.attendeeIds,
    organizerId: actorId,
    clientId: input.clientId ?? null,
    projectId: input.projectId ?? null,
    location: input.location ?? "",
    overrodeConflicts: conflicts.length > 0,
  });
  logActivity({
    actorId,
    action: "meeting.scheduled",
    entityType: "meeting",
    entityId: meeting.id,
    clientId: meeting.clientId,
    summary: `${nameOf(actorId)} scheduled "${meeting.title}"${conflicts.length ? ` despite ${conflicts.length} conflict(s)` : ""}`,
  });
  notify({
    recipientIds: input.attendeeIds,
    excludeId: actorId,
    type: "MEETING",
    title: `Meeting: ${meeting.title}`,
    body: `${formatDateTime(meeting.startAt)} — organised by ${nameOf(actorId)}.`,
    link: "/calendar",
  });
  return { ok: true, meeting };
}

export function cancelMeeting(actorId, meetingId) {
  const meeting = repos.meetings.get(meetingId);
  if (!meeting) return;
  if (meeting.organizerId !== actorId) authorize(actorId, P.MEETINGS_SCHEDULE);
  repos.meetings.softDelete(meetingId);
  logActivity({
    actorId,
    action: "meeting.cancelled",
    entityType: "meeting",
    entityId: meetingId,
    clientId: meeting.clientId,
    summary: `${nameOf(actorId)} cancelled "${meeting.title}"`,
  });
  notify({
    recipientIds: meeting.attendeeIds,
    excludeId: actorId,
    type: "MEETING",
    title: `Cancelled: ${meeting.title}`,
    body: `The meeting on ${formatDateTime(meeting.startAt)} was cancelled.`,
    link: "/calendar",
  });
}
