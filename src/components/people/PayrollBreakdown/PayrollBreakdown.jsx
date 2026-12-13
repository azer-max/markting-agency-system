import { formatMoney } from "@/utils/format";
import { DefinitionList } from "@/components/ui/Panel/Panel";

/** Net = Base + Overtime + Bonuses − Unpaid leave − Deductions − Penalties. Render only behind SALARY_VIEW. */
export function PayrollBreakdown({ calc }) {
  const minus = (v) => (v ? <span className="text-danger">− {formatMoney(v)}</span> : formatMoney(0));
  return (
    <DefinitionList
      columns={1}
      items={[
        { label: "Base salary", value: formatMoney(calc.baseSalary) },
        { label: `Overtime (${calc.overtimeHours}h)`, value: `+ ${formatMoney(calc.overtimePay)}` },
        { label: "Bonuses", value: `+ ${formatMoney(calc.bonuses)}` },
        { label: <strong>Gross</strong>, value: <strong>{formatMoney(calc.gross)}</strong> },
        { label: `Unpaid leave (${calc.unpaidLeaveDays}d)`, value: minus(calc.unpaidLeaveDeduction) },
        { label: "Deductions", value: minus(calc.deductions) },
        { label: "Penalties", value: minus(calc.penalties) },
        { label: <strong>Net pay</strong>, value: <strong className="text-success">{formatMoney(calc.net)}</strong> },
        { label: "Daily / hourly rate", value: <span className="mono">{`${formatMoney(calc.dailyRate)} / ${formatMoney(calc.hourlyRate)}`}</span> },
      ]}
    />
  );
}
