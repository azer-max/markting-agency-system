import { useMemo, useState } from "react";
import { AlertTriangle, CalendarPlus } from "lucide-react";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { previewMeetingConflicts, scheduleMeeting } from "@/services/schedule.service";
import { MEETING_TYPE_LABELS } from "@/types";
import { addHours, addMinutes, toInputDateTime } from "@/utils/date";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";
import "./ScheduleMeetingModal.css";

const nextSlot = () => {
  const d = addHours(new Date(), 1);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return d;
};

/** Meeting scheduler with a pre-flight conflict check (Schedule anyway / Change time / Cancel). */
export function ScheduleMeetingModal({ onClose, defaults = {} }) {
  const user = useRequiredUser();
  const run = useAction();
  const employees = useCollection("employees");
  const clients = useCollection("clients");
  const { employee } = useLookups();

  const [title, setTitle] = useState("");
  const [type, setType] = useState(defaults.clientId ? "CLIENT_CALL" : "INTERNAL");
  const [start, setStart] = useState(() => toInputDateTime(defaults.startAt ?? nextSlot()));
  const [duration, setDuration] = useState(60);
  const [attendeeIds, setAttendeeIds] = useState(defaults.attendeeIds ?? [user.id]);
  const [clientId, setClientId] = useState(defaults.clientId ?? "");
  const [location, setLocation] = useState("");
  const [blocked, setBlocked] = useState(null);

  const startIso = start ? new Date(start).toISOString() : "";
  const endIso = start ? addMinutes(new Date(start), duration).toISOString() : "";
  const live = useMemo(() => (startIso && attendeeIds.length ? previewMeetingConflicts({ attendeeIds, startAt: startIso, endAt: endIso }) : []), [attendeeIds, startIso, endIso]);

  const input = { title, type, startAt: startIso, endAt: endIso, attendeeIds, clientId: clientId || null, location };

  const submit = (e) => {
    e.preventDefault();
    const result = run(() => scheduleMeeting(user.id, input));
    if (!result.ok) return;
    if (result.value.ok) {
      onClose();
    } else {
      setBlocked(result.value.conflicts);
    }
  };

  const scheduleAnyway = () => {
    const result = run(() => scheduleMeeting(user.id, input, { override: true }), "Meeting scheduled despite conflicts");
    if (result.ok) onClose();
  };

  const toggle = (id) => setAttendeeIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  if (blocked) {
    return (
      <Modal
        open
        onClose={onClose}
        tone="warning"
        title="Scheduling conflicts detected"
        description={`"${title}" overlaps with existing commitments.`}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => setBlocked(null)}>
              Change time
            </Button>
            <Button variant="danger" icon={AlertTriangle} onClick={scheduleAnyway}>
              Schedule anyway
            </Button>
          </>
        }
      >
        <ConflictList conflicts={blocked} nameOf={(id) => employee.get(id)?.name ?? "Someone"} />
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Schedule meeting"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={CalendarPlus} type="submit" form="schedule-meeting-form" disabled={!title.trim() || !attendeeIds.length}>
            Schedule
          </Button>
        </>
      }
    >
      <form id="schedule-meeting-form" onSubmit={submit} className="schedule-meeting">
        <FormGrid columns={2}>
          <Field label="Title" required>
            {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly status — Nile Bites" />}
          </Field>
          <Field label="Type">
            {(id) => (
              <Select id={id} value={type} onChange={(e) => setType(e.target.value)}>
                {Object.keys(MEETING_TYPE_LABELS).map((t) => (
                  <option key={t} value={t}>
                    {MEETING_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Start" required>
            {(id) => <Input id={id} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />}
          </Field>
          <Field label="Duration">
            {(id) => (
              <Select id={id} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {[15, 30, 45, 60, 90, 120, 180].map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} h`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Client">
            {(id) => (
              <Select id={id} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">Internal</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Location / link">{(id) => <Input id={id} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Meeting room or video link" />}</Field>
        </FormGrid>

        <fieldset className="schedule-meeting__attendees">
          <legend>Attendees ({attendeeIds.length})</legend>
          <div className="schedule-meeting__people">
            {employees
              .filter((e) => e.status !== "INACTIVE")
              .map((e) => (
                <label key={e.id} className="schedule-meeting__person">
                  <input type="checkbox" checked={attendeeIds.includes(e.id)} onChange={() => toggle(e.id)} />
                  <Avatar id={e.id} name={e.name} size="xs" status={e.status === "ON_LEAVE" ? "leave" : null} />
                  <span className="truncate">{e.name}</span>
                </label>
              ))}
          </div>
        </fieldset>

        {live.length > 0 && (
          <div className="schedule-meeting__preview">
            <p className="schedule-meeting__preview-title">
              <AlertTriangle size={14} /> {live.length} potential conflict{live.length > 1 ? "s" : ""}
            </p>
            <ConflictList conflicts={live.slice(0, 4)} nameOf={(id) => employee.get(id)?.name ?? "Someone"} />
          </div>
        )}
      </form>
    </Modal>
  );
}

function ConflictList({ conflicts, nameOf }) {
  return (
    <ul className="conflict-list">
      {conflicts.map((c, i) => (
        <li key={`${c.kind}-${c.employeeId}-${i}`} className="conflict-list__item" data-tone={c.severity}>
          <strong>{nameOf(c.employeeId)}</strong>
          <span>{c.message}</span>
        </li>
      ))}
    </ul>
  );
}
