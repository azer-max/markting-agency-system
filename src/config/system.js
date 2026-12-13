import { BRAND } from "./brand";

export const SYSTEM_CONFIG = {
  appName: BRAND.name,

  organizationId: "org_amara",
  organizationName: "Amara Creative Group",
  /** Printed on quotes and invoices. */
  organizationDetails: {
    address: "Nile Towers, 12th floor, Corniche El Nil, Cairo",
    email: "billing@amara.agency",
    phone: "+20 2 2345 6789",
    taxId: "TAX 512-884-301",
  },

  defaultTimezone: "Africa/Cairo",

  currency: "EGP",
  locale: "en-EG",

  dateFormat: "DD/MM/YYYY",

  timeFormat: "12h",

  workingHours: {
    start: "09:00",
    end: "18:00",
  },

  /** Working days, 0 = Sunday. */
  workingDays: [0, 1, 2, 3, 4],

  defaultDailyCapacityHours: 8,

  slaWarnings: {
    firstWarningHours: 4,
    secondWarningHours: 2,
    criticalWarningHours: 1,
    /** Overdue tasks escalate to EMERGENCY after this many hours. */
    emergencyAfterOverdueHours: 2,
  },

  capacityThresholds: {
    /** Ratio of booked / available hours. */
    available: 0.5,
    normal: 0.85,
    busy: 1,
  },

  attendance: {
    lateAfterMinutes: 15,
  },

  payroll: {
    overtimeMultiplier: 1.5,
    workingDaysPerMonth: 22,
  },

  finance: {
    defaultTaxPct: 14,
    lowMarginThresholdPct: 35,
    /** Salary → fully loaded hourly cost (benefits, office, tooling). */
    loadedCostMultiplier: 1.6,
    productiveHoursPerDay: 8,
  },

  workers: {
    slaSweepIntervalMs: 30_000,
    financeSweepIntervalMs: 60_000,
  },

  meetingConflictWindowMinutes: 90,

  storageKey: "agencyos.db.v1",
  sessionKey: "agencyos.session.v1",
};
