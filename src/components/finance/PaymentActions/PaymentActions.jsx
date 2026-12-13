import { useState } from "react";
import { BadgeCheck, CheckCheck, X } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useAction } from "@/hooks/useAction";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { reconcilePayment, rejectPayment, verifyPayment } from "@/services/finance.service";
import { NoteModal } from "@/components/approvals/NoteModal/NoteModal";
import { Button, IconButton } from "@/components/ui/Button/Button";
import "./PaymentActions.css";

/** Verify → reconcile, or reject with a reason. Hidden without PAYMENTS_RECONCILE. */
export function PaymentActions({ payment }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const [rejecting, setRejecting] = useState(false);
  if (!can(P.PAYMENTS_RECONCILE) || payment.status === "RECONCILED" || payment.status === "REJECTED") return null;

  return (
    <span className="payment-actions" onClick={(e) => e.stopPropagation()}>
      {payment.status === "PENDING" && (
        <Button size="sm" icon={BadgeCheck} onClick={() => run(() => verifyPayment(user.id, payment.id), "Payment verified")}>
          Verify
        </Button>
      )}
      <Button size="sm" variant={payment.status === "VERIFIED" ? "primary" : "ghost"} icon={CheckCheck} onClick={() => run(() => reconcilePayment(user.id, payment.id), "Payment reconciled")}>
        Reconcile
      </Button>
      <IconButton size="sm" icon={X} label="Reject payment" onClick={() => setRejecting(true)} />
      <NoteModal
        open={rejecting}
        title="Reject payment"
        description={`${payment.reference || "This payment"} will not count toward the invoice balance.`}
        label="Reason"
        confirmLabel="Reject payment"
        tone="danger"
        required
        onClose={() => setRejecting(false)}
        onConfirm={(note) => run(() => rejectPayment(user.id, payment.id, note), "Payment rejected").ok}
      />
    </span>
  );
}
