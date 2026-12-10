// components/esign/useEsignRequest.ts
// Hook que maneja carga, solicitud y errores. Recibe la API por parámetro.
import { useCallback, useEffect, useRef, useState } from "react";
import { EsignApi, EsignApiError, EsignStatus } from "./types";

export function useEsignRequest(api: EsignApi) {
  const apiRef = useRef(api);
  apiRef.current = api;

  const [status, setStatus] = useState<EsignStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messageOf = (e: unknown) =>
    e instanceof EsignApiError
      ? e.message
      : "No se pudo completar la operación. Intenta de nuevo.";

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStatus(await apiRef.current.fetchStatus());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const request = useCallback(async () => {
    setRequesting(true);
    setError(null);
    try {
      setStatus(await apiRef.current.requestSignature());
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setRequesting(false);
    }
  }, []);

  return { status, loading, requesting, error, refresh, request };
}
