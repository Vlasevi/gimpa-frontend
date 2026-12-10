// components/consent/PrivacyConsentStep.tsx
// Pantalla de consentimiento obligatorio (entre el paso 2 y el 3 de la matrícula).
// Reutilizable: recibe los datos para personalizar el texto y callbacks; el contenido
// editable vive en `privacyConsentContent.tsx`.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONSENT_CHECKBOX_LABEL,
  CONSENT_TITLE,
  PrivacyConsentContent,
} from "./privacyConsentContent";

interface PrivacyConsentStepProps {
  onAccept: () => void;
  onBack: () => void;
}

export const PrivacyConsentStep = ({ onAccept, onBack }: PrivacyConsentStepProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [checked, setChecked] = useState(false);
  const [declined, setDeclined] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 8) setReachedEnd(true);
  }, []);

  // Si el texto cabe sin scroll, ya se considera leído.
  useEffect(() => {
    checkScroll();
  }, [checkScroll]);

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 space-y-5 animate-fade-in">
      <div>
        <h2 className="text-xl font-semibold text-primary">{CONSENT_TITLE}</h2>
        <p className="text-sm text-gray-500 mt-1">
          Lee el texto completo para poder aceptar y continuar con la matrícula.
        </p>
      </div>

      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="max-h-[50vh] overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4"
      >
        <PrivacyConsentContent />
      </div>

      {declined ? (
        <div className="alert alert-warning text-sm flex-col items-start gap-1">
          <p className="font-semibold">No es posible continuar por este medio</p>
          <p>
            Sin la aceptación no se puede realizar la matrícula en línea. Puedes
            acercarte a la institución para realizar el proceso y firmar de forma
            presencial.
          </p>
          <button
            type="button"
            className="btn btn-sm btn-outline btn-primary mt-2"
            onClick={() => setDeclined(false)}
          >
            Volver al consentimiento
          </button>
        </div>
      ) : (
        <>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-primary mt-0.5"
              checked={checked}
              disabled={!reachedEnd}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <span className={`text-sm ${reachedEnd ? "text-gray-700" : "text-gray-400"}`}>
              {CONSENT_CHECKBOX_LABEL}
              {!reachedEnd && " (desplázate hasta el final para habilitar esta casilla)"}
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 pt-2 border-t border-gray-200">
            <button type="button" className="btn btn-outline btn-primary" onClick={onBack}>
              Atrás
            </button>
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                className="btn btn-outline btn-primary"
                onClick={() => setDeclined(true)}
              >
                No acepto
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!checked}
                onClick={onAccept}
              >
                ACEPTO
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
