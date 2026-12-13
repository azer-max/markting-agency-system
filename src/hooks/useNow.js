import { useSyncExternalStore } from "react";

/** Shared ticking clock so SLA countdowns refresh together with a single timer. */
let now = new Date();
const listeners = new Set();
let timer = null;

function subscribe(listener) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = new Date();
      listeners.forEach((l) => l());
    }, 15_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export const useNow = () => useSyncExternalStore(subscribe, () => now);

/** One-second ticker for running timers (only mounted where needed). */
let seconds = new Date();
const secondListeners = new Set();
let secondTimer = null;

function subscribeSeconds(listener) {
  secondListeners.add(listener);
  if (!secondTimer) {
    secondTimer = setInterval(() => {
      seconds = new Date();
      secondListeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    secondListeners.delete(listener);
    if (!secondListeners.size && secondTimer) {
      clearInterval(secondTimer);
      secondTimer = null;
    }
  };
}

export const useSecondTicker = () => useSyncExternalStore(subscribeSeconds, () => seconds);
