import { NextResponse } from "next/server";
import { normalizePlate } from "@/lib/format";
import { body, error, json, tenantOr404 } from "@/lib/http";
import type { VehicleType } from "@/lib/types";
import { lookupPlate } from "@/lib/vehicles";

export async function POST(req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const tenant = await tenantOr404(params);
  if (tenant instanceof NextResponse) return tenant;
  const data = (await body(req)) as { plate?: string; type?: VehicleType } | null;
  const plate = normalizePlate(data?.plate ?? "");
  if (!plate) return error("Placa inválida.", 400);
  const type = data?.type && tenant.acceptance.vehicleTypes.includes(data.type) ? data.type : tenant.acceptance.vehicleTypes[0];
  try {
    const result = await lookupPlate(tenant, plate, type);
    const { candidates: _c, ...pub } = result;
    return json({ plate, ...pub });
  } catch (err) {
    console.error(`[placa] ${tenant.slug}:`, err);
    return json({ plate, found: false, unavailable: true });
  }
}
