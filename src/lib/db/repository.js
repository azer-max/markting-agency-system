import { SYSTEM_CONFIG } from "@/config/system";
import { createId } from "@/utils/id";
import { store } from "./store";

const ID_PREFIX = {
  departments: "dep",
  employees: "emp",
  clients: "cli",
  projects: "prj",
  campaigns: "cmp",
  tasks: "tsk",
  taskComments: "cmt",
  files: "fil",
  approvalEvents: "apr",
  revisions: "rev",
  meetings: "mtg",
  timeEntries: "tme",
  attendance: "att",
  leaveRequests: "lve",
  holidays: "hol",
  payrollAdjustments: "pad",
  payrollRuns: "prn",
  quotes: "quo",
  invoices: "inv",
  payments: "pay",
  expenses: "exp",
  notifications: "ntf",
};

const currentOrg = () => SYSTEM_CONFIG.organizationId;

/** Tenant-scoped data access for one collection. */
export function createRepository(key) {
  const read = (state) => state[key];

  return {
    list(options = {}) {
      return read(store.getState()).filter((row) => row.organizationId === currentOrg() && (options.includeDeleted || !row.deletedAt));
    },

    get(id) {
      return read(store.getState()).find((row) => row.id === id && row.organizationId === currentOrg());
    },

    insert(data) {
      const now = new Date().toISOString();
      const row = {
        ...data,
        id: createId(ID_PREFIX[key]),
        organizationId: currentOrg(),
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      store.setState((state) => ({ ...state, [key]: [...read(state), row] }));
      return row;
    },

    update(id, patch) {
      let updated;
      store.setState((state) => ({
        ...state,
        [key]: read(state).map((row) => {
          if (row.id !== id || row.organizationId !== currentOrg()) return row;
          updated = { ...row, ...patch, updatedAt: new Date().toISOString() };
          return updated;
        }),
      }));
      if (!updated) throw new Error(`${key}: record ${id} not found`);
      return updated;
    },

    softDelete(id) {
      store.setState((state) => ({
        ...state,
        [key]: read(state).map((row) => (row.id === id ? { ...row, deletedAt: new Date().toISOString() } : row)),
      }));
    },
  };
}

/** Activity log repository: append-only by design. */
export const activityRepository = {
  list() {
    return store.getState().activityLogs.filter((log) => log.organizationId === currentOrg());
  },
  append(entry) {
    const log = Object.freeze({
      ...entry,
      id: createId("act"),
      organizationId: currentOrg(),
      createdAt: new Date().toISOString(),
    });
    store.setState((state) => ({ ...state, activityLogs: [log, ...state.activityLogs] }));
    return log;
  },
};
