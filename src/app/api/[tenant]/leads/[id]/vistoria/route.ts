import { NextResponse } from "next/server";
import { error, json, tenantOr404 } from "@/lib/http";
import { ensureInspection, inspectionKey } from "@/lib/inspection/service";
import { getLead } from "@/lib/store";

type Ctx = { params: Promise<{ tenant: string; id: string }> };

/** Cria o link da vistoria online da cotação (ou devolve o que já existe). */
export async function POST(_req: Request, { params }: Ctx) {
  const tenant = await tenantOr404(params);
  if (tenant instanceof NextResponse) return tenant;
  const lead = await getLead(tenant.slug, (await params).id);
  if (!lead) return error("Cotação não encontrada.", 404);
  const r = await ensureInspection(tenant, lead);
  if (!r.ok) return error(r.error, r.status);
  return json({ key: inspectionKey(r.lead), code: r.lead.inspection!.code, expiresAt: r.lead.inspection!.expiresAt });
}
