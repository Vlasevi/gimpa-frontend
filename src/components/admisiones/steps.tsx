/**
 * Pasos del wizard de solicitud de admisión.
 *
 * Cada paso edita **una sección** de `AdmissionApplication.data` y se guarda con
 * `PATCH { sections: { <clave>: {...} } }`.
 *
 * ⚠️ Los campos de Salud (`has_medical_condition`, `takes_medication`,
 * `has_diagnosis`, `receives_therapy`, `needs_learning_support`) deben conservar
 * estos nombres: son los que lee `apply_alert_rules` en el backend.
 *
 * Cada paso recibe `control`/`register`/`setValue`/`getValues` de un `useForm()` de
 * react-hook-form propio de esa sección (uno por sección, creado en
 * `SolicitudWizard.tsx`) en vez de `values`/`onChange`. Ver el comentario al tope de
 * `formFields.tsx` para el porqué de RHF en este módulo.
 *
 * Paso 2 de `docs/plan-schema-driven-fields.md` (gimpa-backend): los campos "simples"
 * de las 5 secciones (texto, select, yesno, checkbox-group, textarea condicionada) ya
 * no son JSX a mano — son arrays de `FieldDescriptor` resueltos por `<SchemaSection>`
 * (`@/components/ui/fields/registry`). Lo que NO es un campo (la cascada geo vive en
 * `guardianFields.tsx`; la auto-copia padre/madre→acudiente, el pre-llenado desde
 * `useAuth().user`, el acordeón interno y la decisión de modo Empresa) sigue siendo
 * código imperativo en `GuardiansStep`, sin cambios de comportamiento — ver el informe
 * `docs/paso0-informe-schema-driven-fields.md` para el porqué de cada decisión.
 */

import { useEffect, useRef, useState } from "react";
import {
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";

import { useAuth } from "@/components/Login/loginLogic";
import { EPS_LIST, BLOOD_ABO, BLOOD_RH } from "@/components/shared/formLists";

import { FieldGrid, labelClass, type SectionValues } from "./formFields";
import { GeoResidenceFields, PersonFields, WorkFields } from "./guardianFields";
import { Select } from "@/components/ui/Select";
import { SubSection } from "@/components/ui/SubSection";
import { SchemaSection } from "@/components/ui/fields/registry";
import type { FieldDescriptor } from "@/components/ui/fields/types";

export interface StepProps {
  control: Control<SectionValues>;
  register: UseFormRegister<SectionValues>;
  setValue: UseFormSetValue<SectionValues>;
  getValues: UseFormGetValues<SectionValues>;
  /** Valores actuales de la sección Residencia (para precargar la del padre/madre). */
  residence?: UseFormGetValues<SectionValues>;
}

// Grados del colegio (para "último grado cursado"). Coincide con `seed_grades`.
const GRADE_OPTIONS = [
  "Prejardín", "Jardín", "Transición", "Primero", "Segundo", "Tercero", "Cuarto",
  "Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo", "Undécimo", "Otro",
];

// Tipo de acudiente: los valores son los que ya se guardaban en `guardian_type`.
const GUARDIAN_TYPE_OPTIONS = [
  { value: "Padre", label: "El padre" },
  { value: "Madre", label: "La madre" },
  { value: "Otro", label: "Otra persona" },
  { value: "Empresa", label: "Una empresa" },
];

// Año del último grado cursado: de 3 años antes a 3 después del actual (se calcula al
// cargar, no se escribe a mano).
const THIS_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 7 }, (_, i) => String(THIS_YEAR - 3 + i));

// Motivo principal del cambio de colegio (texto acordado con el colegio).
const OTHER_CHANGE_REASON = "Otro motivo.";
const CHANGE_REASONS = [
  "Interés en una propuesta pedagógica diferente.",
  "Búsqueda de mayor acompañamiento académico.",
  "Búsqueda de mayor profundización o exigencia académica.",
  "Interés en otro enfoque de convivencia y formación.",
  "Búsqueda de un entorno que favorezca la adaptación escolar.",
  "Cambio de residencia o cercanía al hogar.",
  "Necesidad de una jornada u horario diferente.",
  "Organización económica familiar.",
  "Continuidad de estudios en el grado requerido.",
  "Motivos personales o familiares.",
  OTHER_CHANGE_REASON,
  "Prefiero no responder.",
];

