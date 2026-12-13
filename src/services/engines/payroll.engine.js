import { SYSTEM_CONFIG } from "@/config/system";

const round = (n) => Math.round(n * 100) / 100;

/**
 * Net = Base + Overtime + Bonuses − Unpaid leave − Approved deductions − Penalties.
 * Only approved adjustments affect the result; pending ones are counted separately.
 */
export function calculatePayroll(employee, adjustments, period) {
  const { workingDaysPerMonth, overtimeMultiplier } = SYSTEM_CONFIG.payroll;
  const mine = adjustments.filter((a) => a.employeeId === employee.id && a.period === period && !a.deletedAt);
  const approved = mine.filter((a) => a.approved);
  const total = (type) => approved.filter((a) => a.type === type).reduce((acc, a) => acc + a.quantity, 0);

  const baseSalary = employee.salary;
  const dailyRate = baseSalary / workingDaysPerMonth;
  const hourlyRate = dailyRate / SYSTEM_CONFIG.finance.productiveHoursPerDay;

  const overtimeHours = total("OVERTIME");
  const overtimePay = overtimeHours * hourlyRate * overtimeMultiplier;
  const bonuses = total("BONUS");
  const unpaidLeaveDays = total("UNPAID_LEAVE");
  const unpaidLeaveDeduction = unpaidLeaveDays * dailyRate;
  const deductions = total("DEDUCTION");
  const penalties = total("PENALTY");

  const gross = baseSalary + overtimePay + bonuses;
  const net = gross - unpaidLeaveDeduction - deductions - penalties;

  return {
    employeeId: employee.id,
    period,
    baseSalary: round(baseSalary),
    dailyRate: round(dailyRate),
    hourlyRate: round(hourlyRate),
    overtimeHours,
    overtimePay: round(overtimePay),
    bonuses: round(bonuses),
    unpaidLeaveDays,
    unpaidLeaveDeduction: round(unpaidLeaveDeduction),
    deductions: round(deductions),
    penalties: round(penalties),
    gross: round(gross),
    net: round(Math.max(net, 0)),
    pendingAdjustments: mine.length - approved.length,
  };
}
