import { SYSTEM_CONFIG } from "@/config/system";
import { createSeed } from "@/data/seed";
import { DB_VERSION } from "./schema";

const hasStorage = typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function load() {
  if (hasStorage) {
    try {
      const raw = window.localStorage.getItem(SYSTEM_CONFIG.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.version === DB_VERSION) return parsed;
      }
    } catch {
      // Corrupt storage falls through to a fresh seed.
    }
  }
  return createSeed(new Date());
}

let state = load();
const listeners = new Set();
let persistTimer = null;

function persist() {
  if (!hasStorage) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(SYSTEM_CONFIG.storageKey, JSON.stringify(state));
    } catch {
      // Quota errors are non-fatal for the in-memory session.
    }
  }, 150);
}

function emit() {
  listeners.forEach((listener) => listener());
}

// Cross-tab real-time sync: other tabs persisting changes update this tab live.
if (hasStorage) {
  window.addEventListener("storage", (event) => {
    if (event.key !== SYSTEM_CONFIG.storageKey || !event.newValue) return;
    try {
      const next = JSON.parse(event.newValue);
      if (next.version === DB_VERSION) {
        state = next;
        emit();
      }
    } catch {
      // Ignore partial writes.
    }
  });
}

export const store = {
  getState: () => state,

  /** Replace state immutably. Collections must be replaced, never mutated. */
  setState(updater) {
    state = updater(state);
    persist();
    emit();
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  reset(now = new Date()) {
    state = createSeed(now);
    persist();
    emit();
  },

  /** Test helper: inject a known database. */
  hydrate(next) {
    state = next;
    emit();
  },
};
