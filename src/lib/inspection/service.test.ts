import { beforeEach, describe, expect, it } from "vitest";
import { demo } from "@/tenants/demo";
import { vix } from "@/tenants/vix";
import { findInspectionId, PowerClient } from "../power/client";
import { createLead, getLead, listCrmLog, resetStore, updateLead } from "../store";
import { readFile, resetFiles } from "./storage";
import type { Lead, Tenant } from "../types";
import { DEFAULT_INSPECTION } from "./defaults";
import {
  ensureInspection,
  finishInspection,
  inspectionKey,
  missingItems,
  parseInspectionKey,
  publicInspection,
  receiveUpload,
  startAttempt,
  tokenMatches,
} from "./service";

const vixOn: Tenant = { ...vix, inspection: { ...DEFAULT_INSPECTION, enabled: true, sendToCrm: true } };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const stamp = { takenAt: "2026-12-14T20:00:00.000Z", lat: -20.31, lng: -40.31, accuracy: 12 };

async function concludedLead(tenant: Tenant, crmQuoteId?: string): Promise<Lead> {
  const lead = await createLead({ tenant: tenant.slug, name: "Maria Souza", phone: "27999990000" });
  return updateLead(lead, { step: "concluido", ...(crmQuoteId ? { crmQuoteId } : {}) });
}

type Call = { path: string; contentType?: string; body?: unknown };

function fakePower(opts: { openResponse?: unknown; photoStatus?: number } = {}) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const u = new URL(url);
    const headers = init.headers as Record<string, string>;
    calls.push({ path: u.pathname + u.search, contentType: headers["Content-Type"], body: init.body });
    const ok = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    if (u.pathname === "/api/quotation/open-inspection") return ok(opts.openResponse ?? { body: { id: 987 }, statusCode: "OK", statusCodeValue: 200 });
    if (u.pathname === "/api/quotation/send-photo") return ok({ statusCode: "OK" }, opts.photoStatus ?? 200);
    if (u.pathname === "/api/quotation/send-attachment") return ok({ statusCode: "OK" });
    if (u.pathname === "/api/quotation/send-observation") return ok({ statusCode: "OK" });
    return ok({ error: "rota desconhecida" }, 404);
  }) as unknown as typeof fetch;
  return { client: new PowerClient("tok", "https://power.test", fetchImpl), calls };
}

beforeEach(() => {
  resetStore();
  resetFiles();
});

