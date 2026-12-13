import { useSyncExternalStore } from "react";

/** Global create/command dialogs, opened from the header, palette or any page. */

let current = null;
const listeners = new Set();

export const globalModals = {
  open(modal) {
    current = modal;
    listeners.forEach((l) => l());
  },
  close() {
    current = null;
    listeners.forEach((l) => l());
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => current,
};

export const useGlobalModal = () => useSyncExternalStore(globalModals.subscribe, globalModals.get);
