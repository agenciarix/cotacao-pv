import { NextResponse } from "next/server";
import { error, json } from "@/lib/http";
import { inspectionFromParams } from "@/lib/inspection/http";
import { publicInspection, startAttempt } from "@/lib/inspection/service";

type Ctx = { params: Promise<{ tenant: string; key: string }> };

/** Começa uma tentativa de vistoria. */
export async function POST(_req: Request, { params }: Ctx) {
  const found = await inspectionFromParams(params);
  if (found instanceof NextResponse) return found;
  const r = await startAttempt(found.tenant, found.lead);
  if (!r.ok) return error(r.error, r.status);
  return json(publicInspection(found.tenant, r.lead));
}
