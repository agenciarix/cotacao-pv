import { NextResponse } from "next/server";
import { error, json } from "@/lib/http";
import { inspectionFromParams } from "@/lib/inspection/http";
import { MAX_UPLOAD_BYTES, receiveUpload } from "@/lib/inspection/service";

type Ctx = { params: Promise<{ tenant: string; key: string }> };

function num(v: string | null): number | undefined {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Recebe uma foto ou documento da vistoria. O arquivo vem cru no corpo;
 * o item e o carimbo (hora e GPS) vêm na URL: ?item=frente&at=...&lat=&lng=&acc=
 */
export async function POST(req: Request, { params }: Ctx) {
  const found = await inspectionFromParams(params);
  if (found instanceof NextResponse) return found;
  const q = new URL(req.url).searchParams;
  const size = Number(req.headers.get("content-length") ?? 0);
  if (size > MAX_UPLOAD_BYTES) return error("Arquivo grande demais.", 413);
  const data = new Uint8Array(await req.arrayBuffer());
  const r = await receiveUpload(found.tenant, found.lead, {
    item: q.get("item") ?? "",
    contentType: (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(),
    data,
    stamp: {
      takenAt: q.get("at") && !Number.isNaN(Date.parse(q.get("at")!)) ? new Date(q.get("at")!).toISOString() : new Date().toISOString(),
      lat: num(q.get("lat")),
      lng: num(q.get("lng")),
      accuracy: num(q.get("acc")),
    },
  });
  if (!r.ok) return error(r.error, r.status);
  return json({ ok: true, received: r.lead.inspection!.photos.map((p) => p.item) });
}
