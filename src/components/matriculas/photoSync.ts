// Las fotos (estudiante, padre, madre) se eligen en el paso 3 y antes solo se subían al enviar
// la matrícula (paso 6). La hoja de matrícula se genera al pedir la firma (paso 4) y lleva la
// foto del estudiante, así que se suben al pasar del paso 3 al 4. Se marcan para que el paso 6
// no las suba otra vez (una segunda subida cambiaría la foto registrada y dejaría vencida la firma).
import { apiUrl, API_ENDPOINTS, buildHeaders } from "@/utils/api";

const PHOTO_KEYS = ["student_photo", "father_photo", "mother_photo"] as const;
const uploaded = new WeakSet<File>();

export const isPhotoUploaded = (file: File) => uploaded.has(file);

/** Sube las fotos nuevas que aún no están en el servidor. Devuelve el error, o null si todo salió bien. */
export async function uploadPendingPhotos(
  enrollmentId: number,
  uploadedFiles: Record<string, unknown> | undefined,
): Promise<string | null> {
  const pending = PHOTO_KEYS.flatMap((key) => {
    const file = uploadedFiles?.[key];
    return file instanceof File && !uploaded.has(file) ? [[key, file] as const] : [];
  });
  if (pending.length === 0) return null;

  const form = new FormData();
  pending.forEach(([key, file]) => form.append(key, file));
  try {
    const res = await fetch(apiUrl(API_ENDPOINTS.enrollmentDocuments(enrollmentId)), {
      method: "POST",
      headers: buildHeaders({}, false), // FormData: sin Content-Type
      body: form,
      credentials: "include",
    });
    if (!res.ok) {
      let message = "No se pudieron subir las fotos. Intenta de nuevo.";
      try {
        message = (await res.json()).error || message;
      } catch {
        /* respuesta sin JSON */
      }
      return message;
    }
  } catch {
    return "No se pudieron subir las fotos. Verifica tu conexión.";
  }
  pending.forEach(([, file]) => uploaded.add(file));
  return null;
}
