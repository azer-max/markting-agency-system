export const EXPENSE_CATEGORY_LABELS = {
  MEDIA_SPEND: "Media spend",
  SOFTWARE: "Software",
  FREELANCER: "Freelancer",
  PRODUCTION: "Production",
  TRAVEL: "Travel",
  OFFICE: "Office",
  OTHER: "Other",
};

export const PAYMENT_METHOD_LABELS = {
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CASH: "Cash",
  CHEQUE: "Cheque",
  WALLET: "Mobile wallet",
};

/** `unit` decides how `quantity` is entered and shown; `sign` is its effect on net pay. */
export const PAYROLL_ADJUSTMENT_TYPES = {
  OVERTIME: { label: "Overtime", unit: "hours", sign: 1 },
  BONUS: { label: "Bonus", unit: "money", sign: 1 },
  UNPAID_LEAVE: { label: "Unpaid leave", unit: "days", sign: -1 },
  DEDUCTION: { label: "Deduction", unit: "money", sign: -1 },
  PENALTY: { label: "Penalty", unit: "money", sign: -1 },
};
