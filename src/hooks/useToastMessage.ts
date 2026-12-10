// hooks/useToastMessage.ts
// Uso: const { toast, showToast } = useToastMessage(); ... <ToastMessage toast={toast} />
import { useCallback, useEffect, useRef, useState } from "react";

export type ToastKind = "success" | "error" | "info" | "warning";

export interface ToastState {
  kind: ToastKind;
  message: string;
}

export function useToastMessage(durationMs = 5000) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, kind: ToastKind = "error") => {
      if (timer.current) window.clearTimeout(timer.current);
      setToast({ kind, message });
      timer.current = window.setTimeout(() => setToast(null), durationMs);
    },
    [durationMs],
  );

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  return { toast, showToast };
}
