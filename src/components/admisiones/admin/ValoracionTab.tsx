/**
 * Pestaña "Valoración" del expediente (reemplaza a Evaluación y Decisión).
 *
 * - La rectora asigna paquete, responsables y fechas: el formulario va directo en la
 *   pestaña y sus botones en el pie del expediente (portal a `footerSlot`), sin recuadro
 *   propio dentro del modal.
 * - Todos ven las actividades con su responsable, fecha y estado; quien puede abrir una la
 *   abre en otra pestaña (`/admisiones/:id/:actividad`).
 * La decisión de la rectora vive en la pestaña "Avanzar" (`DecisionSection`).
 */

import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Eye, Pencil, RotateCcw } from "lucide-react";

import { apiFetch, API_ENDPOINTS } from "@/utils/api";
import { ExamStageDialog } from "@/components/admisiones/valoracion/ExamStageDialog";
import { FormInput, FormSelect, FormGrid } from "@/components/ui/FormDialog";
import { BusyLabel } from "@/components/ui/BusyLabel";
import { LoadingState } from "@/components/ui/LoadingState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { outlineBtnClass, primaryBtnClass } from "@/components/ui/formStyles";
import { timeOptionsWith } from "@/components/ui/timeOptions";
import { cardTitleClass, itemTitleClass, metaTextClass } from "@/components/ui/textStyles";
import type { FlashFn } from "@/components/admisiones/admin/adminTypes";
import {
  ACTIVITY_LABELS,
  formatWhen,
  type ActivityKind,
  type ActivityRow,
  type AssignableUser,
  type EvaluationSummary,
} from "@/components/admisiones/valoracion/types";

interface Perms {
  canScheduleInterviews?: boolean;
}

const SCHEDULED: ActivityKind[] = ["ENTREVISTA_FAMILIAR", "ENTREVISTA_ASPIRANTE", "EXAMEN"];
const MODALITY_OPTIONS = [
  { value: "VIRTUAL", label: "Virtual (Teams)" },
  { value: "PRESENCIAL", label: "Presencial" },
];
const STATUS_BADGE: Record<ActivityRow["status"], string> = {
  PENDIENTE: "badge-ghost",
  PROGRAMADA: "badge-info badge-soft",
  EN_CURSO: "badge-warning badge-soft",
  COMPLETADA: "badge-success badge-soft",
};

const ACTIVITY_GROUPS: { id: string; title: string; kinds: ActivityKind[] }[] = [
  { id: "psicologia", title: "Psicología", kinds: ["ENTREVISTA_FAMILIAR", "ENTREVISTA_ASPIRANTE", "CONSOLIDADO"] },
  { id: "docencia", title: "Docencia", kinds: ["EXAMEN"] },
  { id: "comite", title: "Comité de Admisiones", kinds: ["CONCEPTO"] },
];

const ACTIVITY_TITLES: Partial<Record<ActivityKind, string>> = {
  ENTREVISTA_FAMILIAR: "Entrevista familiar",
  ENTREVISTA_ASPIRANTE: "Entrevista con el aspirante",
  CONSOLIDADO: "Informe consolidado interdisciplinario",
  CONCEPTO: "Concepto de admisión",
};

/** Etiqueta y valor permanecen juntos al envolver nombres o fechas largos. */
function DetailLine({ label, children, prominent = false }: { label: string; children: ReactNode; prominent?: boolean }) {
  return (
    <div className={`flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${prominent ? "text-base" : "text-sm"}`}>
      <dt className={prominent ? "font-semibold text-base-content" : "font-semibold text-base-content/70"}>{label}:</dt>
      <dd className={`min-w-0 break-words ${prominent ? "text-base-content" : "text-base-content/70"}`}>{children}</dd>
    </div>
  );
}

