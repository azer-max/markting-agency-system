import { useCallback } from "react";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/lib/realtime/eventBus";

/**
 * Wraps a service call (the "controller" boundary): runs it, surfaces domain
 * and permission errors as toasts, and optionally confirms success.
 */
export function useAction() {
  return useCallback((fn, successMessage) => {
    try {
      const value = fn();
      if (successMessage) toast(successMessage, "success");
      return { ok: true, value };
    } catch (error) {
      toast(errorMessage(error), "danger");
      return { ok: false };
    }
  }, []);
}
