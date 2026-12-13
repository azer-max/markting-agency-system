import { useMemo } from "react";
import { SYSTEM_CONFIG } from "@/config/system";
import { isHoliday, isOnLeave } from "@/services/engines";
import { atClock, isWorkingDay, MINUTE, toDayKey } from "@/utils/date";
import { useCollection } from "./useData";
import { useNow } from "./useNow";

/** Today's derived attendance: records, approved leave, holidays and "absent after grace period". */
export function useTodayAttendance() {
  const employees = useCollection("employees");
  const attendance = useCollection("attendance");
  const leave = useCollection("leaveRequests");
  const holidays = useCollection("holidays");
  const now = useNow();

  return useMemo(() => {
    const key = toDayKey(now);
    const graceEnd = atClock(now, SYSTEM_CONFIG.workingHours.start).getTime() + SYSTEM_CONFIG.attendance.lateAfterMinutes * MINUTE;
    return new Map(
      employees
        .filter((e) => e.status !== "INACTIVE")
        .map((e) => {
          const record = attendance.find((a) => a.employeeId === e.id && a.date === key) ?? null;
          let status;
          if (isOnLeave(e.id, now, leave)) status = "ON_LEAVE";
          else if (isHoliday(now, holidays)) status = "HOLIDAY";
          else if (!isWorkingDay(now)) status = "DAY_OFF";
          else if (record?.checkIn) status = record.status;
          else status = now.getTime() > graceEnd ? "ABSENT" : "NOT_STARTED";
          return [e.id, { employeeId: e.id, status, mode: record?.mode ?? null, record }];
        }),
    );
  }, [employees, attendance, leave, holidays, now]);
}
