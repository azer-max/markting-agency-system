import { useState } from "react";
import { Plus } from "lucide-react";
import { SYSTEM_CONFIG } from "@/config/system";
import { useAction } from "@/hooks/useAction";
import { useCollection } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { addPayrollAdjustment } from "@/services/people.service";
import { PAYROLL_ADJUSTMENT_TYPES } from "@/types";
import { Button } from "@/components/ui/Button/Button";
import { Field, FormGrid, Input, Select } from "@/components/ui/Field/Field";
import { Modal } from "@/components/ui/Modal/Modal";

const UNIT_LABEL = { hours: "Hours", days: "Days", money: `Amount (${SYSTEM_CONFIG.currency})` };

export function AdjustmentModal({ open, period, onClose }) {
  const user = useRequiredUser();
  const run = useAction();
  const employees = useCollection("employees");
  const [form, setForm] = useState({ employeeId: "", type: "OVERTIME", quantity: "", note: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const unit = PAYROLL_ADJUSTMENT_TYPES[form.type].unit;

  const submit = (e) => {
    e.preventDefault();
    const result = run(() => addPayrollAdjustment(user.id, { ...form, period, quantity: Number(form.quantity) }), "Adjustment added — pending approval");
    if (result.ok) {
      setForm({ employeeId: "", type: "OVERTIME", quantity: "", note: "" });
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add payroll adjustment · ${period}`}
      description="Adjustments only affect net pay once approved."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Plus} type="submit" form="adjustment-form">
            Add adjustment
          </Button>
        </>
      }
    >
      <form id="adjustment-form" onSubmit={submit}>
        <FormGrid columns={2}>
          <Field label="Employee" required>
            {(id) => (
              <Select id={id} value={form.employeeId} onChange={set("employeeId")} required>
                <option value="">Select…</option>
                {employees
                  .filter((e) => e.status !== "INACTIVE" && e.salary > 0)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label="Type" required>
            {(id) => (
              <Select id={id} value={form.type} onChange={set("type")}>
                {Object.entries(PAYROLL_ADJUSTMENT_TYPES).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={UNIT_LABEL[unit]} required>
            {(id) => <Input id={id} type="number" min="0" step={unit === "money" ? "50" : "0.5"} value={form.quantity} onChange={set("quantity")} required />}
          </Field>
          <Field label="Note">{(id) => <Input id={id} value={form.note} onChange={set("note")} placeholder="Reason or reference" />}</Field>
        </FormGrid>
      </form>
    </Modal>
  );
}
