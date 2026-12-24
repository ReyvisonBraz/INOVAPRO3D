/**
 * Redimensionamento e conversão de imagens para WebP, no navegador.
 *
 * Sem dependência de React: este módulo é usado tanto pelo admin quanto pela
 * calculadora pública, e importar `adminHelpers.tsx` de lá arrastaria
 * componentes para dentro do caminho público sem necessidade.
 *
 * WebP preserva canal alfa, então PNG com fundo transparente continua
 * transparente depois da conversão.
 */

export const WEBP_MAX_DIMENSION = 1200;
export const WEBP_QUALITY = 0.85;
export const PUBLIC_ASSET_CACHE_CONTROL = "public, max-age=31536000, immutable";
export const PRIVATE_ASSET_CACHE_CONTROL = "private, max-age=31536000, immutable";

const ALLOWED_RASTER_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

/** Permite apenas imagens raster (rejeita SVG e outros formatos ativos). */
export function isAllowedRasterImageFile(file: Pick<File, "type" | "name">): boolean {
  const mime = (file.type || "").toLowerCase();
  if (mime === "image/svg+xml" || /\.svgz?$/i.test(file.name)) return false;
  if (ALLOWED_RASTER_TYPES.has(mime)) return true;
  if (!mime) return /\.(jpe?g|png|webp|avif|gif)$/i.test(file.name);
  return false;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("cors"));
    img.src = src;
  });
}

export function toWebpBlob(img: HTMLImageElement): Promise<Blob> {
  const scale = Math.min(
    1,
    WEBP_MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((img.naturalWidth || WEBP_MAX_DIMENSION) * scale);
  canvas.height = Math.round((img.naturalHeight || WEBP_MAX_DIMENSION) * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("canvas"));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("blob"))), "image/webp", WEBP_QUALITY),
  );
}

/** Redimensiona e converte um arquivo local para WebP. */
export async function fileToWebpBlob(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    return await toWebpBlob(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
