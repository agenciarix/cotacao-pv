import { NextResponse } from "next/server";
import { body, error, json } from "@/lib/http";
import { inspectionFromParams } from "@/lib/inspection/http";
import { finishInspection, publicInspection } from "@/lib/inspection/service";

type Ctx = { params: Promise<{ tenant: string; key: string }> };

/** Fecha a vistoria, com a observação da pessoa. */
export async function POST(req: Request, { params }: Ctx) {
  const found = await inspectionFromParams(params);
  if (found instanceof NextResponse) return found;
  const b = (await body(req)) as { observation?: unknown } | null;
  const observation = typeof b?.observation === "string" ? b.observation : undefined;
  const r = await finishInspection(found.tenant, found.lead, observation);
  if (!r.ok) return error(r.error, r.status);
  return json(publicInspection(found.tenant, r.lead));
}
