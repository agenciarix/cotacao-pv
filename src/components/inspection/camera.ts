/** Câmera ao vivo, carimbo e celular x computador. Só roda no navegador. */

export type Facing = "traseira" | "frontal";

export interface GeoFix {
  lat: number;
  lng: number;
  accuracy: number;
  at: number;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua)) return true;
  // iPad com iPadOS se apresenta como Mac.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

export function cameraSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export async function openCamera(facing: Facing): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: facing === "frontal" ? "user" : "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => t.stop());
}

const MAX_SIDE = 1600;

function formatStampDate(d: Date) {
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function stampLines(opts: { brand: string; code: string; label: string; at: Date; geo?: GeoFix | null }): string[] {
  const g = opts.geo;
  return [
    `${opts.brand} · Vistoria ${opts.code} · ${opts.label}`,
    `${formatStampDate(opts.at)}${g ? ` · ${g.lat.toFixed(5)}, ${g.lng.toFixed(5)} (±${Math.round(g.accuracy)} m)` : " · sem GPS"}`,
  ];
}

/** Desenha uma faixa com o carimbo na parte de baixo da imagem. */
function drawStamp(ctx: CanvasRenderingContext2D, w: number, h: number, lines: string[]) {
  const size = Math.max(14, Math.round(w / 55));
  const pad = Math.round(size * 0.6);
  const band = lines.length * (size + pad / 2) + pad;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, h - band, w, band);
  ctx.fillStyle = "#fff";
  ctx.font = `600 ${size}px system-ui, -apple-system, Roboto, sans-serif`;
  ctx.textBaseline = "top";
  lines.forEach((line, i) => ctx.fillText(line, pad, h - band + pad / 2 + i * (size + pad / 2), w - pad * 2));
}

function toJpeg(canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a foto."))), "image/jpeg", quality),
  );
}

/** Tira a foto do vídeo ao vivo, reduz para no máximo 1600 px e aplica o carimbo. */
export async function captureFrame(video: HTMLVideoElement, lines: string[]): Promise<Blob> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error("A câmera ainda não está pronta.");
  const scale = Math.min(1, MAX_SIDE / Math.max(vw, vh));
  const w = Math.round(vw * scale);
  const h = Math.round(vh * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(video, 0, 0, w, h);
  drawStamp(ctx, w, h, lines);
  return toJpeg(canvas);
}

/** Reduz uma imagem escolhida do aparelho (documentos), para caber no envio. */
export async function shrinkImage(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return toJpeg(canvas, 0.85);
}
