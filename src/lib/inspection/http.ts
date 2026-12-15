import { NextResponse } from "next/server";
import { error, tenantOr404 } from "../http";
import { getLead } from "../store";
import type { Lead, Tenant } from "../types";
import { parseInspectionKey, tokenMatches } from "./service";

/** Acha cliente e cotação pela chave do link da vistoria (<id>.<token>). */
export async function inspectionFromParams(
  params: Promise<{ tenant: string; key: string }>,
): Promise<{ tenant: Tenant; lead: Lead } | NextResponse> {
  const tenant = await tenantOr404(params);
  if (tenant instanceof NextResponse) return tenant;
  const parsed = parseInspectionKey(decodeURIComponent((await params).key));
  const lead = parsed ? await getLead(tenant.slug, parsed.leadId) : undefined;
  if (!parsed || !lead || !tokenMatches(lead, parsed.token)) return error("Vistoria não encontrada.", 404);
  return { tenant, lead };
}
