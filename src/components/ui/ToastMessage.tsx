// components/ui/ToastMessage.tsx
// Toast de DaisyUI reutilizable (esquina superior derecha), sin dependencias nuevas.
// El estado se maneja con el hook `useToastMessage` (hooks/useToastMessage.ts).
import type { ToastKind, ToastState } from "@/hooks/useToastMessage";

const ALERT_CLASS: Record<ToastKind, string> = {
  success: "alert-success",
  error: "alert-error",
  info: "alert-info",
  warning: "alert-warning",
};

export function ToastMessage({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  return (
    <div className="toast toast-top toast-end z-[100]">
      <div className={`alert ${ALERT_CLASS[toast.kind]} shadow-lg`} role="alert">
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
