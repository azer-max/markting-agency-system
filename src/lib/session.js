import { SYSTEM_CONFIG } from "@/config/system";

/**
 * Client session. In production this holds the JWT access token issued by the
 * auth API; here it stores the signed-in demo user id.
 */

const listeners = new Set();
const hasStorage = typeof window !== "undefined";

let currentUserId = hasStorage ? window.localStorage.getItem(SYSTEM_CONFIG.sessionKey) : null;

export const session = {
  getUserId: () => currentUserId,
  signIn(userId) {
    currentUserId = userId;
    if (hasStorage) window.localStorage.setItem(SYSTEM_CONFIG.sessionKey, userId);
    listeners.forEach((l) => l());
  },
  signOut() {
    currentUserId = null;
    if (hasStorage) window.localStorage.removeItem(SYSTEM_CONFIG.sessionKey);
    listeners.forEach((l) => l());
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
