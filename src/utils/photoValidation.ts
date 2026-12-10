// utils/photoValidation.ts
// Validación de fotos de perfil en el navegador. El backend repite estas reglas:
// esta validación solo mejora la experiencia, no es la barrera de seguridad.

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_MAX_MB = PHOTO_MAX_BYTES / (1024 * 1024);
export const PHOTO_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";

const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png"];

async function detectKind(file: File): Promise<"jpeg" | "png" | "heic" | "other"> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => head[i] === b)) return "png";
  // HEIC/HEIF: caja "ftyp" en el byte 4 con una marca heic/heix/mif1/hevc...
  const ftyp = String.fromCharCode(...head.slice(4, 8));
  const brand = String.fromCharCode(...head.slice(8, 12));
  if (ftyp === "ftyp" && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) {
    return "heic";
  }
  return "other";
}

/** Devuelve un mensaje de error en español, o null si la foto es válida. */
export async function validatePhoto(file: File): Promise<string | null> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const kind = await detectKind(file);
  if (kind === "heic" || extension === "heic" || extension === "heif") {
    return "El formato HEIC/HEIF de iPhone no es compatible. Usa una foto JPG o PNG.";
  }
  if (!ALLOWED_EXTENSIONS.includes(extension) || (kind !== "jpeg" && kind !== "png")) {
    return "Formato no válido. Solo se aceptan fotos JPG, JPEG o PNG.";
  }
  if (file.size > PHOTO_MAX_BYTES) {
    return `La foto supera el tamaño máximo de ${PHOTO_MAX_MB} MB.`;
  }
  return null;
}
