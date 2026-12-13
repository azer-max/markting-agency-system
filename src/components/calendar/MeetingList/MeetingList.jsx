import { MapPin, X } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { PERMISSIONS as P } from "@/config/permissions";
import { cancelMeeting } from "@/services/schedule.service";
import { MEETING_TYPE_LABELS } from "@/types";
import { formatDateTime, formatTime } from "@/utils/date";
import { AvatarStack } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";
import { IconButton } from "@/components/ui/Button/Button";
import { EmptyState } from "@/components/ui/States/States";
import "./MeetingList.css";

const TONE = { CLIENT_CALL: "info", INTERNAL: "neutral", REVIEW: "violet", DEEP_WORK: "primary", STANDUP: "neutral" };

export function MeetingList({ meetings, emptyTitle = "No meetings" }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const { employee, client } = useLookups();
  if (!meetings.length) return <EmptyState compact title={emptyTitle} />;

  return (
    <ul className="meeting-list">
      {meetings.map((m) => (
        <li key={m.id} className="meeting-list__row" data-tone={TONE[m.type]}>
          <span className="meeting-list__time mono">
            {formatDateTime(m.startAt)}
            <span className="subtle">→ {formatTime(m.endAt)}</span>
          </span>
          <span className="meeting-list__main">
            <span className="truncate">
              <strong>{m.title}</strong> {m.overrodeConflicts && <Badge tone="warning">Scheduled over conflicts</Badge>}
            </span>
            <span className="subtle truncate">
              {MEETING_TYPE_LABELS[m.type]}
              {m.clientId && ` · ${client.get(m.clientId)?.companyName}`}
              {m.location && (
                <>
                  {" · "}
                  <MapPin size={10} style={{ display: "inline" }} /> {m.location}
                </>
              )}
            </span>
          </span>
          <AvatarStack people={m.attendeeIds.map((id) => employee.get(id)).filter((e) => Boolean(e))} max={4} />
          {(m.organizerId === user.id || can(P.MEETINGS_SCHEDULE)) && new Date(m.startAt) > new Date() && (
            <IconButton icon={X} label={`Cancel ${m.title}`} size="sm" onClick={() => run(() => cancelMeeting(user.id, m.id), "Meeting cancelled")} />
          )}
        </li>
      ))}
    </ul>
  );
}
