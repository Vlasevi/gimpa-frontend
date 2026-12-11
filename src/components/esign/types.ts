// components/esign/types.ts
// Tipos del módulo reutilizable de firma electrónica. No dependen de matrículas:
// cualquier módulo lo usa implementando `EsignApi` y pasando sus documentos.

export interface EsignDocumentStatus {
  event_type: string;
  status: string;
}

export interface EsignSignerStatus {
  name: string;
  role: string;
  /** Correo enmascarado. */
  email: string;
  /** Estado del firmante en el proveedor: sent | opened | completed | declined. */
  status?: string | null;
  completed_at?: string | null;
}

/** Estado devuelto por el backend. Nunca incluye enlaces de firma. */
export interface EsignStatus {
  enabled: boolean;
  is_signed?: boolean;
  /** Los datos o la foto cambiaron después de pedir la firma: hay que firmar de nuevo. */
  stale?: boolean;
  /** requested | partially_signed | signed | archived | unknown | failed | ... */
  signature_status: string | null;
  /** El usuario puede avanzar aunque falten firmas (la aprobación las exige). */
  can_continue: boolean;
  /** Correos de los firmantes, enmascarados. */
  recipient_emails: string[];
  signers?: EsignSignerStatus[];
  documents: EsignDocumentStatus[];
}

/** Documento a mostrar para lectura antes de solicitar la firma. */
export interface EsignDocumentPreview {
  key: string;
  label: string;
  description?: string;
  /** PDF diligenciado; null mientras se genera. */
  pdf: Uint8Array | null;
}

export interface EsignSigner {
  label: string;
}

/** Contrato que cada módulo implementa para conectar el componente con su API. */
export interface EsignApi {
  fetchStatus: () => Promise<EsignStatus>;
  requestSignature: () => Promise<EsignStatus>;
}

/** Error de la API con el código estable del backend. */
export class EsignApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "UNKNOWN", status = 0) {
    super(message);
    this.name = "EsignApiError";
    this.code = code;
    this.status = status;
  }
}
