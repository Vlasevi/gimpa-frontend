// components/matriculas/Step4Esign.tsx
// Step 4 con firma electrónica. Conecta el módulo reutilizable `components/esign`
// con la API de matrículas. Si el backend no tiene la firma habilitada, muestra el
// paso anterior (`fallback`) para no dejar al usuario sin flujo.
import { ReactNode, useMemo } from "react";
import { apiFetch, API_ENDPOINTS } from "@/utils/api";
import {
  EsignApi,
  EsignApiError,
  EsignDocumentPreview,
  EsignRequestPanel,
  EsignStatus,
  useEsignRequest,
} from "@/components/esign";

interface Step4EsignProps {
  enrollmentId: number;
  next: () => void;
  back: () => void;
  unsignedPdfs: {
    contrato: Uint8Array | null;
    pagare: Uint8Array | null;
    hoja_matricula: Uint8Array | null;
    signers: { label: string; key: string }[];
  };
  fallback: ReactNode;
}

async function parse(res: Response): Promise<EsignStatus> {
  let body: (Partial<EsignStatus> & { code?: string; message?: string }) | null = null;
  try {
    body = await res.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) {
    throw new EsignApiError(
      body?.message ?? "No se pudo completar la operación.",
      body?.code,
      res.status,
    );
  }
  return body as EsignStatus;
}

export const Step4Esign = ({
  enrollmentId,
  next,
  back,
  unsignedPdfs,
  fallback,
}: Step4EsignProps) => {
  const api = useMemo<EsignApi>(
    () => ({
      fetchStatus: async () => {
        const local = await parse(
          await apiFetch(API_ENDPOINTS.enrollmentSignatures(enrollmentId)),
        );
        // Si hay una firma en curso, consulta al proveedor para reflejar el avance real.
        if (
          local.signature_status === "requested" ||
          local.signature_status === "partially_signed"
        ) {
          try {
            return await parse(
              await apiFetch(API_ENDPOINTS.enrollmentSignaturesSync(enrollmentId), {
                method: "POST",
              }),
            );
          } catch {
            return local; // sin conexión con el proveedor: se muestra el último estado local
          }
        }
        return local;
      },
      requestSignature: async () =>
        parse(
          await apiFetch(API_ENDPOINTS.enrollmentSignatures(enrollmentId), {
            method: "POST",
          }),
        ),
    }),
    [enrollmentId],
  );
  const { status, loading, requesting, error, refresh, request } =
    useEsignRequest(api);

  if (!loading && status && status.enabled === false) return <>{fallback}</>;

  const documents: EsignDocumentPreview[] = [
    {
      key: "enrollment_sheet",
      label: "Hoja de matrícula",
      description: "Formulario institucional de matrícula",
      pdf: unsignedPdfs.hoja_matricula,
    },
    {
      key: "promissory_note",
      label: "Pagaré educativo",
      description: "Título valor de obligación de pago",
      pdf: unsignedPdfs.pagare,
    },
    {
      key: "contract",
      label: "Contrato de matrícula",
      description: "Contrato de prestación de servicios educativos",
      pdf: unsignedPdfs.contrato,
    },
  ];

  return (
    <EsignRequestPanel
      documents={documents}
      signers={unsignedPdfs.signers}
      status={status}
      loading={loading}
      requesting={requesting}
      error={error}
      onRequest={request}
      onRefresh={refresh}
      onBack={back}
      onContinue={next}
    />
  );
};
