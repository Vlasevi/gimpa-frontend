import { useEffect, useState } from "react";

import { ID_DOC_TYPES, SEXES } from "@/components/admisiones/admissionTypes";
import type { StepProps } from "@/components/admisiones/steps";
import { inputClass, labelClass } from "@/components/ui/formStyles";
import { apiFetch, API_ENDPOINTS } from "@/utils/api";

interface Grade {
  id: number;
  name: string;
  description: string | null;
}

const currentYear = new Date().getFullYear();

export function ApplicantStep({ register }: StepProps) {
  const [grades, setGrades] = useState<Grade[]>([]);

  useEffect(() => {
    let active = true;
    apiFetch(API_ENDPOINTS.grades)
      .then((res) => res.ok ? res.json() : [])
      .then((rows: Grade[]) => { if (active) setGrades(rows); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {([
        ["first_name1", "Primer nombre", true],
        ["first_name2", "Segundo nombre", false],
        ["last_name1", "Primer apellido", true],
        ["last_name2", "Segundo apellido", false],
      ] as const).map(([name, label, required]) => (
        <div key={name}>
          <label htmlFor={`applicant-${name}`} className={labelClass}>{label}{required ? " *" : ""}</label>
          <input id={`applicant-${name}`} className={inputClass} required={required} {...register(name)} />
        </div>
      ))}
      <div>
        <label htmlFor="applicant-id-type" className={labelClass}>Tipo de documento *</label>
        <select id="applicant-id-type" className={inputClass} required {...register("id_type")}>
          {ID_DOC_TYPES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="applicant-id-number" className={labelClass}>Número de documento *</label>
        <input id="applicant-id-number" className={inputClass} required {...register("id_number")} />
      </div>
      <div>
        <label htmlFor="applicant-birth-date" className={labelClass}>Fecha de nacimiento</label>
        <input id="applicant-birth-date" type="date" className={inputClass} {...register("birth_date")} />
      </div>
      <div>
        <label htmlFor="applicant-sex" className={labelClass}>Género</label>
        <select id="applicant-sex" className={inputClass} {...register("sex")}>
          <option value="">Selecciona…</option>
          {SEXES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          <option value="OTRO">Otro</option>
        </select>
      </div>
      {([
        ["birth_city", "Ciudad de nacimiento"],
        ["birth_department", "Departamento de nacimiento"],
        ["birth_country", "País de nacimiento"],
        ["nationality", "Nacionalidad"],
      ] as const).map(([name, label]) => (
        <div key={name}>
          <label htmlFor={`applicant-${name}`} className={labelClass}>{label}</label>
          <input id={`applicant-${name}`} className={inputClass} {...register(name)} />
        </div>
      ))}
      <div>
        <label htmlFor="applicant-grade" className={labelClass}>Grado solicitado *</label>
        <select id="applicant-grade" className={inputClass} required {...register("grade_applied")}>
          <option value="">Selecciona un grado</option>
          {grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.description || grade.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="applicant-year" className={labelClass}>Año lectivo *</label>
        <input id="applicant-year" type="number" min="2020" max="2100" className={inputClass} required {...register("academic_year")} />
        <p className="mt-1 text-xs text-base-content/60">Año actual: {currentYear}</p>
      </div>
      <div>
        <label htmlFor="applicant-type" className={labelClass}>Tipo de aspirante *</label>
        <select id="applicant-type" className={inputClass} required {...register("aspirant_type")}>
          <option value="NUEVO">Nuevo</option>
          <option value="REINGRESO">Reingreso</option>
          <option value="DIAGNOSTICO_FLEXIBLE">Diagnóstico flexible</option>
          <option value="NEE_APOYO">NEE / requiere apoyo</option>
          <option value="TRASLADO">Traslado</option>
        </select>
      </div>
    </div>
  );
}
