/**
 * Onde ficam as fotos e documentos da vistoria.
 * - Com BLOB_READ_WRITE_TOKEN (Vercel > Storage > Blob): arquivos privados no Vercel Blob,
 *   lidos só pelo painel.
 * - Sem: memória do processo (desenvolvimento, testes). Em produção, recusa.
 */

const g = globalThis as unknown as { __vistoriaFiles?: Map<string, { data: Uint8Array; contentType: string }> };
const mem = (g.__vistoriaFiles ??= new Map());

export function storageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN) || process.env.NODE_ENV !== "production";
}

function useBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export async function saveFile(pathname: string, data: Uint8Array, contentType: string): Promise<string> {
  if (!useBlob()) {
    if (process.env.NODE_ENV === "production") throw new Error("Armazenamento de fotos não configurado (BLOB_READ_WRITE_TOKEN).");
    mem.set(pathname, { data, contentType });
    return pathname;
  }
  const { put } = await import("@vercel/blob");
  const r = await put(pathname, new Blob([new Uint8Array(data)], { type: contentType }), {
    access: "private",
    contentType,
    addRandomSuffix: true,
  });
  return r.pathname;
}

export async function readFile(pathname: string): Promise<{ stream: ReadableStream<Uint8Array> | Uint8Array; contentType: string } | undefined> {
  if (!useBlob()) {
    const f = mem.get(pathname);
    return f ? { stream: f.data, contentType: f.contentType } : undefined;
  }
  const { get } = await import("@vercel/blob");
  const r = await get(pathname, { access: "private" });
  if (!r || r.statusCode !== 200) return undefined;
  return { stream: r.stream, contentType: r.blob.contentType };
}

/** Só para testes. */
export function resetFiles() {
  mem.clear();
}
