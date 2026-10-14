/**
 * `/admisiones/:id/:actividad`: el formulario de una actividad de la valoración.
 *
 * Se abre en otra pestaña desde el expediente. Cada instrumento tiene su propio
 * formulario, borrador local automático y guardado explícito por instrumento.
 * "Marcar como completada" pide al backend que verifique lo obligatorio.
 */

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2, ChevronDown, Eye, Info, Loader2, Pencil } from "lucide-react";

import { apiFetch, API_ENDPOINTS } from "@/utils/api";
import { useAutosaveDraft } from "@/hooks/useAutosaveDraft";
import { useToast } from "@/hooks/use-toast";
import { Toast } from "@/components/ui/Toast";
import { SubSection } from "@/components/ui/SubSection";
import { LoadingState } from "@/components/ui/LoadingState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { outlineBtnClass, primaryBtnClass } from "@/components/ui/formStyles";
import { cardClass, dataLabelClass, dataValueClass, metaTextClass, titleClass } from "@/components/ui/textStyles";
import type { SectionValues } from "@/components/ui/fields/types";
import {
  NodeView,
  ExamResultTable,
  SELF_READONLY,
  toFormValues,
  toServerValues,
} from "@/components/admisiones/valoracion/blocks";
import { ExamStageDialog } from "@/components/admisiones/valoracion/ExamStageDialog";
import { PsychStageDialog } from "@/components/admisiones/valoracion/PsychStageDialog";
import {
  ACTIVITY_LABELS,
  formatWhen,
  instrumentLabel,
  walkNodes,
  type ActivityDetail,
  type AnswerKey,
  type Instrument,
} from "@/components/admisiones/valoracion/types";

type Flash = (type: "success" | "error", msg: string) => void;

interface DraftMeta {
  baseVersion: number;
}

function meaningfulValues(value: unknown): unknown {
  if (typeof value === "string") return value.trim() || undefined;
  if (Array.isArray(value)) return value.length ? value.map(meaningfulValues) : undefined;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => [key, meaningfulValues(item)] as const)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value === null ? undefined : value;
}

