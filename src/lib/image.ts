"use client";

/**
 * Prépare une photo choisie par l'utilisateur : redimensionnée (900 px max) et compressée en JPEG
 * pour rester légère (quelques dizaines de Ko) et rapide à synchroniser plus tard.
 */
export async function fileToResizedDataUrl(file: File, maxSide = 900): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error("Choisissez une image JPG, PNG ou WebP.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Cette image n'a pas pu être lue. Essayez une autre photo.");
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossible de préparer la photo sur cet appareil.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  let quality = 0.82;
  let url = canvas.toDataURL("image/jpeg", quality);
  while (url.length > 600_000 && quality > 0.4) {
    quality -= 0.1;
    url = canvas.toDataURL("image/jpeg", quality);
  }
  if (url.length > 800_000) throw new Error("Photo trop lourde même après compression. Choisissez-en une autre.");
  return url;
}

/** « 101, 102 » ou « 101-110 » → liste de numéros. */
export function parseRoomLabels(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[,;\n]+/)) {
    const token = raw.trim();
    if (!token) continue;
    const range = /^(\d{1,4})\s*-\s*(\d{1,4})$/.exec(token);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (a <= b && b - a <= 200) {
        for (let n = a; n <= b; n++) out.push(String(n));
        continue;
      }
    }
    out.push(token);
  }
  return Array.from(new Set(out));
}

export function roomDisplayName(label: string): string {
  const t = label.trim();
  return /^[A-Za-z]?\d{1,4}[A-Za-z]?$/.test(t) ? `Chambre ${t}` : t;
}