// Opciones de ejemplo para QA: reemplazar cada lista por las opciones definitivas.
const ACADEMIC_DIFFICULTIES = [
  "Requiere refuerzo o acompañamiento académico.",
  "Dificultades de atención o aprendizaje.",
  "Dificultades en áreas específicas.",
  "Bajo rendimiento académico.",
];
const DISCIPLINARY_DIFFICULTIES = [
  "Ha recibido llamados de atención o medidas formativas.",
  "Incumplimiento de deberes escolares.",
  "Conflictos con docentes u otros miembros de la comunidad educativa.",
  "Dificultades de convivencia con compañeros.",
  "Incumplimiento de normas institucionales.",
];

const RELATIONSHIPS = ["Madre", "Padre", "Abuelo/a", "Tío/a", "Tutor/a legal", "Otro"];

// Sufijos de los campos de una persona / su residencia (para el auto-llenado del acudiente).
const PERSON_SUFFIXES = [
  "firstname1", "firstname2", "lastname1", "lastname2", "document_type",
    "id_number", "email", "phone", "is_working", "profession", "religion",
];
const RESIDENCE_SUFFIXES = [
  "address", "address_complement", "stratum", "country", "country_other",
  "department", "department_id", "city", "barrio", "barrio_other",
];

// ---------------------------------------------------------------- Residencia
export function ResidenceStep({ control, register, setValue }: StepProps) {
  return (
    <FieldGrid>
      <GeoResidenceFields prefix="" control={control} register={register} setValue={setValue} />
    </FieldGrid>
  );
}