function ActivityData({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0">
    <dt className={dataLabelClass}>{label}:</dt>
    <dd className={dataValueClass}>{children}</dd>
  </div>;
}

/** Identificación legible de la actividad, sin códigos internos de las plantillas. */
export function ActivityHeader({ detail, onChangeExam, onChangePsych }: { detail: ActivityDetail; onChangeExam: () => void; onChangePsych: () => void }) {
  const { activity, application } = detail;
  const ages = detail.package.ages;
  const targetAge = ages?.length === 2 ? `${ages[0] === ages[1] ? ages[0] : ages.join("–")} años` : null;
  const done = activity.status === "COMPLETADA";
  return (
    <header className={`${cardClass} space-y-4 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`${titleClass} text-2xl`}>{activity.label}</h1>
          {detail.exam?.route_label && <p className={`${metaTextClass} mt-1`}>Ruta docente: {detail.exam.route_label}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <span className={`badge badge-soft ${done ? "badge-success" : "badge-info"}`}>{activity.status_label}</span>
          {!detail.can_edit && <span className="badge badge-ghost">Solo lectura</span>}
          {detail.exam?.can_change && (
            <button type="button" onClick={onChangeExam} className={`${outlineBtnClass} btn-sm gap-2`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Cambiar examen
            </button>
          )}
          {detail.psych_stage?.can_change && (
            <button type="button" onClick={onChangePsych} className={`${outlineBtnClass} btn-sm gap-2`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Cambiar etapa psicológica
            </button>
          )}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 border-t border-base-300 pt-4 sm:grid-cols-2">
        <ActivityData label="Aspirante">{application.applicant_name}</ActivityData>
        <ActivityData label="Grado solicitado">{application.grade || "Sin dato"}</ActivityData>
        <ActivityData label="Edad del aspirante">{application.age || "Sin dato"}</ActivityData>
        {targetAge && <ActivityData label="Edad objetivo">{targetAge}</ActivityData>}
        <ActivityData label="Asignado a">{activity.assigned_to_name || "Sin asignar"}</ActivityData>
        <ActivityData label="Fecha programada">{activity.scheduled_at ? (
          <time dateTime={activity.scheduled_at}>{formatWhen(activity.scheduled_at)}</time>
        ) : "Sin programar"}</ActivityData>
      </dl>
      {done && (
        <p className="flex items-center gap-2 text-sm text-success">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          Completada por {activity.completed_by_name} el {formatWhen(activity.completed_at)}.
        </p>
      )}
    </header>
  );
}

function ApplicationGuidance({ detail }: { detail: ActivityDetail }) {
  const [referencesOpen, setReferencesOpen] = useState(false);
  const referencesId = useId();
  const references = Object.entries(detail.methodology.age_references ?? {});
  if (!detail.exam && !detail.package.central_rule && references.length === 0) return null;

  return (
    <section aria-labelledby="application-guidance-title" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 space-y-2">
          <h2 id="application-guidance-title" className="font-medium text-base-content">Guía de aplicación</h2>
          {detail.exam && (
            <p className="text-sm text-base-content/80">
              El estudiante responde en el cuadernillo impreso. Aquí registras la calificación y adjuntas la hoja escaneada como evidencia.
            </p>
          )}
          {detail.package.central_rule && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-base-content/70">{detail.package.central_rule}</p>
          )}
        </div>
      </div>
      {references.length > 0 && (
        <div className="border-t border-base-300">
          <h3>
            <button
              type="button"
              onClick={() => setReferencesOpen((open) => !open)}
              aria-expanded={referencesOpen}
              aria-controls={referencesId}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-primary transition-colors hover:bg-base-200/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-5"
            >
              Referencias de interpretación por edad
              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${referencesOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </h3>
          <div className={`grid transition-all duration-300 ease-in-out motion-reduce:transition-none ${referencesOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
            <div id={referencesId} role="region" aria-label="Referencias de interpretación por edad" className="overflow-hidden" {...(referencesOpen ? {} : { inert: "" })}>
              <dl className="grid gap-4 border-t border-base-300 px-4 py-4 text-sm sm:grid-cols-3 sm:px-5">
                {references.map(([age, reference]) => (
                  <div key={age}>
                    <dt className="font-semibold text-base-content">{age} años</dt>
                    <dd className="mt-1 leading-relaxed text-base-content/70">{reference}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function InstrumentCard({
  instrument,
  detail,
  open,
  onToggle,
  onDetail,
  answerKey,
  flash,
  onReference,
  onPendingChange,
}: {
  instrument: Instrument;
  detail: ActivityDetail;
  open: boolean;
  onToggle: () => void;
  onDetail: (d: ActivityDetail) => void;
  answerKey: AnswerKey | null;
  flash: Flash;
  onReference: (id: string) => void;
  onPendingChange: (id: string, pending: boolean) => void;
}) {
  const label = instrumentLabel(instrument);
  const canEdit = detail.can_edit;
  const attachmentOnly = !!instrument.children?.length && instrument.children.every((block) => block.type === "attachment");
  const serverValues = toFormValues(instrument, detail.answers[instrument.id] ?? {});
  const form = useForm<SectionValues>({ defaultValues: serverValues });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const savingRef = useRef(false);
  const versionRef = useRef(detail.data_versions[instrument.id] ?? 0);
  const draft = useAutosaveDraft<SectionValues, DraftMeta>({
    key: `valoracion:${detail.schema_revision}:${detail.application.id}:${detail.activity.kind}:${detail.package.code}:${detail.package.version}:${detail.exam?.revision ?? "inicial"}:${instrument.id}`,
    enabled: canEdit && !attachmentOnly,
  });

  useEffect(() => {
    if (detail.activity.status === "COMPLETADA") draft.discard();
  }, [detail.activity.status, draft.discard]);

  // El borrador se separa por UUID, actividad, paquete, revisión e instrumento.
  // Nunca se descarta por una versión distinta: el profesional decide si lo guarda.
  useEffect(() => {
    if (!canEdit || attachmentOnly) return;
    const stored = draft.peekDraft();
    if (!stored) return;
    if (JSON.stringify(meaningfulValues(stored.value)) === JSON.stringify(meaningfulValues(serverValues))) {
      draft.discard();
      return;
    }
    form.reset(stored.value, { keepDefaultValues: true });
    setRestored(true);
    onPendingChange(instrument.id, true);
    if (stored.meta?.baseVersion !== versionRef.current) {
      setSaveError("El servidor cambió desde que se creó este borrador. Revisa las respuestas antes de guardarlo.");
    }
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (attachmentOnly) return;
    const { unsubscribe } = form.watch((values, { name }) => {
      if (name === undefined || !form.formState.isDirty) return;
      draft.push(values as SectionValues, { baseVersion: versionRef.current });
      setSaveError(null);
      onPendingChange(instrument.id, true);
    });
    return unsubscribe;
    // `form` y `draft` mantienen identidad entre renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (savingRef.current || !canEdit || attachmentOnly) return;
    savingRef.current = true;
    setSaving(true);
    const snapshot = form.getValues();
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsActivity(detail.application.id, detail.activity.slug), {
        method: "PATCH",
        body: JSON.stringify({
          instrument: instrument.id,
          schema_revision: detail.schema_revision,
          data: toServerValues(instrument, snapshot),
          version: versionRef.current,
          package_code: detail.package.code,
          package_version: detail.package.version,
          exam_revision: detail.exam?.revision,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSaveError(null);
        const next = data as ActivityDetail;
        versionRef.current = next.data_versions[instrument.id] ?? versionRef.current + 1;
        const confirmed = toFormValues(instrument, next.answers[instrument.id] ?? {});
        if (JSON.stringify(meaningfulValues(snapshot)) !== JSON.stringify(meaningfulValues(confirmed))) {
          setSaveError("El servidor no confirmó todas las respuestas. Se conservan en este dispositivo; revisa el instrumento.");
          onPendingChange(instrument.id, true);
        } else if (JSON.stringify(form.getValues()) === JSON.stringify(snapshot)) {
          form.reset(snapshot);
          draft.discard();
          setRestored(false);
          onPendingChange(instrument.id, false);
          flash("success", "Instrumento guardado exitosamente.");
        } else {
          draft.push(form.getValues(), { baseVersion: versionRef.current });
          onPendingChange(instrument.id, true);
          flash("success", "Instrumento guardado. Hay cambios posteriores pendientes.");
        }
        onDetail(next);
      } else if (res.status === 409) {
        setSaveError("Este instrumento cambió en otro lugar. Recarga la página antes de continuar.");
        flash("error", "Este instrumento se guardó desde otro lugar. Recarga la página para ver lo último.");
      } else {
        setSaveError(typeof data?.detail === "string" ? data.detail : "No pudimos guardar el instrumento.");
        flash("error", typeof data?.detail === "string" ? data.detail : "No pudimos guardar el instrumento.");
      }
    } catch {
      setSaveError("No pudimos conectar con el servidor.");
      flash("error", "No pudimos conectar con el servidor.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const saved = attachmentOnly ? detail.has_attachment : (detail.data_versions[instrument.id] ?? 0) > 0;
  const status = saved && (attachmentOnly || !form.formState.isDirty) ? "complete" : "incomplete";

  return (
    <SubSection
      id={`inst-${instrument.id}`}
      title={label}
      headingLevel={2}
      subtitle={restored ? "Tienes cambios sin guardar recuperados en este dispositivo." : undefined}
      open={open}
      onToggle={onToggle}
      status={canEdit ? status : undefined}
    >
      <div className="space-y-6">
        {(instrument.children ?? []).map((block) => {
          const view = (
            <NodeView
              node={block}
              headingLevel={3}
              control={form.control}
              register={form.register}
              setValue={form.setValue}
              detail={detail}
              canEdit={canEdit}
              answerKey={answerKey}
              onDetail={onDetail}
              flash={flash}
              onReference={onReference}
            />
          );
          return SELF_READONLY.has(block.type) ? (
            <div key={block.id}>{view}</div>
          ) : (
            <fieldset key={block.id} disabled={!canEdit} className="min-w-0">
              {view}
            </fieldset>
          );
        })}

        {canEdit && !attachmentOnly && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-4">
          <div role="status" className={saveError ? "text-sm text-error" : metaTextClass}>
            {saveError || (saving ? "Guardando en el servidor…" : form.formState.isDirty ? "Borrador en este dispositivo · pendiente de guardar" : saved ? "Guardado en el servidor" : "Sin respuestas guardadas")}
          </div>
          <button type="button" onClick={() => { void save(); }} disabled={saving || (!form.formState.isDirty && !saveError)} className={primaryBtnClass}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? "Guardando…" : "Guardar instrumento"}
          </button>
        </div>}
      </div>
    </SubSection>
  );
}

/** Para el consolidado: el resultado del examen y enlaces a las entrevistas. */
function SourcesPanel({ detail }: { detail: ActivityDetail }) {
  if (!detail.sources) return null;
  const { exam, exam_validity, teacher_package } = detail.sources;
  const base = `/admisiones/${detail.application.id}`;
  return (
    <div className={`${cardClass} space-y-4 p-5`}>
      <h2 className={titleClass}>Fuentes para integrar</h2>
      <p className={metaTextClass}>
        Componente docente aplicado: {teacher_package.title}{teacher_package.route_label ? ` · ${teacher_package.route_label}` : ""}.
      </p>
      {exam_validity?.level && <p className={metaTextClass}>Validez: {exam_validity.level}{exam_validity.reason ? ` · ${exam_validity.reason}` : ""}</p>}
      <div className="flex flex-wrap gap-2">
        {[
          ["entrevista-familiar", ACTIVITY_LABELS.ENTREVISTA_FAMILIAR],
          ["entrevista-aspirante", ACTIVITY_LABELS.ENTREVISTA_ASPIRANTE],
          ["examen", teacher_package.label],
        ].map(([slug, label]) => (
          <a key={slug} href={`${base}/${slug}`} target="_blank" rel="noreferrer" className={`${outlineBtnClass} btn-sm`}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            {label}
          </a>
        ))}
      </div>
      {detail.exam?.structure || exam ? (
        <div>
          <p className={metaTextClass}>
            Resultado del examen
            {exam_validity?.level ? ` · validez ${exam_validity.level}` : ""}
          </p>
          {detail.exam?.structure ? (
            <ExamResultTable structure={detail.exam.structure} result={exam} />
          ) : (
            <p className="mt-1 text-sm">
              {exam ? `${exam.total} / ${exam.max}${exam.band ? ` · ${exam.band.label}` : ""}` : "Sin calificar."}
            </p>
          )}
        </div>
      ) : null}
      {!!exam?.methodology_warnings?.length && (
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
          <p className="font-medium">Observaciones de la metodología</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{exam.methodology_warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

export default function ActividadPage() {
  const { id = "", actividad = "" } = useParams();
  const appId = id;
  const [detail, setDetail] = useState<ActivityDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [answerKey, setAnswerKey] = useState<AnswerKey | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [changingExam, setChangingExam] = useState(false);
  const [changingPsych, setChangingPsych] = useState(false);
  const [pendingInstruments, setPendingInstruments] = useState<Set<string>>(new Set());
  const [completedInTab, setCompletedInTab] = useState(false);
  const { toast, flash } = useToast();

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsActivity(appId, actividad));
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const d = data as ActivityDetail;
        setDetail(d);
        setOpen((prev) => (prev.size ? prev : new Set([d.instruments[0]?.id].filter(Boolean) as string[])));
      } else {
        setError(typeof data?.detail === "string" ? data.detail : "No encontramos esta actividad.");
      }
    } catch {
      setError("No pudimos conectar con el servidor.");
    }
  }, [appId, actividad]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (detail) document.title = `${detail.activity.label} · ${detail.application.applicant_name}`;
  }, [detail]);

  // La clave del examen se carga sola para quien puede verla (docente asignado y rectora):
  // la respuesta esperada va junto a cada pregunta.
  const canViewKey = !!detail?.exam?.can_view_key;
  useEffect(() => {
    setAnswerKey(null);
    if (!canViewKey) return;
    let active = true;
    apiFetch(API_ENDPOINTS.admissionsExamKey(appId))
      .then((res) => (res.ok ? res.json() : null))
      .then((key: AnswerKey | null) => {
        if (!active) return;
        if (key) setAnswerKey(key);
        else flash("error", "No pudimos cargar la clave del examen.");
      })
      .catch(() => { if (active) flash("error", "No pudimos cargar la clave del examen."); });
    return () => { active = false; };
  }, [canViewKey, appId, detail?.package.code, detail?.package.version, detail?.exam?.revision, flash]);

  const complete = async (): Promise<boolean> => {
    try {
      const res = await apiFetch(API_ENDPOINTS.admissionsActivityComplete(appId, actividad), { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDetail(data as ActivityDetail);
        flash("success", "Actividad completada.");
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel(`admision-valoracion:${appId}`);
          channel.postMessage({ type: "activity-completed", activity: actividad });
          channel.close();
        }
        window.close();
        setCompletedInTab(true);
        return true;
      }
      flash("error", typeof data?.detail === "string" ? data.detail : "No pudimos completar la actividad.");
      return false;
    } catch {
      flash("error", "No pudimos conectar con el servidor.");
      return false;
    }
  };

  if (error) {
    return (
      <div role="alert" className="mx-auto flex max-w-3xl items-start gap-3 rounded-lg border border-error/25 bg-error/5 p-6">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
        <p className="font-medium text-base-content">{error}</p>
      </div>
    );
  }
  if (!detail) return <LoadingState label="Cargando actividad…" />;

  const { activity } = detail;
  const incompleteInstruments = detail.instruments.filter((instrument) =>
    detail.missing.some((message) => message.startsWith(`${instrumentLabel(instrument)}: `))
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <Toast toast={toast} />

      {completedInTab && (
        <div role="status" className="rounded-lg border border-success/30 bg-success/10 p-4 text-sm">
          Actividad completada. Si el navegador no cerró esta pestaña, vuelve a la pestaña del expediente en Valoración o{" "}
          <a href="/admisiones" className="font-medium text-primary underline">abre Admisiones</a>.
        </div>
      )}

      <ActivityHeader detail={detail} onChangeExam={() => setChangingExam(true)} onChangePsych={() => setChangingPsych(true)} />
      <ApplicationGuidance detail={detail} />

      <SourcesPanel detail={detail} />
      {!!detail.exam?.structure?.methodology_warnings?.length && (
        <div className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm" role="status">
          <p className="font-medium">Observaciones de la metodología</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">{detail.exam.structure.methodology_warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </div>
      )}

      <div className="space-y-4">
        {detail.instruments.map((inst) => (
          <InstrumentCard
            key={`${detail.package.code}:${detail.package.version}:${detail.exam?.revision ?? "inicial"}:${inst.id}`}
            instrument={inst}
            detail={detail}
            open={open.has(inst.id)}
            onToggle={() =>
              setOpen((prev) => prev.has(inst.id) ? new Set() : new Set([inst.id]))
            }
            onDetail={setDetail}
            answerKey={answerKey}
            flash={flash}
            onPendingChange={(instrumentId, pending) => setPendingInstruments((prev) => {
              const next = new Set(prev);
              if (pending) next.add(instrumentId); else next.delete(instrumentId);
              return next;
            })}
            onReference={(referenceId) => {
              const target = detail.instruments.find((instrument) => [...walkNodes([instrument])].some((node) => node.id === referenceId));
              if (!target) return;
              setOpen(new Set([target.id]));
              requestAnimationFrame(() => {
                const element = document.getElementById(referenceId);
                const reading = element instanceof HTMLDetailsElement ? element : element?.closest("details");
                if (reading instanceof HTMLDetailsElement) reading.open = true;
                element?.scrollIntoView({ behavior: "smooth", block: "center" });
              });
            }}
          />
        ))}
      </div>

      {detail.can_edit && (
        <div className={`${cardClass} space-y-3 p-5`}>
          {detail.missing.length > 0 ? (
            <div>
              <p className="font-medium text-base-content">Falta para completar</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-base-content/70">
                {incompleteInstruments.map((instrument) => (
                  <li key={instrument.id}>{instrumentLabel(instrument)}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className={metaTextClass}>Todo lo obligatorio está diligenciado y guardado.</p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={detail.missing.length > 0 || pendingInstruments.size > 0}
              className="btn btn-success gap-2 text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              Marcar como completada
            </button>
          </div>
        </div>
      )}

      {detail.exam && (
        <ExamStageDialog
          id={appId}
          isOpen={changingExam}
          current={detail.exam.stage}
          currentRoute={detail.exam.route}
          options={detail.exam.stages.options}
          onClose={() => setChangingExam(false)}
          flash={flash}
          onDone={() => {
            setChangingExam(false);
            setAnswerKey(null);
            setPendingInstruments(new Set());
            load();
          }}
        />
      )}
      {detail.psych_stage && <PsychStageDialog
        id={appId}
        isOpen={changingPsych}
        current={detail.psych_stage.stage}
        options={detail.psych_stage.stages.options}
        onClose={() => setChangingPsych(false)}
        onDone={() => { setChangingPsych(false); setPendingInstruments(new Set()); load(); }}
        flash={flash}
      />}

      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={complete}
        tone="success"
        title="Marcar como completada"
        confirmText="Completar"
        pendingText="Completando…"
      >
        <p>
          Después de completar <strong>{activity.label}</strong> ya no se puede editar; solo
          la rectora puede reabrirla. Revisa que todo esté guardado.
        </p>
      </ConfirmDialog>
    </div>
  );
}