/** Vista de la asignación: datos legibles y actividades agrupadas por equipo responsable. */
export function AssignedEvaluation({ summary, editing, onEdit, onOpen, onChangeExam, onReopen, children }: {
  summary: EvaluationSummary;
  editing: boolean;
  onEdit: () => void;
  onOpen: (slug: string) => void;
  onChangeExam: () => void;
  onReopen: (kind: ActivityKind) => void;
  children?: ReactNode;
}) {
  const ids = useId();
  const evaluation = summary.evaluation;
  const firstAssignment = summary.can_assign && !evaluation;
  return (
    <div className="space-y-6">
      {!firstAssignment && (evaluation ? (
        <header className="flex flex-col items-start gap-4 border-b border-base-300 pb-5 sm:flex-row sm:justify-between">
          <dl className="min-w-0 flex-1 space-y-2">
            <DetailLine label="Valoración" prominent>{evaluation.stage_label}</DetailLine>
            <DetailLine label="Examen" prominent>{evaluation.exam_stage_label}</DetailLine>
            {evaluation.exam_route_label && <DetailLine label="Ruta docente">{evaluation.exam_route_label}</DetailLine>}
            {evaluation.assigned_by_name && <DetailLine label="Asignado por">{evaluation.assigned_by_name}</DetailLine>}
            {evaluation.assigned_at && <DetailLine label="Fecha de asignación">{formatWhen(evaluation.assigned_at)}</DetailLine>}
            {evaluation.round > 1 && <DetailLine label="Ronda">{evaluation.round}</DetailLine>}
          </dl>
          {summary.can_assign && !editing && (
            <button type="button" onClick={onEdit} className={`${outlineBtnClass} shrink-0`}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Editar asignación
            </button>
          )}
        </header>
      ) : (
        <p className={metaTextClass}>
          Para asignar la valoración, primero envía la solicitud al paso Valoración desde Avanzar.
        </p>
      ))}

      {children}

      {ACTIVITY_GROUPS.map((group) => {
        const activities = group.kinds.flatMap((kind) => summary.activities.filter((a) => a.kind === kind));
        if (!activities.length) return null;
        const headingId = `${ids}-${group.id}`;
        return (
          <section key={group.id} aria-labelledby={headingId}>
            <h3 id={headingId} className={`${cardTitleClass} border-b border-base-300 pb-2`}>{group.title}</h3>
            <ul className="divide-y divide-base-300">
              {activities.map((a) => {
                const title = ACTIVITY_TITLES[a.kind] ?? a.label;
                const canFill = a.is_mine && a.status !== "COMPLETADA";
                const OpenIcon = canFill ? Pencil : Eye;
                const openLabel = canFill ? "Diligenciar" : "Ver";
                return (
                  <li key={a.kind} className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h4 className={itemTitleClass}>{title}</h4>
                        <span className={`badge badge-sm whitespace-nowrap ${STATUS_BADGE[a.status]}`}>{a.status_label}</span>
                        {a.is_mine && <span className="badge badge-sm badge-primary badge-soft whitespace-nowrap">A tu cargo</span>}
                      </div>
                      <dl className="mt-2 space-y-1">
                        <DetailLine label="Responsable">{a.assigned_to_name || "Sin asignar"}</DetailLine>
                        {a.kind === "EXAMEN" && evaluation && (
                          <>
                            <DetailLine label="Paquete">{evaluation.exam_stage_label}</DetailLine>
                            {evaluation.exam_route_label && <DetailLine label="Ruta">{evaluation.exam_route_label}</DetailLine>}
                          </>
                        )}
                        {a.has_schedule && (a.scheduled_at ? (
                          <>
                            <DetailLine label="Cita"><time dateTime={a.scheduled_at}>{formatWhen(a.scheduled_at)}</time></DetailLine>
                            <DetailLine label="Modalidad">{a.modality === "VIRTUAL" ? "Virtual" : "Presencial"}</DetailLine>
                          </>
                        ) : <DetailLine label="Cita">Sin programar</DetailLine>)}
                      </dl>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end" aria-label={`Acciones de ${title}`}>
                      {a.kind === "EXAMEN" && summary.can_change_exam && (
                        <button type="button" onClick={onChangeExam} className={outlineBtnClass}
                          title="Cambiar examen" aria-label="Cambiar el paquete del examen">
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          Cambiar examen
                        </button>
                      )}
                      {summary.can_assign && a.status === "COMPLETADA" && (
                        <button type="button" onClick={() => onReopen(a.kind)} className={outlineBtnClass}
                          title="Reabrir actividad" aria-label={`Reabrir ${title}`}>
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          Reabrir
                        </button>
                      )}
                      {a.can_open && (
                        <button type="button" onClick={() => onOpen(a.slug)} className={outlineBtnClass}
                          title={openLabel} aria-label={`${openLabel} ${title}`}>
                          <OpenIcon className="h-4 w-4" aria-hidden="true" />
                          {openLabel}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** ISO del servidor → fecha ("AAAA-MM-DD") y hora ("HH:mm") en hora local. */
function splitLocal(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

interface Slot {
  date: string;
  time: string;
  modality: string;
  meeting_link: string;
}

/** El examen académico solo es presencial (el backend lo exige igual). */
const IN_PERSON_ONLY: ActivityKind[] = ["EXAMEN"];

// ---------------------------------------------------------------------------
// Asignación

function AssignForm({
  id,
  summary,
  onSaved,
  onCancel,
  flash,
  footerSlot,
  onFooterInUse,
}: {
  id: string;
  summary: EvaluationSummary;
  onSaved: (s: EvaluationSummary) => void;
  /** Pie del expediente, donde van "Cancelar" y "Guardar asignación". */
  footerSlot: HTMLDivElement | null;
  onFooterInUse: (inUse: boolean) => void;
  /** Sin `onCancel` (primera asignación) no hay botón Cancelar: no hay a qué volver. */
  onCancel?: () => void;
  flash: FlashFn;
}) {
  const byKind = new Map(summary.activities.map((a) => [a.kind, a]));
  const [users, setUsers] = useState<Record<string, AssignableUser[]> | null>(null);
  const [stage, setStage] = useState(summary.evaluation?.stage ?? summary.stages.suggested ?? "");
  // El examen sigue al paquete mientras no lo cambien a mano (el docente puede cambiarlo
  // después, ver `ExamStageDialog`).
  const [examStage, setExamStage] = useState(
    summary.evaluation?.exam_stage ?? summary.evaluation?.stage ?? summary.stages.suggested ?? "",
  );
  const [examTouched, setExamTouched] = useState(false);
  const [examRoute, setExamRoute] = useState(
    summary.evaluation?.exam_route ?? summary.exam_stages.options.find((o) => o.value === examStage)?.suggested_route ?? "",
  );
  const chooseExam = (value: string) => {
    setExamStage(value);
    setExamRoute(summary.exam_stages.options.find((o) => o.value === value)?.suggested_route ?? "");
  };
  const chooseStage = (value: string) => {
    setStage(value);
    if (!examTouched) chooseExam(value);
  };
  const [psych, setPsych] = useState(String(byKind.get("ENTREVISTA_FAMILIAR")?.assigned_to ?? ""));
  const [teacher, setTeacher] = useState(String(byKind.get("EXAMEN")?.assigned_to ?? ""));
  const [committee, setCommittee] = useState(String(byKind.get("CONCEPTO")?.assigned_to ?? ""));
  const [slots, setSlots] = useState<Record<string, Slot>>(() =>
    Object.fromEntries(
      SCHEDULED.map((k) => {
        const a = byKind.get(k);
        return [k, {
          ...splitLocal(a?.scheduled_at ?? null),
          modality: IN_PERSON_ONLY.includes(k) ? "PRESENCIAL" : (a?.modality ?? "VIRTUAL"),
          meeting_link: a?.meeting_link ?? "",
        }];
      }),
    ),
  );
  const [saving, setSaving] = useState(false);
  const formId = useId();

  // Mientras el formulario está abierto, el pie del expediente muestra sus botones.
  useEffect(() => {
    onFooterInUse(true);
    return () => onFooterInUse(false);
  }, [onFooterInUse]);

  useEffect(() => {
    apiFetch(API_ENDPOINTS.admissionsAssignableUsers)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setUsers(data ?? { psychologists: [], teachers: [], committee: [] }))
      .catch(() => setUsers({ psychologists: [], teachers: [], committee: [] }));
  }, []);

  const setSlot = (kind: string, patch: Partial<Slot>) =>
    setSlots((prev) => ({ ...prev, [kind]: { ...prev[kind], ...patch } }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // La hora es un Select (no un campo nativo): el navegador no la valida solo.
    const incomplete = SCHEDULED.find((k) => !slots[k].date || !slots[k].time);
    if (incomplete) {
      flash("error", `Falta la fecha o la hora de: ${ACTIVITY_LABELS[incomplete]}.`);
      return;
    }
    setSaving(true);
    const assignee = (kind: ActivityKind) =>
      Number(kind === "EXAMEN" ? teacher : kind === "CONCEPTO" ? committee : psych) || null;
    const activities = Object.fromEntries(
      (Object.keys(ACTIVITY_LABELS) as ActivityKind[]).map((kind) => {
        const slot = slots[kind];
        return [kind, {
          assigned_to: assignee(kind),
          ...(slot
            ? {
                scheduled_at: new Date(`${slot.date}T${slot.time}`).toISOString(),
                modality: IN_PERSON_ONLY.includes(kind) ? "PRESENCIAL" : slot.modality,
                meeting_link: slot.meeting_link,
              }
            : {}),
        }];
      }),
    );
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsEvaluation(id), {
        method: "PUT",
        body: JSON.stringify({ stage, exam_stage: examStage, exam_route: examStage === "E2" ? examRoute : undefined, activities }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        flash("success", "Valoración asignada. Avisamos a los responsables y a la familia.");
        onSaved(data as EvaluationSummary);
      } else {
        flash("error", typeof data?.detail === "string" ? data.detail : "Revisa los datos de la asignación.");
      }
    } catch {
      flash("error", "No pudimos conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  if (!users) return <LoadingState compact label="Cargando responsables…" />;

  const toOptions = (list: AssignableUser[]) => list.map((u) => ({ value: String(u.id), label: u.name }));
  const toStageOptions = (stages: EvaluationSummary["stages"]) =>
    stages.options
      .filter((o) => o.available)
      .map((o) => ({ value: o.value, label: o.value === stages.suggested ? `${o.label} · sugerido` : o.label }));
  const stageOptions = toStageOptions(summary.stages);
  const examStageOptions = toStageOptions(summary.exam_stages);
  const pending = summary.stages.options.filter((o) => !o.available).map((o) => o.value);

  return (
    <form id={formId} onSubmit={submit} className="space-y-5">
      <h3 className={cardTitleClass}>{summary.evaluation ? "Editar asignación" : "Asignar valoración"}</h3>

      <FormGrid>
        <FormSelect
          label="Paquete"
          value={stage}
          onChange={chooseStage}
          options={stageOptions}
          placeholder="Elige el paquete"
          emptyText="No hay paquetes disponibles."
          required
          hint={`Edad del aspirante: ${summary.stages.age || "sin fecha de nacimiento"}.${pending.length ? ` Aún no disponibles: ${pending.join(", ")}.` : ""}`}
        />
        <FormSelect
          label="Examen"
          value={examStage}
          onChange={(v) => {
            chooseExam(v);
            setExamTouched(true);
          }}
          options={examStageOptions}
          placeholder="Elige el examen"
          emptyText="No hay exámenes disponibles."
          required
          hint="Por defecto, el del paquete. El docente lo puede cambiar después si el aspirante necesita el de otra edad."
        />
        {examStage === "E2" && (
          <FormSelect label="Ruta del componente docente" value={examRoute} onChange={setExamRoute}
            options={summary.exam_stages.options.find((o) => o.value === examStage)?.routes ?? []}
            placeholder="Elige la ruta" required hint="A los 5 años: no escrita. A los 6–7: examen escrito." />
        )}
        <FormSelect
          label="Psicóloga"
          value={psych}
          onChange={setPsych}
          options={toOptions(users.psychologists)}
          placeholder="Elige a la psicóloga"
          emptyText="No hay funcionarios de Psicología para mostrar."
          required
          hint="Hace las entrevistas y el consolidado."
        />
        <FormSelect
          label="Docente"
          value={teacher}
          onChange={setTeacher}
          options={toOptions(users.teachers)}
          placeholder="Elige al docente"
          emptyText="No hay docentes para mostrar."
          required
          hint="Aplica y registra el componente docente presencial: escrito o no escrito según el paquete."
        />
        <FormSelect
          label="Responsable del concepto"
          value={committee}
          onChange={setCommittee}
          options={toOptions(users.committee)}
          placeholder="Elige quién lo registra"
          emptyText="No hay funcionarios para mostrar."
          required
          hint="Registra el concepto después de la reunión del Comité."
        />
      </FormGrid>

      <div className="space-y-4">
        {SCHEDULED.map((kind) => {
          const inPerson = IN_PERSON_ONLY.includes(kind);
          return (
            <fieldset key={kind} className="rounded-lg bg-base-200/60 p-4">
              <legend className="px-1 text-sm font-medium text-base-content">{ACTIVITY_LABELS[kind]}</legend>
              <FormGrid>
                <FormInput
                  label="Fecha"
                  type="date"
                  required
                  value={slots[kind].date}
                  onChange={(e) => setSlot(kind, { date: e.target.value })}
                />
                <FormSelect
                  label="Hora"
                  value={slots[kind].time}
                  onChange={(v) => setSlot(kind, { time: v })}
                  options={timeOptionsWith(slots[kind].time)}
                  placeholder="Elige la hora"
                  required
                />
                {inPerson ? (
                  <FormInput
                    label="Modalidad"
                    value="Presencial"
                    readOnly
                    aria-readonly="true"
                    hint="El examen académico se presenta en el colegio."
                  />
                ) : (
                  <FormSelect
                    label="Modalidad"
                    value={slots[kind].modality}
                    onChange={(v) => setSlot(kind, { modality: v })}
                    options={MODALITY_OPTIONS}
                  />
                )}
                <FormInput
                  label={inPerson ? "Lugar" : "Enlace de Teams o lugar"}
                  placeholder={inPerson ? "Salón o sede" : undefined}
                  value={slots[kind].meeting_link}
                  onChange={(e) => setSlot(kind, { meeting_link: e.target.value })}
                />
              </FormGrid>
            </fieldset>
          );
        })}
      </div>

      {/* Botones en el pie del expediente; `form={formId}` los enlaza a este formulario. */}
      {footerSlot &&
        createPortal(
          <>
            {onCancel && (
              <button type="button" onClick={onCancel} disabled={saving} className={outlineBtnClass}>
                Cancelar
              </button>
            )}
            <button type="submit" form={formId} disabled={saving || !stage || !examStage} className={primaryBtnClass}>
              <BusyLabel busy={saving} busyText="Guardando…">
                Guardar asignación
              </BusyLabel>
            </button>
          </>,
          footerSlot,
        )}
    </form>
  );
}

// ---------------------------------------------------------------------------

export function ValoracionTab({
  id,
  perms,
  flash,
  onChanged,
  footerSlot,
  onFooterInUse,
}: {
  id: string;
  perms: Perms;
  flash: FlashFn;
  onChanged: () => void;
  footerSlot: HTMLDivElement | null;
  onFooterInUse: (inUse: boolean) => void;
}) {
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState<ActivityKind | null>(null);
  const [changingExam, setChangingExam] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsEvaluation(id));
      if (res.ok) setSummary(await res.json());
    } catch {
      flash("error", "No pudimos cargar la valoración.");
    }
  }, [id, flash]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(`admision-valoracion:${id}`);
    channel.onmessage = (event) => {
      if (event.data?.type !== "activity-completed") return;
      load();
      onChanged();
      flash("success", "Actividad completada.");
      window.focus();
    };
    return () => channel.close();
  }, [id, load, onChanged, flash]);

  const reopen = async (kind: ActivityKind) => {
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsEvaluationReopen(id), {
        method: "POST",
        body: JSON.stringify({ activities: [kind] }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSummary(data as EvaluationSummary);
        flash("success", "Actividad reabierta.");
        onChanged();
        load();
        return true;
      } else {
        flash("error", typeof data?.detail === "string" ? data.detail : "No pudimos reabrir la actividad.");
        return false;
      }
    } catch {
      flash("error", "No pudimos conectar con el servidor.");
      return false;
    }
  };

  if (!summary) return <LoadingState compact label="Cargando valoración…" />;

  const open = (slug: string) => window.open(`/admisiones/${id}/${slug}`, "_blank", "noopener");
  // Habilitada y sin asignar: el formulario sale abierto de una vez, sin botón previo.
  const firstAssignment = summary.can_assign && !summary.evaluation;

  return (
    <div className="space-y-5">
      <AssignedEvaluation
        summary={summary}
        editing={editing}
        onEdit={() => setEditing(true)}
        onOpen={open}
        onChangeExam={() => setChangingExam(true)}
        onReopen={setConfirmReopen}
      >
        {(editing || firstAssignment) && (
          <AssignForm
            id={id}
            summary={summary}
            flash={flash}
            footerSlot={footerSlot}
            onFooterInUse={onFooterInUse}
            onCancel={firstAssignment ? undefined : () => setEditing(false)}
            onSaved={(s) => {
              setSummary(s);
              setEditing(false);
              onChanged();
            }}
          />
        )}
      </AssignedEvaluation>

      <ConfirmDialog
        isOpen={confirmReopen !== null}
        onClose={() => setConfirmReopen(null)}
        onConfirm={() => confirmReopen ? reopen(confirmReopen) : false}
        title="Reabrir actividad"
        confirmText="Reabrir actividad"
        pendingText="Reabriendo…"
      >
        <p>Se reabrirá <strong>{confirmReopen ? ACTIVITY_LABELS[confirmReopen] : "la actividad"}</strong> para permitir cambios.</p>
      </ConfirmDialog>

      {summary.evaluation && (
        <ExamStageDialog
          id={id}
          isOpen={changingExam}
          current={summary.evaluation.exam_stage}
          currentRoute={summary.evaluation.exam_route}
          options={summary.exam_stages.options}
          onClose={() => setChangingExam(false)}
          flash={flash}
          onDone={() => {
            setChangingExam(false);
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

export default ValoracionTab;
