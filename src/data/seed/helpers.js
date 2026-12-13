import { SYSTEM_CONFIG } from "@/config/system";
import { HOUR } from "@/utils/date";

export const ORG = SYSTEM_CONFIG.organizationId;

export function createContext(now) {
  let seed = 20260906;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dayDate = (days) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d;
  };
  return {
    now,
    rand,
    at: (hours) => new Date(now.getTime() + hours * HOUR).toISOString(),
    day: (days) => {
      const d = dayDate(days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    clock: (days, hhmm) => {
      const d = dayDate(days);
      const [h, m] = hhmm.split(":").map(Number);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    },
  };
}

export function entity(id, createdAt, data) {
  return { id, organizationId: ORG, createdAt, updatedAt: createdAt, deletedAt: null, ...data };
}

export const pick = (rand, list) => list[Math.floor(rand() * list.length)];
