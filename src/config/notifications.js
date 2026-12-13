export const NOTIFICATION_TYPES = {
  TASK_ASSIGNED: { label: "Task assigned", tone: "primary" },
  TASK_UPDATED: { label: "Task updated", tone: "info" },
  TASK_DUE_SOON: { label: "Task due soon", tone: "warning" },
  TASK_OVERDUE: { label: "Task overdue", tone: "danger" },
  DEPENDENCY_COMPLETED: { label: "Dependency completed", tone: "success" },
  REVISION_REQUESTED: { label: "Revision requested", tone: "warning" },
  APPROVAL_REQUIRED: { label: "Approval required", tone: "violet" },
  CLIENT_FEEDBACK: { label: "Client feedback", tone: "info" },
  MEETING: { label: "Meeting", tone: "primary" },
  LEAVE_REQUESTED: { label: "Leave requested", tone: "warning" },
  LEAVE_APPROVED: { label: "Leave approved", tone: "success" },
  LEAVE_REJECTED: { label: "Leave rejected", tone: "danger" },
  INVOICE_PAID: { label: "Invoice paid", tone: "success" },
  INVOICE_OVERDUE: { label: "Invoice overdue", tone: "danger" },
  EMERGENCY: { label: "Emergency", tone: "emergency" },
};

export const NOTIFICATION_CHANNELS = {
  IN_APP: { label: "In-app", enabledByDefault: true },
  EMAIL: { label: "Email", enabledByDefault: true },
  WHATSAPP: { label: "WhatsApp (optional integration)", enabledByDefault: false },
};