// -------------------------------------------------------- Historial académico
export function AcademicHistoryStep({ control, register, setValue, getValues }: StepProps) {
  const [noSelected, setNoSelected] = useState(false);
  const previousSchool = useWatch({ control, name: "previous_school" });
  const firstIngreso = previousSchool === "N/A" && getValues("last_grade_completed") === "N/A";
  const hasHistoryAnswer = firstIngreso || noSelected || (typeof previousSchool === "string" && previousSchool.trim() !== "");
  const hasDifficulties = useWatch({ control, name: "difficulties.hasDificulties" });

  // Se infiere de los valores existentes: la pregunta no añade una clave al JSON.
  const chooseFirstIngreso = (isFirst: boolean) => {
    setNoSelected(!isFirst);
    if (isFirst === firstIngreso) return;
    const text = isFirst ? "N/A" : "";
    for (const name of [
      "previous_school", "last_grade_completed", "last_grade_other", "last_year",
      "change_reason", "change_reason_other",
    ]) {
      setValue(name, text, { shouldDirty: true });
    }
    setValue("repeated", isFirst
      ? { hasRepeated: "N/A", grade: "N/A", reason: "N/A" }
      : { hasRepeated: null, grade: "", reason: "" }, { shouldDirty: true });
    setValue("difficulties", isFirst
      ? { hasDificulties: "N/A", academic: "N/A", disciplinary: "N/A", onset_context: "N/A" }
      : { hasDificulties: null, academic: [], disciplinary: [], onset_context: "" },
      { shouldDirty: true });
  };

  useEffect(() => {
    if (hasDifficulties !== false) return;
    for (const name of ["difficulties.academic", "difficulties.disciplinary"]) {
      const selected = getValues(name);
      if (Array.isArray(selected) && selected.length > 0) {
        setValue(name, [], { shouldDirty: true });
      }
    }
    if (getValues("difficulties.onset_context")) {
      setValue("difficulties.onset_context", "" as never, { shouldDirty: true });
    }
  }, [hasDifficulties, getValues, setValue]);

  const schema: FieldDescriptor[] = [
    {
      type: "text",
      name: "previous_school",
      label: "Colegio anterior",
      placeholder: "Nombre de la institución",
      full: true,
    },

    { type: "select", name: "last_grade_completed", label: "Último grado cursado", options: GRADE_OPTIONS },
    {
      type: "text",
      name: "last_grade_other",
      label: "¿Cuál grado?",
      showWhen: { field: "last_grade_completed", equals: "Otro" },
    },

    { type: "select", name: "last_year", label: "Año en que lo cursó", options: YEAR_OPTIONS },
    {
      type: "select",
      name: "change_reason",
      label: "¿Cuál es el motivo principal por el que solicita el cambio de colegio?",
      placeholder: "Seleccione una opción",
      hint:
        "Esta información se solicita para conocer las expectativas de la familia y orientar " +
        "el acompañamiento educativo del estudiante.",
      options: CHANGE_REASONS,
      full: true,
    },
    {
      type: "text",
      name: "change_reason_other",
      label: "¿Cuál motivo?",
      full: true,
      showWhen: { field: "change_reason", equals: OTHER_CHANGE_REASON },
    },

    // Repitió año → { hasRepeated, grade, reason }
    { type: "yesno", name: "repeated.hasRepeated", label: "¿Ha repetido algún grado?", mode: "boolean" },
    {
      type: "select",
      name: "repeated.grade",
      id: "repeated_grade",
      label: "¿Qué grado repitió?",
      options: GRADE_OPTIONS.filter((g) => g !== "Otro"),
      showWhen: { field: "repeated.hasRepeated", equals: true },
    },
    {
      type: "textarea",
      name: "repeated.reason",
      id: "repeated_reason",
      label: "Motivo",
      rows: 2,
      showWhen: { field: "repeated.hasRepeated", equals: true },
    },

    // Dificultades → { hasDificulties, academic[], disciplinary[], onset_context }
    {
      type: "yesno",
      name: "difficulties.hasDificulties",
      label: "¿Ha presentado algún tipo de dificultad académico y/o disciplinaria?",
      mode: "boolean",
    },
    {
      type: "checkbox-group",
      name: "difficulties.academic",
      label: "1. Académica",
      options: ACADEMIC_DIFFICULTIES,
      showWhen: { field: "difficulties.hasDificulties", equals: true },
    },
    {
      type: "checkbox-group",
      name: "difficulties.disciplinary",
      label: "2. Disciplinaria",
      options: DISCIPLINARY_DIFFICULTIES,
      showWhen: { field: "difficulties.hasDificulties", equals: true },
    },
    {
      type: "textarea",
      name: "difficulties.onset_context",
      label: "¿Desde cuándo se presentan las dificultades académicas y qué situaciones considera la familia que pueden estar relacionadas con ellas?",
      rows: 5,
      maxLength: 200,
      hint: "Máximo 200 caracteres.",
      full: true,
      showWhen: { field: "difficulties.hasDificulties", equals: true },
    },
  ];

  return (
    <FieldGrid>
      <fieldset className="sm:col-span-2">
        <legend className={labelClass}>¿Es primer ingreso?</legend>
        <div className="flex flex-wrap gap-2">
          {([{ value: true, label: "Sí" }, { value: false, label: "No" }] as const).map((choice) => (
            <button
              key={choice.label}
              type="button"
              onClick={() => chooseFirstIngreso(choice.value)}
              aria-pressed={hasHistoryAnswer && firstIngreso === choice.value}
              className={`btn min-w-24 ${hasHistoryAnswer && firstIngreso === choice.value ? "btn-primary" : "btn-outline btn-primary"}`}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </fieldset>
      {firstIngreso ? (
        <p className="sm:col-span-2 rounded-lg border border-base-300 bg-base-200 p-4 text-sm text-base-content/70">
          Primer ingreso: los campos de historial académico quedan en N/A y no requieren diligenciamiento.
        </p>
      ) : (
        <SchemaSection schema={schema} control={control} register={register} setValue={setValue} />
      )}
    </FieldGrid>
  );
}

// ---------------------------------------------------------------- Acudientes
export function GuardiansStep({ control, register, setValue, getValues, residence }: StepProps) {
  const { user } = useAuth();
  const guardianType = (useWatch({ control, name: "guardian_type" }) as string) ?? "";
  const livesWithFather = useWatch({ control, name: "father_lives_with_student" });
  const livesWithMother = useWatch({ control, name: "mother_lives_with_student" });

  // Si vive con el padre y/o la madre, su residencia es la del aspirante: se precarga
  // desde la sección Residencia (editable). Al pasar de "No" a "Sí" se vuelve a copiar;
  // al hidratar una solicitud guardada solo se llena si esa residencia está vacía, para
  // no pisar lo que ya escribieron.
  const prevLives = useRef<Record<string, unknown>>({});
  useEffect(() => {
    if (!residence) return;
    const src = residence();
    (
      [
        ["father_", livesWithFather],
        ["mother_", livesWithMother],
      ] as const
    ).forEach(([prefix, lives]) => {
      const prev = prevLives.current[prefix];
      prevLives.current[prefix] = lives;
      if (lives !== true || prev === true) return;
      const target = RESIDENCE_SUFFIXES.map((s) => `${prefix}residence_${s}`);
      const empty = target.every((name) => !getValues(name));
      if (prev !== false && !empty) return;
      RESIDENCE_SUFFIXES.forEach((s, i) => {
        setValue(target[i], src[s] ?? "", { shouldDirty: true });
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livesWithFather, livesWithMother]);

  // Acordeón: solo una sección abierta a la vez. `null` = todas plegadas (estado inicial).
  const [openSection, setOpenSection] = useState<string | null>(null);
  const section = (key: string) => ({
    open: openSection === key,
    onToggle: () => setOpenSection((s) => (s === key ? null : key)),
  });

  // El acudiente principal ES la cuenta: pre-llenamos una vez, si está vacío. Sin
  // `shouldDirty` a propósito: no es algo que el usuario escribió, así que no deja la
  // sección "con cambios sin guardar" ni crea un borrador local solo por abrir el
  // formulario. "Enviar solicitud" igual lo guarda (compara contra el servidor, no
  // solo `isDirty` — ver `handleSubmit` en SolicitudWizard).
  useEffect(() => {
    if (!user) return;
    const empty =
      !getValues("guardian_email") && !getValues("guardian_firstname1") && !guardianType;
    if (empty) {
      setValue("guardian_firstname1", user.first_name ?? "");
      setValue("guardian_lastname1", user.last_name ?? "");
      setValue("guardian_email", user.email ?? "");
    }
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Campos fuente vigilados para la auto-copia (ambos prefijos: solo uno importa a la
  // vez según `guardianType`, pero los dos se observan porque cuál importa puede
  // cambiar entre renders).
  const fatherWatch = useWatch({
    control,
    name: [
      ...PERSON_SUFFIXES.map((s) => `father_${s}`),
      ...RESIDENCE_SUFFIXES.map((s) => `father_residence_${s}`),
    ],
  }) as unknown[];
  const motherWatch = useWatch({
    control,
    name: [
      ...PERSON_SUFFIXES.map((s) => `mother_${s}`),
      ...RESIDENCE_SUFFIXES.map((s) => `mother_residence_${s}`),
    ],
  }) as unknown[];

  const srcPrefix =
    guardianType === "Padre" ? "father_" : guardianType === "Madre" ? "mother_" : "";
  const srcValues = guardianType === "Padre" ? fatherWatch : motherWatch;
  const srcSignature = srcPrefix ? JSON.stringify(srcValues) : "";

  // Solo COPIA (Padre/Madre); nunca limpia aquí, para no borrar data al reanudar.
  useEffect(() => {
    if (!srcPrefix) return;
    PERSON_SUFFIXES.forEach((s, i) => {
        const val = srcValues[i] ?? (s === "is_working" ? null : "");
      if (getValues(`guardian_${s}`) !== val) {
        setValue(`guardian_${s}`, val, { shouldDirty: true });
      }
    });
    RESIDENCE_SUFFIXES.forEach((s, i) => {
      const val = srcValues[PERSON_SUFFIXES.length + i] ?? "";
      if (getValues(`guardian_residence_${s}`) !== val) {
        setValue(`guardian_residence_${s}`, val, { shouldDirty: true });
      }
    });
    if (getValues("guardian_relationship") !== guardianType) {
      setValue("guardian_relationship", guardianType, { shouldDirty: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guardianType, srcSignature]);

  // Borra lo autollenado. Se llama al cambiar el tipo (acción del usuario), no en un
  // efecto, para que reanudar una solicitud guardada no pierda datos.
  const clearGuardian = () => {
    PERSON_SUFFIXES.forEach((s) => setValue(`guardian_${s}`, s === "is_working" ? null : "", { shouldDirty: true }));
    RESIDENCE_SUFFIXES.forEach((s) =>
      setValue(`guardian_residence_${s}`, "", { shouldDirty: true }),
    );
    setValue("guardian_relationship", "", { shouldDirty: true });
    setValue("guardian_full_name", "", { shouldDirty: true });
  };

  const onGuardianType = (t: string) => {
    setValue("guardian_type", t, { shouldDirty: true });
    // "Otra persona" o "Empresa": limpiar lo copiado de padre/madre.
    if (t === "Otro" || t === "Empresa") clearGuardian();
  };

  const isCopied = guardianType === "Padre" || guardianType === "Madre";
  const isEmpresa = guardianType === "Empresa";

  const livesWithSchema: FieldDescriptor[] = [
    {
      type: "yesno",
      name: "father_lives_with_student",
      label: "¿Vive con el padre?",
      mode: "boolean",
    },
    {
      type: "yesno",
      name: "mother_lives_with_student",
      label: "¿Vive con la madre?",
      mode: "boolean",
    },
    { type: "text", name: "lives_with_other", label: "¿Con quién más vive? (opcional)", full: true },
  ];

  const guardianEmpresaSchema: FieldDescriptor[] = [
    { type: "text", name: "guardian_full_name", label: "Razón social", full: true },
    { type: "text", name: "guardian_id_number", label: "NIT" },
    { type: "email", name: "guardian_email", label: "Correo de contacto" },
    { type: "tel", name: "guardian_phone", label: "Teléfono" },
  ];

  const guardianPersonSchema: FieldDescriptor[] = [
    { type: "select", name: "guardian_relationship", label: "Parentesco", options: RELATIONSHIPS },
    {
      type: "text",
      name: "guardian_relationship_other",
      label: "¿Cuál parentesco?",
      showWhen: { field: "guardian_relationship", equals: "Otro" },
    },
  ];

  return (
    <div className="space-y-4">
      {/* ¿Con quién vive? */}
      <SubSection title="¿Con quién vive el estudiante?" {...section("lives")}>
        <FieldGrid>
          <SchemaSection
            schema={livesWithSchema}
            control={control}
            register={register}
            setValue={setValue}
          />
        </FieldGrid>
      </SubSection>

      {/* Padre: nombres → residencia → trabajo */}
      <SubSection title="Información del padre" {...section("father")}>
        <FieldGrid>
          <PersonFields prefix="father_" control={control} register={register} setValue={setValue} />
          <GeoResidenceFields prefix="father_residence_" control={control} register={register}
            setValue={setValue} />
          <WorkFields prefix="father_" control={control} register={register} setValue={setValue} />
        </FieldGrid>
      </SubSection>

      {/* Madre */}
      <SubSection title="Información de la madre" {...section("mother")}>
        <FieldGrid>
          <PersonFields prefix="mother_" control={control} register={register} setValue={setValue} />
          <GeoResidenceFields prefix="mother_residence_" control={control} register={register}
            setValue={setValue} />
          <WorkFields prefix="mother_" control={control} register={register} setValue={setValue} />
        </FieldGrid>
      </SubSection>

      {/* Tutor responsable / acudiente (en Admisiones nunca "responsable financiero") */}
      <SubSection title="Tutor responsable / acudiente" {...section("guardian")}>
        <FieldGrid>
          <div>
            <label htmlFor="guardian_type" className={labelClass}>¿Quién es el tutor responsable?</label>
            <Select
              id="guardian_type"
              value={guardianType}
              onChange={onGuardianType}
              placeholder="Selecciona…"
              options={GUARDIAN_TYPE_OPTIONS}
            />
          </div>

          {isCopied && (
            <p className="text-sm text-base-content/60 sm:col-span-2">
              Se tomaron los datos del {guardianType === "Padre" ? "padre" : "la madre"}. Puedes ajustarlos abajo.
            </p>
          )}

          {isEmpresa ? (
            <>
              <SchemaSection
                schema={guardianEmpresaSchema}
                control={control}
                register={register}
                setValue={setValue}
              />
              <GeoResidenceFields prefix="guardian_residence_" control={control} register={register}
                setValue={setValue} />
            </>
          ) : (
            <>
              <SchemaSection
                schema={guardianPersonSchema}
                control={control}
                register={register}
                setValue={setValue}
              />
              <PersonFields prefix="guardian_" control={control} register={register} setValue={setValue} />
              <GeoResidenceFields prefix="guardian_residence_" control={control} register={register}
                setValue={setValue} />
              <WorkFields prefix="guardian_" control={control} register={register} setValue={setValue} />
            </>
          )}
        </FieldGrid>
      </SubSection>
    </div>
  );
}

// --------------------------------------------------------------------- Salud
export function HealthStep({ control, register, setValue }: StepProps) {
  const schema: FieldDescriptor[] = [
    { type: "select", name: "eps", label: "EPS", options: EPS_LIST, full: true },
    { type: "select", name: "blood_abo", label: "Grupo sanguíneo", options: BLOOD_ABO },
    { type: "select", name: "blood_rh", label: "RH", options: BLOOD_RH },

    // ⚠️ Estos nombres los lee `apply_alert_rules` en el backend.
    { type: "yesno", name: "has_medical_condition", label: "¿Tiene alguna condición médica relevante?" },
    {
      type: "textarea",
      name: "medical_condition_detail",
      label: "¿Cuál?",
      placeholder: "Describa la condición y los cuidados que requiere",
      showWhen: { field: "has_medical_condition", equals: "Si" },
    },

    { type: "yesno", name: "takes_medication", label: "¿Toma algún medicamento?" },
    {
      type: "textarea",
      name: "medication_detail",
      label: "¿Cuál y con qué frecuencia?",
      showWhen: { field: "takes_medication", equals: "Si" },
    },

    {
      type: "yesno",
      name: "has_diagnosis",
      label: "¿Tiene algún diagnóstico (aprendizaje, atención, u otro)?",
    },
    {
      type: "textarea",
      name: "diagnosis_detail",
      label: "¿Cuál?",
      showWhen: { field: "has_diagnosis", equals: "Si" },
    },

    { type: "yesno", name: "receives_therapy", label: "¿Recibe alguna terapia?" },
    {
      type: "textarea",
      name: "therapy_detail",
      label: "¿Cuál?",
      showWhen: { field: "receives_therapy", equals: "Si" },
    },

    { type: "yesno", name: "needs_learning_support", label: "¿Requiere apoyos para el aprendizaje?" },
    {
      type: "textarea",
      name: "learning_support_detail",
      label: "¿Cuáles?",
      showWhen: { field: "needs_learning_support", equals: "Si" },
    },
  ];

  return (
    <FieldGrid>
      <SchemaSection schema={schema} control={control} register={register} setValue={setValue} />
    </FieldGrid>
  );
}

// -------------------------------------------------------------- Declaraciones
export function DeclarationsStep({ control, register, setValue }: StepProps) {
  const schema: FieldDescriptor[] = [
    {
      type: "yesno",
      name: "accepts_truthfulness",
      label: "Declaro que la información suministrada es veraz y completa.",
    },
    {
      type: "yesno",
      name: "accepts_data_policy",
      label:
        "Autorizo el tratamiento de datos personales conforme a la política de la institución.",
    },
    {
      type: "text",
      name: "signed_by",
      label: "Nombre de quien declara",
      placeholder: "Tu nombre completo",
      full: true,
    },
  ];

  return (
    <FieldGrid>
      <SchemaSection schema={schema} control={control} register={register} setValue={setValue} />
    </FieldGrid>
  );
}
