import { useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { ATTENDANCE_STATUSES, WORK_MODES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useNow } from "@/hooks/useNow";
import { checkIn, checkOut } from "@/services/people.service";
import { formatHours, formatTime, hoursBetween, toDayKey } from "@/utils/date";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button } from "@/components/ui/Button/Button";
import { Panel } from "@/components/ui/Panel/Panel";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import "./CheckInCard.css";

/** Self-service check-in / check-out with office or remote work mode. */
export function CheckInCard() {
  const user = useRequiredUser();
  const run = useAction();
  const now = useNow();
  const attendance = useCollection("attendance");
  const [mode, setMode] = useState(user.workMode ?? "OFFICE");
  const today = attendance.find((a) => a.employeeId === user.id && a.date === toDayKey(now));
  const { start, end } = SYSTEM_CONFIG.workingHours;

  return (
    <Panel title="Today" subtitle={`Working hours ${start}–${end}`} actions={today?.checkIn && <StatusBadge map={ATTENDANCE_STATUSES} value={today.status} />}>
      {!today?.checkIn ? (
        <div className="check-in">
          <p className="check-in__prompt">You haven't checked in yet.</p>
          <Tabs
            variant="segmented"
            ariaLabel="Work mode"
            value={mode}
            onChange={setMode}
            items={Object.entries(WORK_MODES).map(([key, m]) => ({ key, label: m.label }))}
          />
          <Button variant="primary" icon={LogIn} onClick={() => run(() => checkIn(user.id, mode), "Checked in")}>
            Check in
          </Button>
        </div>
      ) : (
        <div className="check-in">
          <dl className="check-in__times">
            <div>
              <dt>Checked in</dt>
              <dd className="mono">{formatTime(today.checkIn)}</dd>
            </div>
            <div>
              <dt>Checked out</dt>
              <dd className="mono">{today.checkOut ? formatTime(today.checkOut) : "—"}</dd>
            </div>
            <div>
              <dt>{today.checkOut ? "Worked" : "So far"}</dt>
              <dd className="mono">{formatHours(hoursBetween(today.checkIn, today.checkOut ?? now))}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>
                <StatusBadge map={WORK_MODES} value={today.mode} />
              </dd>
            </div>
          </dl>
          {today.lateMinutes > 0 && <p className="text-warning">{today.lateMinutes} minutes late</p>}
          {!today.checkOut && (
            <Button icon={LogOut} onClick={() => run(() => checkOut(user.id), "Checked out")}>
              Check out
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}
