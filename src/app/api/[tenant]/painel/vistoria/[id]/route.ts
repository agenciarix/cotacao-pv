import { NextResponse } from "next/server";
import { error, tenantOr404 } from "@/lib/http";
import { readFile } from "@/lib/inspection/storage";
import { getLead } from "@/lib/store";

type Ctx = { params: Promise<{ tenant: string; id: string }> };

/**
 * Abre uma foto ou documento da vistoria para a equipe da associação.
 * Mesma regra do painel: exige ?chave=PAINEL_CHAVE (em produção, sempre).
 */
export async function GET(req: Request, { params }: Ctx) {
  const tenant = await tenantOr404(params);
  if (tenant instanceof NextResponse) return tenant;
  const q = new URL(req.url).searchParams;
  const key = process.env.PAINEL_CHAVE;
  if ((key && q.get("chave") !== key) || (!key && process.env.NODE_ENV === "production")) return error("Não encontrado.", 404);

  const lead = await getLead(tenant.slug, (await params).id);
  const rec = lead?.inspection?.photos.find((p) => p.item === q.get("item"));
  if (!rec?.storedAt) return error("Arquivo não encontrado.", 404);
  const file = await readFile(rec.storedAt);
  if (!file) return error("Arquivo não encontrado.", 404);
  const body = file.stream instanceof Uint8Array ? new Uint8Array(file.stream) : file.stream;
  return new Response(body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${rec.storedAt.split("/").pop()}"`,
    },
  });
}
