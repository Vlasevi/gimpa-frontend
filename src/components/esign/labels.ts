// components/esign/labels.ts
// Textos por defecto del panel; se pueden sobrescribir con la prop `labels`.

export interface EsignLabels {
  title: string;
  intro: string;
  preview: string;
  signButton: string;
  signing: string;
  continueButton: string;
  backButton: string;
  refreshButton: string;
  signersTitle: string;
  requestedTitle: string;
  requestedIntro: string;
  requestedSteps: string[];
  requestedNote: string;
  signedTitle: string;
  signedBody: string;
  retryNotice: string;
  staleNotice: string;
  pendingReview: string;
}

export const DEFAULT_ESIGN_LABELS: EsignLabels = {
  title: "Firma de documentos",
  intro:
    "Revisa los documentos. Al pulsar «Firmar documentos» cada firmante recibirá un enlace personal en su correo para firmar electrónicamente.",
  preview: "Ver documento",
  signButton: "Firmar documentos",
  signing: "Solicitando firma...",
  continueButton: "Continuar matrícula",
  backButton: "Atrás",
  refreshButton: "Actualizar estado",
  signersTitle: "Firmarán",
  requestedTitle: "Firma solicitada",
  requestedIntro: "Enviamos un correo con el enlace personal de firma a:",
  requestedSteps: [
    "Cada firmante abre el correo que recibió.",
    "Ingresa el código de verificación que llega a ese mismo correo.",
    "Revisa y firma los tres documentos.",
  ],
  requestedNote:
    "Puedes continuar con los siguientes pasos. La institución aprobará la matrícula cuando todos los firmantes hayan firmado.",
  signedTitle: "Documentos firmados",
  signedBody:
    "Todos los firmantes completaron las firmas. Continúa con los siguientes pasos de la matrícula.",
  retryNotice:
    "La solicitud anterior no se completó (rechazada o vencida). Puedes solicitar la firma de nuevo.",
  staleNotice:
    "Los datos o la foto del estudiante cambiaron después de la firma anterior. Revisa los documentos y firma de nuevo.",
  pendingReview:
    "No pudimos confirmar la solicitud de firma. No la repitas: comunícate con la institución.",
};
