// utils/studentData.ts
// Normalización de student_data antes de enviarlo al backend.

/** Segundos nombres: opcionales, pero la clave se envía siempre (null si está vacío). */
export const OPTIONAL_NAME_KEYS = [
  "student_firstname2",
  "father_firstname2",
  "mother_firstname2",
  "guardian_firstname2",
] as const;

export function normalizeStudentData<T extends Record<string, unknown>>(
  data: T,
): T {
  const result: Record<string, unknown> = { ...data };
  for (const key of OPTIONAL_NAME_KEYS) {
    const value = result[key];
    const text = typeof value === "string" ? value.trim() : "";
    result[key] = text === "" ? null : text;
  }
  return result as T;
}
