import { useSyncExternalStore } from "react";

export function useMediaQuery(query) {
  return useSyncExternalStore(
    (listener) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", listener);
      return () => mql.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
  );
}

export const useIsMobile = () => useMediaQuery("(max-width: 768px)");

/** Tablet and below: the sidebar collapses into a drawer. */
export const useIsCompact = () => useMediaQuery("(max-width: 1024px)");