describe("criação e link", () => {
  it("só cria depois de concluir a cotação, e o link acha a cotação", async () => {
    const lead = await createLead({ tenant: "demo", name: "Maria Souza", phone: "27999990000" });
    expect(await ensureInspection(demo, lead)).toMatchObject({ ok: false, status: 409 });

    const r = await ensureInspection(demo, await updateLead(lead, { step: "concluido" }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.lead.inspection!;
    expect(s.code).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    const key = inspectionKey(r.lead)!;
    const parsed = parseInspectionKey(key)!;
    expect(parsed.leadId).toBe(lead.id);
    expect(tokenMatches((await getLead("demo", lead.id))!, parsed.token)).toBe(true);
    expect(tokenMatches(r.lead, "x".repeat(parsed.token.length))).toBe(false);

    // Chamar de novo devolve a mesma vistoria.
    const again = await ensureInspection(demo, r.lead);
    expect(again.ok && again.lead.inspection!.token).toBe(s.token);
  });

  it("cliente com App Visto não usa a vistoria própria", async () => {
    const lead = await concludedLead(vix);
    expect(vix.inspection?.mode).toBe("app-visto");
    expect(await ensureInspection(vix, lead)).toMatchObject({ ok: false, status: 404 });
  });
});

describe("prazo e tentativas", () => {
  it("bloqueia depois do limite de tentativas", async () => {
    const c = await ensureInspection(demo, await concludedLead(demo));
    if (!c.ok) throw new Error(c.error);
    let lead = c.lead;
    for (let i = 0; i < DEFAULT_INSPECTION.maxAttempts; i++) {
      const r = await startAttempt(demo, lead);
      expect(r.ok).toBe(true);
      if (r.ok) lead = r.lead;
    }
    expect(publicInspection(demo, lead).blocked).toMatch(/tentativas/);
    expect(await startAttempt(demo, lead)).toMatchObject({ ok: false, status: 409 });
  });

  it("bloqueia depois do prazo", async () => {
    const created = await ensureInspection(demo, await concludedLead(demo), new Date("2026-12-01T00:00:00Z"));
    if (!created.ok) throw new Error();
    const late = new Date("2026-12-05T00:00:00Z");
    expect(await startAttempt(demo, created.lead, late)).toMatchObject({ ok: false, error: expect.stringMatching(/prazo/) });
  });
});

async function started(tenant: Tenant, crmQuoteId?: string) {
  const c = await ensureInspection(tenant, await concludedLead(tenant, crmQuoteId));
  if (!c.ok) throw new Error(c.error);
  const s = await startAttempt(tenant, c.lead);
  if (!s.ok) throw new Error(s.error);
  return s.lead;
}

describe("envio de fotos", () => {
  it("guarda a foto no nosso armazenamento, sem chamar o CRM", async () => {
    const lead = await started(demo);
    const r = await receiveUpload(demo, lead, { item: "frente", contentType: "image/jpeg", data: JPEG, stamp });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rec = r.lead.inspection!.photos[0];
    expect(rec).toMatchObject({ item: "frente", sent: false, lat: -20.31, contentType: "image/jpeg" });
    expect(rec.storedAt).toContain(`vistorias/demo/${lead.id}/`);
    const f = await readFile(rec.storedAt!);
    expect(f?.contentType).toBe("image/jpeg");
    expect(await listCrmLog("demo")).toHaveLength(0);
  });

  it("recusa foto fora do roteiro, sem GPS, de galeria (não JPEG) e antes de começar", async () => {
    const c = await ensureInspection(demo, await concludedLead(demo));
    if (!c.ok) throw new Error();
    expect(await receiveUpload(demo, c.lead, { item: "frente", contentType: "image/jpeg", data: JPEG, stamp })).toMatchObject({ status: 409 });
    const lead = await started(demo);
    expect(await receiveUpload(demo, lead, { item: "selfie", contentType: "image/jpeg", data: JPEG, stamp })).toMatchObject({ status: 400 });
    expect(await receiveUpload(demo, lead, { item: "frente", contentType: "image/jpeg", data: JPEG, stamp: { takenAt: stamp.takenAt } })).toMatchObject({ status: 400 });
    expect(await receiveUpload(demo, lead, { item: "frente", contentType: "application/pdf", data: JPEG, stamp })).toMatchObject({ status: 415 });
    // Documento aceita PDF; foto extra dentro do limite.
    expect((await receiveUpload(demo, lead, { item: "doc-crlv", contentType: "application/pdf", data: JPEG, stamp })).ok).toBe(true);
    const fresh = (await getLead("demo", lead.id))!;
    expect((await receiveUpload(demo, fresh, { item: "extra-1", contentType: "image/jpeg", data: JPEG, stamp })).ok).toBe(true);
    expect(await receiveUpload(demo, fresh, { item: "extra-99", contentType: "image/jpeg", data: JPEG, stamp })).toMatchObject({ status: 400 });
  });

  it("Power: abre a inspeção uma vez, manda fotos para ela e documentos como anexo", async () => {
    const { client, calls } = fakePower();
    let lead = await started(vixOn, "Q123");
    for (const item of ["frente", "lateral-esq"]) {
      const r = await receiveUpload(vixOn, lead, { item, contentType: "image/jpeg", data: JPEG, stamp }, client);
      expect(r.ok).toBe(true);
      if (r.ok) lead = r.lead;
    }
    const r = await receiveUpload(vixOn, lead, { item: "doc-cnh", contentType: "application/pdf", data: JPEG, stamp }, client);
    expect(r.ok).toBe(true);
    if (!r.ok) return;

    expect(calls.map((c) => c.path)).toEqual([
      "/api/quotation/open-inspection",
      "/api/quotation/send-photo?inspectionId=987",
      "/api/quotation/send-photo?inspectionId=987",
      "/api/quotation/send-attachment?quotationCode=Q123",
    ]);
    expect(calls[1].contentType).toBe("application/octet-stream");
    expect(r.lead.inspection!.crmInspectionId).toBe("987");
    expect(r.lead.inspection!.photos.every((p) => p.sent)).toBe(true);
  });

  it("Power recusa o arquivo cru: tenta de novo como formulário, e a foto fica guardada mesmo assim", async () => {
    const { client, calls } = fakePower({ photoStatus: 415 });
    const lead = await started(vixOn, "Q123");
    const r = await receiveUpload(vixOn, lead, { item: "frente", contentType: "image/jpeg", data: JPEG, stamp }, client);
    // As duas tentativas falham no Power falso (415 sempre): a foto fica com o erro, mas guardada.
    expect(r.ok).toBe(true);
    const photoCalls = calls.filter((c) => c.path.startsWith("/api/quotation/send-photo"));
    expect(photoCalls).toHaveLength(2);
    expect(photoCalls[1].body).toBeInstanceOf(FormData);
    expect((await getLead("vix", lead.id))!.inspection!.photos[0]).toMatchObject({ sent: false, storedAt: expect.any(String), error: expect.stringMatching(/415/) });
  });
});

describe("conclusão", () => {
  it("exige as fotos e documentos obrigatórios e manda o resumo como observação", async () => {
    const { client, calls } = fakePower();
    let lead = await started(vixOn, "Q123");
    expect(await finishInspection(vixOn, lead, "", client)).toMatchObject({ ok: false, status: 409 });

    const cfg = vixOn.inspection!;
    for (const p of cfg.photos.filter((x) => x.required)) {
      const r = await receiveUpload(vixOn, lead, { item: p.id, contentType: "image/jpeg", data: JPEG, stamp }, client);
      if (r.ok) lead = r.lead;
    }
    for (const d of cfg.documents.filter((x) => x.required)) {
      const r = await receiveUpload(vixOn, lead, { item: `doc-${d.id}`, contentType: "image/jpeg", data: JPEG, stamp }, client);
      if (r.ok) lead = r.lead;
    }
    expect(missingItems(cfg, lead.inspection!)).toEqual([]);

    const done = await finishInspection(vixOn, lead, "Risco na porta", client);
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.lead.inspection!.status).toBe("enviada");
    const obs = calls.find((c) => c.path.startsWith("/api/quotation/send-observation"))!;
    expect(decodeURIComponent(obs.path)).toContain("Risco na porta");
    expect(decodeURIComponent(obs.path)).toContain(done.lead.inspection!.code);
    // Depois de enviada, não aceita mais nada.
    expect(await receiveUpload(vixOn, done.lead, { item: "frente", contentType: "image/jpeg", data: JPEG, stamp }, client)).toMatchObject({ status: 409 });
  });
});

describe("findInspectionId", () => {
  it("acha o id nos formatos prováveis da resposta", () => {
    expect(findInspectionId({ body: { id: 5 } })).toBe("5");
    expect(findInspectionId({ body: 7 })).toBe("7");
    expect(findInspectionId({ inspectionId: "9" })).toBe("9");
    expect(findInspectionId({ body: { inspection: { id: 11 } } })).toBe("11");
    expect(findInspectionId({ statusCode: "OK" })).toBeUndefined();
  });
});
