import { useEffect, useState } from "react";

import { apiFetch, API_ENDPOINTS } from "@/utils/api";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { labelClass } from "@/components/ui/formStyles";
import type { StageOption } from "./types";

export function PsychStageDialog({ id, isOpen, current, options, onClose, onDone, flash }: {
  id: string;
  isOpen: boolean;
  current: string;
  options: StageOption[];
  onClose: () => void;
  onDone: () => void;
  flash: (type: "success" | "error", message: string) => void;
}) {
  const [stage, setStage] = useState(current);
  useEffect(() => { if (isOpen) setStage(current); }, [isOpen, current]);

  const submit = async () => {
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsPsychStage(id), {
        method: "POST", body: JSON.stringify({ stage }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash("error", typeof body?.detail === "string" ? body.detail : "No pudimos cambiar la etapa psicológica.");
        return false;
      }
      flash("success", "Etapa psicológica cambiada. Diligencia de nuevo las tres actividades.");
      onDone();
      return true;
    } catch {
      flash("error", "No pudimos conectar con el servidor.");
      return false;
    }
  };

  return <ConfirmDialog isOpen={isOpen} onClose={onClose} onConfirm={submit} tone="danger"
    title="Cambiar etapa psicológica" confirmText="Cambiar etapa" pendingText="Cambiando…"
    confirmDisabled={!stage || stage === current}>
    <label htmlFor="psych-stage" className={labelClass}>Etapa de la valoración psicológica</label>
    <Select id="psych-stage" value={stage} onChange={setStage}
      options={options.filter((option) => option.available).map((option) => ({ value: option.value, label: option.label }))}
      placeholder="Elige una etapa" emptyText="No hay etapas disponibles." />
    <p className="mt-3">Este cambio borrará las respuestas de entrevista familiar, entrevista al aspirante y consolidado. El examen docente se conserva.</p>
  </ConfirmDialog>;
}
