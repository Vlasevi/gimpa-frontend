// components/esign/EsignReviewPanel.tsx
// Vista de revisión de la firma electrónica para quien aprueba. Presentacional:
// recibe el estado y un callback; no conoce matrículas ni endpoints.
import { CheckCircle2, Clock, Loader2, PenTool, RefreshCw, XCircle } from "lucide-react";
import type { EsignStatus } from "./types";

export interface EsignReviewPanelProps {
  status: EsignStatus | null;
  loading?: boolean;
  error?: string | null;
  onVerify?: () => void;
  title?: string;
}

const SUMMARY: Record<string, { text: string; badge: string }> = {
  requested: { text: "Pendiente de firma", badge: "badge-warning" },
  partially_signed: { text: "Firmada parcialmente", badge: "badge-warning" },
  signed: { text: "Firmada", badge: "badge-success" },
  archived: { text: "Firmada y archivada", badge: "badge-success" },
  declined: { text: "Rechazada", badge: "badge-error" },
  expired: { text: "Vencida", badge: "badge-error" },
  unknown: { text: "Sin confirmar", badge: "badge-error" },
};

const signerState = (status?: string | null) => {
  if (status === "completed") return { text: "Firmó", cls: "text-success", Icon: CheckCircle2 };
  if (status === "declined") return { text: "Rechazó", cls: "text-error", Icon: XCircle };
  if (status === "opened") return { text: "Abrió el enlace, falta firmar", cls: "text-warning", Icon: Clock };
  return { text: "Pendiente", cls: "text-warning", Icon: Clock };
};

export const EsignReviewPanel = ({
  status,
  loading = false,
  error = null,
  onVerify,
  title = "Firma electrónica",
}: EsignReviewPanelProps) => {
  if (!status || !status.enabled || !status.signature_status) return null;
  const stale = Boolean(status.stale);
  const summary = stale
    ? { text: "Desactualizada", badge: "badge-error" }
    : (SUMMARY[status.signature_status] ?? {
    text: status.signature_status,
    badge: "badge-ghost",
  });

  return (
    <div>
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <PenTool className="h-5 w-5 text-primary" />
        {title}
        <span className={`badge ${summary.badge}`}>{summary.text}</span>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-gray-500" />}
      </h3>

      {error && <div className="alert alert-error text-sm mb-3">{error}</div>}
      {stale && (
        <div className="alert alert-warning text-sm mb-3">
          Los datos o la foto del estudiante cambiaron después de la firma. No se puede aprobar
          hasta que los padres firmen de nuevo.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(status.signers ?? []).map((signer, i) => {
          const state = signerState(signer.status);
          return (
            <div
              key={`${signer.role}-${i}`}
              className="flex items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-lg"
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">{signer.name}</p>
                <p className="text-xs text-gray-500 truncate">{signer.email}</p>
              </div>
              <span className={`flex items-center gap-1 text-sm shrink-0 ${state.cls}`}>
                <state.Icon className="h-4 w-4" />
                {state.text}
              </span>
            </div>
          );
        })}
      </div>

      {onVerify && !stale && status.signature_status !== "archived" && (
        <button
          type="button"
          className="btn btn-sm btn-outline mt-3"
          onClick={onVerify}
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4" />
          Verificar firmas
        </button>
      )}
      {status.signature_status === "archived" && !stale && (
        <p className="text-xs text-gray-500 mt-2">
          Los documentos firmados y el certificado de auditoría están en «Documentos Institución».
        </p>
      )}
    </div>
  );
};
