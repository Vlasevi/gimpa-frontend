// components/esign/EsignRequestPanel.tsx
// Panel reutilizable: el usuario lee los documentos y solicita la firma electrónica.
// Es presentacional: no hace peticiones ni conoce el módulo que lo usa.
import { useState } from "react";
import { PdfModal } from "@/components/pdf/PdfSignViewer";
import type { EsignDocumentPreview, EsignSigner, EsignStatus } from "./types";
import { DEFAULT_ESIGN_LABELS, type EsignLabels } from "./labels";

const STATUS_LABELS: Record<string, string> = {
  creating: "Creando solicitud",
  requested: "Pendiente de firma",
  partially_signed: "Firmado parcialmente",
  signed: "Firmado",
  archived: "Firmado y archivado",
  declined: "Rechazado",
  expired: "Expirado",
  cancelled: "Cancelado",
  failed: "Fallido",
  unknown: "Por confirmar",
};

export interface EsignRequestPanelProps {
  documents: EsignDocumentPreview[];
  signers?: EsignSigner[];
  status: EsignStatus | null;
  loading?: boolean;
  requesting?: boolean;
  error?: string | null;
  onRequest: () => void;
  onRefresh?: () => void;
  onBack?: () => void;
  onContinue?: () => void;
  labels?: Partial<EsignLabels>;
}

export const EsignRequestPanel = ({
  documents,
  signers = [],
  status,
  loading = false,
  requesting = false,
  error = null,
  onRequest,
  onRefresh,
  onBack,
  onContinue,
  labels: labelOverrides,
}: EsignRequestPanelProps) => {
  const labels = { ...DEFAULT_ESIGN_LABELS, ...labelOverrides };
  const [openKey, setOpenKey] = useState<string | null>(null);

  const stale = Boolean(status?.stale);
  const requested = Boolean(status?.can_continue);
  const unconfirmed = status?.signature_status === "unknown";
  const completed =
    status?.signature_status === "signed" || status?.signature_status === "archived";
  const retryable =
    status?.signature_status === "declined" || status?.signature_status === "expired";
  const allReady = documents.length > 0 && documents.every((d) => d.pdf);
  const openDoc = documents.find((d) => d.key === openKey);
  const statusOf = (key: string) =>
    stale ? undefined : status?.documents.find((d) => d.event_type === key)?.status;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-secondary">{labels.title}</h2>
      <p className="text-sm text-gray-500">{labels.intro}</p>

      {signers.length > 0 && !requested && (
        <div className="text-sm">
          <p className="font-semibold">{labels.signersTitle}</p>
          <ul className="list-disc pl-5 text-gray-600">
            {signers.map((s) => (
              <li key={s.label}>{s.label}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {documents.map((doc) => {
          const docStatus = statusOf(doc.key);
          return (
            <div key={doc.key} className="card border bg-base-100 shadow-sm">
              <div className="card-body p-4 flex-row items-center gap-4">
                <div className="bg-red-100 text-red-600 font-bold text-sm rounded-lg px-3 py-2 shrink-0">
                  PDF
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">{doc.label}</p>
                  {doc.description && (
                    <p className="text-xs text-gray-400">{doc.description}</p>
                  )}
                </div>
                {docStatus && (
                  <span className="badge badge-outline text-xs shrink-0">
                    {STATUS_LABELS[docStatus] ?? docStatus}
                  </span>
                )}
                <button
                  className="btn btn-sm btn-outline btn-primary shrink-0"
                  onClick={() => setOpenKey(doc.key)}
                  disabled={!doc.pdf}
                >
                  {doc.pdf ? (
                    labels.preview
                  ) : (
                    <span className="loading loading-spinner loading-xs" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {error && <div className="alert alert-error text-sm">{error}</div>}
      {stale && <div className="alert alert-warning text-sm">{labels.staleNotice}</div>}
      {unconfirmed && (
        <div className="alert alert-warning text-sm">{labels.pendingReview}</div>
      )}

      {requested && (
        <div className="rounded-lg border border-success/40 bg-success/10 p-4 space-y-3 text-sm">
          <p className="font-semibold text-success text-base">
            {completed ? labels.signedTitle : labels.requestedTitle}
          </p>
          {completed ? (
            <p className="text-gray-700">{labels.signedBody}</p>
          ) : (
            <>
              <div className="space-y-1">
                <p className="text-gray-700">{labels.requestedIntro}</p>
                <ul className="space-y-1">
                  {(status?.signers?.length
                    ? status.signers.map((s) => ({ name: s.name, email: s.email }))
                    : (status?.recipient_emails ?? []).map((email) => ({ name: "", email }))
                  ).map((s, i) => (
                    <li key={i} className="flex flex-wrap gap-x-2 text-gray-800">
                      {s.name && <span className="font-medium">{s.name}</span>}
                      <span className="text-gray-500">{s.email}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-gray-700">
                {labels.requestedSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="text-xs text-gray-500 border-t border-success/20 pt-2">
                {labels.requestedNote}
              </p>
            </>
          )}
        </div>
      )}
      {retryable && (
        <div className="alert alert-warning text-sm">{labels.retryNotice}</div>
      )}

      {!requested && !unconfirmed && (
        <button
          className="btn btn-secondary w-full"
          onClick={onRequest}
          disabled={requesting || loading || !allReady}
        >
          {requesting ? (
            <>
              <span className="loading loading-spinner loading-sm" />
              {labels.signing}
            </>
          ) : (
            labels.signButton
          )}
        </button>
      )}

      {requested && !completed && onRefresh && (
        <button className="btn btn-sm btn-outline btn-primary" onClick={onRefresh} disabled={loading}>
          {labels.refreshButton}
        </button>
      )}

      <div className="flex justify-between mt-4">
        {onBack ? (
          <button className="btn btn-outline btn-primary" onClick={onBack}>
            {labels.backButton}
          </button>
        ) : (
          <span />
        )}
        {onContinue && (
          <button className="btn btn-primary" onClick={onContinue} disabled={!requested}>
            {labels.continueButton}
          </button>
        )}
      </div>

      {openDoc?.pdf && (
        <PdfModal
          pdfData={openDoc.pdf}
          title={openDoc.label}
          onClose={() => setOpenKey(null)}
        />
      )}
    </div>
  );
};
