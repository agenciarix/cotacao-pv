import { NextResponse } from "next/server";
import { json } from "@/lib/http";
import { inspectionFromParams } from "@/lib/inspection/http";
import { publicInspection } from "@/lib/inspection/service";

type Ctx = { params: Promise<{ tenant: string; key: string }> };

/** Estado da vistoria: roteiro de fotos, código, prazo e tentativas. */
export async function GET(_req: Request, { params }: Ctx) {
  const found = await inspectionFromParams(params);
  if (found instanceof NextResponse) return found;
  return json(publicInspection(found.tenant, found.lead));
}
