import { SYSTEM_CONFIG } from "@/config/system";
import { HOUR, isWorkingDay, toPeriodKey } from "@/utils/date";
import { entity } from "./helpers";

const NO_CONFLICTS = { activeTasks: 0, deadlines: 0, emergencyTasks: 0, meetings: 0, taskIds: [] };

export function seedSchedule(ctx, employees, tasks, projects) {
  let mtg = 0;
  const meeting = (title, type, day, start, end, attendeeIds, organizerId, clientId = null, projectId = null, location = "Meeting room A") =>
    entity(`mtg_${++mtg}`, ctx.at(-48), {
      title,
      type,
      startAt: ctx.clock(day, start),
      endAt: ctx.clock(day, end),
      attendeeIds,
      organizerId,
      clientId,
      projectId,
      location,
      overrodeConflicts: false,
    });

  const production = ["emp_nour", "emp_karim", "emp_salma", "emp_youssef", "emp_ahmed", "emp_mariam", "emp_hana", "emp_tamer"];
  const meetings = [];
  for (let d = -3; d <= 7; d++) {
    const probe = new Date(ctx.now);
    probe.setDate(probe.getDate() + d);
    if (!isWorkingDay(probe)) continue;
    meetings.push(meeting("Production stand-up", "STANDUP", d, "10:00", "10:15", production, "emp_nour", null, null, "Studio"));
  }
  meetings.push(
    meeting("Orbit 5G weekly status", "CLIENT_CALL", 0, "13:00", "14:00", ["emp_omar", "emp_karim", "emp_rana"], "emp_omar", "cli_orbit", "prj_orbit_5g", "Google Meet"),
    meeting("EV press preview prep", "INTERNAL", 0, "16:00", "16:30", ["emp_laila", "emp_nour", "emp_mariam"], "emp_laila", "cli_pyramid", "prj_pyramid_ev"),
    meeting("Deep work: EV key visual", "DEEP_WORK", 0, "11:00", "13:00", ["emp_ahmed"], "emp_ahmed", null, "prj_pyramid_ev", "Focus"),
    meeting("Deep work: grading", "DEEP_WORK", 0, "14:00", "15:30", ["emp_mariam"], "emp_mariam", null, "prj_pyramid_ev", "Focus"),
    meeting("Leadership weekly", "INTERNAL", 1, "09:30", "10:30", ["emp_azer", "emp_nour", "emp_laila", "emp_dina"], "emp_azer"),
    meeting("Saffron strategy review", "REVIEW", 1, "11:00", "12:30", ["emp_laila", "emp_nour", "emp_salma", "emp_youssef"], "emp_laila", "cli_saffron", "prj_saffron_winter"),
    meeting("Kemet AW26 shoot planning", "CLIENT_CALL", 1, "14:00", "15:00", ["emp_omar", "emp_hana", "emp_youssef"], "emp_omar", "cli_kemet", "prj_kemet_aw26", "Client HQ"),
    meeting("Delta landing page walkthrough", "CLIENT_CALL", 2, "12:00", "13:00", ["emp_laila", "emp_mostafa", "emp_rana"], "emp_laila", "cli_delta", "prj_delta_launch", "Zoom"),
    meeting("Creative critique", "REVIEW", 2, "15:00", "16:00", ["emp_ahmed", "emp_mariam", "emp_hana", "emp_nour"], "emp_nour"),
    meeting(
      "Atlas discovery kickoff",
      "CLIENT_CALL",
      4,
      "11:00",
      "12:30",
      ["emp_omar", "emp_karim", "emp_salma", "emp_ahmed", "emp_azer"],
      "emp_omar",
      "cli_atlas",
      "prj_atlas_brand",
      "Google Meet",
    ),
    meeting("Monthly payroll review", "INTERNAL", 3, "10:30", "11:30", ["emp_dina", "emp_khaled", "emp_azer"], "emp_dina"),
    meeting("Lumen monthly report", "CLIENT_CALL", -1, "12:00", "13:00", ["emp_omar", "emp_rana", "emp_tamer"], "emp_omar", "cli_lumen", "prj_lumen_social", "Zoom"),
  );

  // Attendance: last 30 days for all staff except the owner.
  const attendance = [];
  const staff = employees.filter((e) => e.role !== "OWNER");
  const nowMs = ctx.now.getTime();
  for (let d = -30; d <= 0; d++) {
    const day = new Date(ctx.now);
    day.setDate(day.getDate() + d);
    if (!isWorkingDay(day)) continue;
    for (const emp of staff) {
      const key = ctx.day(d);
      const onLeave = emp.id === "emp_yara" && d >= -2;
      const absent = !onLeave && ctx.rand() < 0.03;
      const late = !onLeave && !absent && ctx.rand() < 0.1;
      const lateMinutes = late ? 16 + Math.floor(ctx.rand() * 40) : 0;
      const arrivalMinutes = late ? lateMinutes : Math.floor(ctx.rand() * 14) - 10;
      const checkIn = new Date(ctx.clock(d, SYSTEM_CONFIG.workingHours.start));
      checkIn.setMinutes(checkIn.getMinutes() + arrivalMinutes);
      const overtime = ctx.rand() < 0.12 ? 60 + Math.floor(ctx.rand() * 90) : 0;
      const earlyLeave = !overtime && ctx.rand() < 0.04 ? 30 + Math.floor(ctx.rand() * 60) : 0;
      const checkOut = new Date(ctx.clock(d, SYSTEM_CONFIG.workingHours.end));
      checkOut.setMinutes(checkOut.getMinutes() + overtime - earlyLeave);
      if (d === 0 && checkIn.getTime() > nowMs) continue;
      const isToday = d === 0;
      // Today: Youssef hasn't shown up yet → appears as absent until he checks in.
      if (isToday && emp.id === "emp_youssef") continue;
      attendance.push(
        entity(`att_${emp.id}_${key}`, checkIn.toISOString(), {
          employeeId: emp.id,
          date: key,
          checkIn: onLeave || absent ? null : checkIn.toISOString(),
          checkOut: onLeave || absent || (isToday && checkOut.getTime() > nowMs) ? null : checkOut.toISOString(),
          status: onLeave ? "ON_LEAVE" : absent ? "ABSENT" : late ? "LATE" : "PRESENT",
          mode: emp.workMode === "REMOTE" || ctx.rand() < 0.12 ? "REMOTE" : "OFFICE",
          lateMinutes,
          earlyLeaveMinutes: isToday ? 0 : earlyLeave,
          overtimeMinutes: isToday ? 0 : overtime,
        }),
      );
    }
  }

  const leave = (id, employeeId, type, start, end, reason, status, reviewedById = null, reviewNote = "") =>
    entity(id, ctx.at(24 * Math.min(start, 0) - 72), {
      employeeId,
      type,
      startDate: ctx.day(start),
      endDate: ctx.day(end),
      reason,
      status,
      reviewedById,
      reviewedAt: reviewedById ? ctx.at(24 * Math.min(start, 0) - 48) : null,
      reviewNote,
      conflicts: NO_CONFLICTS,
    });

  const leaveRequests = [
    leave("lve_yara", "emp_yara", "ANNUAL", -2, 5, "Family wedding in Aswan", "APPROVED", "emp_dina", "Approved — Kemet reel to be reassigned."),
    leave("lve_ahmed", "emp_ahmed", "ANNUAL", 9, 12, "Planned vacation", "PENDING"),
    leave("lve_hana", "emp_hana", "ANNUAL", 20, 22, "Graduation ceremony", "PENDING"),
    leave("lve_salma", "emp_salma", "SICK", -12, -11, "Flu", "APPROVED", "emp_dina"),
    leave("lve_youssef", "emp_youssef", "UNPAID", -6, -6, "Personal matter", "APPROVED", "emp_dina"),
    leave("lve_tamer", "emp_tamer", "ANNUAL", -4, -3, "Short trip", "REJECTED", "emp_dina", "Conflicts with Lumen monthly report delivery."),
  ];

  const year = ctx.now.getFullYear();
  const holidays = [
    ["Coptic Christmas", `${year}-01-07`],
    ["Revolution Day", `${year}-01-25`],
    ["Sinai Liberation Day", `${year}-04-25`],
    ["Labour Day", `${year}-05-01`],
    ["June 30 Revolution", `${year}-06-30`],
    ["Revolution Day (July 23)", `${year}-07-23`],
    ["Company offsite", ctx.day(16)],
    ["Coptic Christmas", `${year + 1}-01-07`],
  ].map(([name, date], i) => entity(`hol_${i}`, ctx.at(-24 * 200), { name, date }));

  const period = toPeriodKey(ctx.now);
  const adj = (id, employeeId, type, quantity, note, approved = true) => entity(id, ctx.at(-72), { employeeId, period, type, quantity, note, approved });

  const payrollAdjustments = [
    adj("pad_1", "emp_mariam", "OVERTIME", 12, "EV + Orbit film crunch"),
    adj("pad_2", "emp_ahmed", "OVERTIME", 6, "Orbit key visuals weekend"),
    adj("pad_3", "emp_mostafa", "OVERTIME", 8, "Delta landing page launch"),
    adj("pad_4", "emp_omar", "DEDUCTION", 1500, "Salary advance repayment (2/4)"),
    adj("pad_5", "emp_youssef", "UNPAID_LEAVE", 1, "Unpaid personal day"),
    adj("pad_6", "emp_youssef", "PENALTY", 300, "Repeated late check-ins", false),
    adj("pad_7", "emp_laila", "BONUS", 5000, "Pyramid Motors upsell commission"),
  ];

  const payrollRuns = [-2, -1, 0].map((offset) => {
    const d = new Date(ctx.now);
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
    const p = toPeriodKey(d);
    return entity(`prn_${p}`, d.toISOString(), {
      period: p,
      status: offset === 0 ? "DRAFT" : "PAID",
      approvedById: offset === 0 ? null : "emp_azer",
      approvedAt: offset === 0 ? null : new Date(d.getTime() + 27 * 24 * HOUR).toISOString(),
    });
  });

  // Time entries: actual hours on tasks + general project time (meetings, coordination, production).
  const timeEntries = [];
  let tme = 0;
  for (const task of tasks) {
    if (!task.assigneeId || task.actualHours <= 0) continue;
    const chunks = Math.max(1, Math.round(task.actualHours / 3));
    const base = new Date(task.startedAt ?? task.createdAt).getTime();
    for (let i = 0; i < chunks; i++) {
      const hours = Math.round((task.actualHours / chunks) * 100) / 100;
      const start = new Date(Math.min(base + i * 5 * HOUR, nowMs - HOUR));
      timeEntries.push(
        entity(`tme_${++tme}`, start.toISOString(), {
          employeeId: task.assigneeId,
          taskId: task.id,
          projectId: task.projectId,
          startedAt: start.toISOString(),
          endedAt: new Date(start.getTime() + hours * HOUR).toISOString(),
          hours,
          note: "",
        }),
      );
    }
  }
  for (const project of projects) {
    if (project.status === "PLANNING") continue;
    const members = [...project.teamIds, project.projectManagerId, project.accountManagerId];
    const scale = project.revenue / 400000;
    for (const employeeId of members) {
      for (let w = 1; w <= 3; w++) {
        const start = new Date(nowMs - w * 6 * 24 * HOUR);
        const hours = Math.round((8 + ctx.rand() * 18) * scale * 10) / 10;
        timeEntries.push(
          entity(`tme_${++tme}`, start.toISOString(), {
            employeeId,
            taskId: null,
            projectId: project.id,
            startedAt: start.toISOString(),
            endedAt: new Date(start.getTime() + hours * HOUR).toISOString(),
            hours,
            note: "Production, coordination & client communication",
          }),
        );
      }
    }
  }

  return { meetings, attendance, leaveRequests, holidays, payrollAdjustments, payrollRuns, timeEntries };
}
