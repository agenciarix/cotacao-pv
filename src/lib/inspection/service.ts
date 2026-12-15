import { powerClientFor, type PowerClient } from "../power/client";
import { logCrm, updateLead } from "../store";
import type { Lead, Tenant } from "../types";
import { DEFAULT_INSPECTION } from "./defaults";
import { saveFile } from "./storage";
import type { InspectionConfig, InspectionPhotoRecord, InspectionState, PhotoStamp } from "./types";

/** Regras da vistoria online, separadas das rotas para poder testar. */

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOC_TYPES = [...PHOTO_TYPES, "application/pdf"];

/** Vistoria própria (pelo navegador) ligada para o cliente. */
export function inspectionConfig(tenant: Tenant): InspectionConfig | undefined {
  const cfg = tenant.inspection;
  if (!cfg?.enabled || cfg.mode !== "propria") return undefined;
  return cfg;
}

/** Como a vistoria aparece no fim do checkout (ou undefined se não houver). */
export function inspectionMode(tenant: Tenant) {
  return tenant.inspection?.enabled ? tenant.inspection.mode : undefined;
}

export { DEFAULT_INSPECTION };

/** Sem 0/O/1/I para não confundir no papel. */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomString(n: number, alphabet: string) {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export function newInspection(cfg: InspectionConfig, now = new Date()): InspectionState {
  return {
    token: randomString(24, "abcdefghijkmnpqrstuvwxyz23456789"),
    code: randomString(6, CODE_ALPHABET),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + cfg.deadlineHours * 3600_000).toISOString(),
    attempts: 0,
    status: "pendente",
    photos: [],
  };
}

/** O link público é "<id da cotação>.<token>": dá para achar a cotação sem índice novo. */
export function inspectionKey(lead: Lead): string | undefined {
  return lead.inspection ? `${lead.id}.${lead.inspection.token}` : undefined;
}

export function parseInspectionKey(key: string): { leadId: string; token: string } | undefined {
  const m = /^([0-9a-f-]{36})\.([a-z0-9]{16,64})$/i.exec(key);
  return m ? { leadId: m[1], token: m[2] } : undefined;
}

export function tokenMatches(lead: Lead, token: string): boolean {
  const t = lead.inspection?.token;
  if (!t || t.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < t.length; i++) diff |= t.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

export type InspectionResult = { ok: true; lead: Lead } | { ok: false; status: number; error: string };

/** Cria a vistoria da cotação (ou devolve a que já existe). Só depois de concluir a cotação. */
export async function ensureInspection(tenant: Tenant, lead: Lead, now = new Date()): Promise<InspectionResult> {
  const cfg = inspectionConfig(tenant);
  if (!cfg) return { ok: false, status: 404, error: "Vistoria online não disponível." };
  if (lead.inspection) return { ok: true, lead };
  if (cfg.stage === "apos-dados" && lead.step !== "concluido") {
    return { ok: false, status: 409, error: "Conclua a cotação antes da vistoria." };
  }
  return { ok: true, lead: await updateLead(lead, { inspection: newInspection(cfg, now) }) };
}

/** Por que a vistoria não pode seguir agora (prazo, tentativas, já enviada). */
export function blockReason(cfg: InspectionConfig, state: InspectionState, now = new Date()): string | undefined {
  if (state.status === "enviada") return "Esta vistoria já foi enviada.";
  if (now.getTime() > Date.parse(state.expiresAt)) return "O prazo desta vistoria acabou. Fale com a gente no WhatsApp para receber um novo link.";
  if (state.attempts > cfg.maxAttempts) return "Você usou todas as tentativas. Fale com a gente no WhatsApp para receber um novo link.";
  return undefined;
}

/** O que o navegador vê da vistoria. */
export function publicInspection(tenant: Tenant, lead: Lead, now = new Date()) {
  const cfg = inspectionConfig(tenant)!;
  const s = lead.inspection!;
  return {
    code: s.code,
    status: s.status,
    expiresAt: s.expiresAt,
    attempts: s.attempts,
    maxAttempts: cfg.maxAttempts,
    maxExtraPhotos: cfg.maxExtraPhotos,
    requireLocation: cfg.requireLocation,
    photos: cfg.photos,
    documents: cfg.documents,
    received: s.photos.map((p) => p.item),
    /** Motivo para não deixar começar uma nova tentativa. */
    blocked: blockReason(cfg, { ...s, attempts: s.attempts + 1 }, now),
    vehicle: lead.vehicle ? `${lead.vehicle.brand} ${lead.vehicle.model} ${lead.vehicle.year}` : undefined,
    plate: lead.vehicle?.plate,
    name: lead.name.split(" ")[0],
  };
}

/** Começa (ou recomeça) a vistoria: conta uma tentativa. */
export async function startAttempt(tenant: Tenant, lead: Lead, now = new Date()): Promise<InspectionResult> {
  const cfg = inspectionConfig(tenant);
  const s = lead.inspection;
  if (!cfg || !s) return { ok: false, status: 404, error: "Vistoria não encontrada." };
  const next = { ...s, attempts: s.attempts + 1 };
  const reason = blockReason(cfg, next, now);
  if (reason) return { ok: false, status: 409, error: reason };
  return { ok: true, lead: await updateLead(lead, { inspection: next }) };
}

export interface UploadInput {
  item: string;
  contentType: string;
  data: Uint8Array;
  stamp: PhotoStamp;
}

function validItem(cfg: InspectionConfig, item: string): "foto" | "documento" | undefined {
  if (cfg.photos.some((p) => p.id === item)) return "foto";
  const extra = /^extra-(\d+)$/.exec(item);
  if (extra && Number(extra[1]) >= 1 && Number(extra[1]) <= cfg.maxExtraPhotos) return "foto";
  const doc = /^doc-(.+)$/.exec(item);
  if (doc && cfg.documents.some((d) => d.id === doc[1])) return "documento";
  // Documento com mais de um arquivo: doc-cnh-2
  const docN = /^doc-(.+)-(\d)$/.exec(item);
  if (docN && cfg.documents.some((d) => d.id === docN[1])) return "documento";
  return undefined;
}

function extOf(contentType: string) {
  return contentType === "application/pdf" ? "pdf" : contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
}

function powerOf(tenant: Tenant, power?: PowerClient): PowerClient | undefined {
  if (tenant.crm.mode !== "power") return undefined;
  return power ?? powerClientFor(tenant.crm.tokenEnv);
}

function message(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

async function log(tenant: Tenant, lead: Lead, payload: unknown, result: string) {
  await logCrm({ at: new Date().toISOString(), tenant: tenant.slug, leadId: lead.id, action: "update", payload, result });
}

/** Abre a inspeção no Power na primeira foto. */
async function ensureCrmInspection(tenant: Tenant, lead: Lead, client: PowerClient): Promise<Lead> {
  const s = lead.inspection!;
  if (s.crmInspectionId || !lead.crmQuoteId) return lead;
  const observation = `Vistoria online pelo celular. Código no papel: ${s.code}.`;
  const r = await client.openInspection(lead.crmQuoteId, observation);
  await log(tenant, lead, { vistoria: "open-inspection", quotationCode: lead.crmQuoteId }, `inspeção ${r.id ?? "sem id"}: ${JSON.stringify(r.raw).slice(0, 300)}`);
  if (!r.id) throw new Error("O Power não devolveu o id da inspeção.");
  return updateLead(lead, { inspection: { ...s, crmInspectionId: r.id, crmError: undefined } });
}

/**
 * Recebe uma foto ou documento. Fotos vão para a inspeção do Power (send-photo);
 * documentos vão como anexo da cotação (send-attachment). Se o Power falhar,
 * o registro fica com o erro e o envio pode ser refeito.
 */
export async function receiveUpload(tenant: Tenant, lead: Lead, input: UploadInput, power?: PowerClient, now = new Date()): Promise<InspectionResult> {
  const cfg = inspectionConfig(tenant);
  const s = lead.inspection;
  if (!cfg || !s) return { ok: false, status: 404, error: "Vistoria não encontrada." };
  const reason = blockReason(cfg, s, now);
  if (reason) return { ok: false, status: 409, error: reason };
  if (s.attempts < 1) return { ok: false, status: 409, error: "Comece a vistoria antes de enviar fotos." };
  const kind = validItem(cfg, input.item);
  if (!kind) return { ok: false, status: 400, error: "Foto fora do roteiro." };
  if (!(kind === "foto" ? PHOTO_TYPES : DOC_TYPES).includes(input.contentType)) {
    return { ok: false, status: 415, error: kind === "foto" ? "Envie a foto em JPEG." : "Envie foto ou PDF." };
  }
  if (input.data.byteLength === 0 || input.data.byteLength > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, error: "Arquivo vazio ou grande demais." };
  }
  if (kind === "foto" && cfg.requireLocation && (input.stamp.lat == null || input.stamp.lng == null)) {
    return { ok: false, status: 400, error: "Ative a localização para tirar as fotos." };
  }

  const record: InspectionPhotoRecord = {
    item: input.item,
    receivedAt: now.toISOString(),
    bytes: input.data.byteLength,
    contentType: input.contentType,
    sent: false,
    ...input.stamp,
  };
  const filename = `vistoria-${s.code}-${input.item}.${extOf(input.contentType)}`;

  // 1) Guarda no nosso armazenamento. Sem isso, a foto não vale.
  try {
    record.storedAt = await saveFile(`vistorias/${tenant.slug}/${lead.id}/${filename}`, input.data, input.contentType);
  } catch (err) {
    console.error(`[vistoria] ${tenant.slug} ${lead.id} ${input.item}: ${message(err)}`);
    return { ok: false, status: 503, error: "Não conseguimos guardar esta foto agora. Tente de novo." };
  }

  // 2) Opcional: manda também para o CRM. Falha aqui não trava a vistoria.
  let client: PowerClient | undefined;
  if (cfg.sendToCrm) {
    try {
      client = powerOf(tenant, power);
    } catch (err) {
      record.error = message(err);
    }
  }
  if (client && lead.crmQuoteId) {
    try {
      if (kind === "foto") {
        lead = await ensureCrmInspection(tenant, lead, client);
        await client.sendInspectionPhoto(lead.inspection!.crmInspectionId!, input.data, input.contentType, filename);
      } else {
        await client.sendAttachment(lead.crmQuoteId, input.data, input.contentType, filename);
      }
      record.sent = true;
      await log(tenant, lead, { vistoria: kind, item: input.item, bytes: record.bytes }, "enviado");
    } catch (err) {
      record.error = message(err);
      console.error(`[vistoria] ${tenant.slug} ${lead.crmQuoteId} ${input.item}: ${record.error}`);
      await log(tenant, lead, { vistoria: kind, item: input.item, bytes: record.bytes }, `erro no CRM: ${record.error}`);
    }
  }

  const cur = lead.inspection!;
  // Uma foto refeita substitui a anterior no registro.
  const photos = [...cur.photos.filter((p) => p.item !== input.item), record];
  return { ok: true, lead: await updateLead(lead, { inspection: { ...cur, photos } }) };
}

/** Itens obrigatórios que ainda faltam. */
export function missingItems(cfg: InspectionConfig, state: InspectionState): string[] {
  const got = new Set(state.photos.map((p) => p.item));
  const has = (id: string) => got.has(id) || [...got].some((g) => g.startsWith(`${id}-`));
  return [
    ...cfg.photos.filter((p) => p.required && !got.has(p.id)).map((p) => p.name),
    ...cfg.documents.filter((d) => d.required && !has(`doc-${d.id}`)).map((d) => d.name),
  ];
}

/** Fecha a vistoria: confere o que é obrigatório e manda o resumo como observação no Power. */
export async function finishInspection(tenant: Tenant, lead: Lead, observation: string | undefined, power?: PowerClient, now = new Date()): Promise<InspectionResult> {
  const cfg = inspectionConfig(tenant);
  const s = lead.inspection;
  if (!cfg || !s) return { ok: false, status: 404, error: "Vistoria não encontrada." };
  const reason = blockReason(cfg, s, now);
  if (reason) return { ok: false, status: 409, error: reason };
  const missing = missingItems(cfg, s);
  if (missing.length) return { ok: false, status: 409, error: `Faltam: ${missing.join(", ")}.` };

  const obs = observation?.trim().slice(0, 1000) || undefined;
  const failed = s.photos.filter((p) => p.error).length;
  const gps = s.photos.find((p) => p.lat != null);
  const summary = [
    `Vistoria online concluída (código ${s.code}).`,
    `${s.photos.length} arquivos, tentativa ${s.attempts} de ${cfg.maxAttempts}.`,
    gps ? `GPS da 1ª foto: ${gps.lat?.toFixed(5)}, ${gps.lng?.toFixed(5)} (±${Math.round(gps.accuracy ?? 0)} m).` : "",
    failed ? `${failed} arquivo(s) não chegaram ao CRM; ver painel.` : "",
    obs ? `Observação do cliente: ${obs}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  let client: PowerClient | undefined;
  try {
    client = cfg.sendToCrm ? powerOf(tenant, power) : undefined;
  } catch {
    client = undefined;
  }
  let crmError: string | undefined;
  if (client && lead.crmQuoteId) {
    try {
      await client.sendObservation(lead.crmQuoteId, summary);
    } catch (err) {
      crmError = message(err);
    }
  }
  await log(tenant, lead, { vistoria: "concluida", resumo: summary }, crmError ? `erro: ${crmError}` : client ? "enviado" : "guardada no painel");
  return {
    ok: true,
    lead: await updateLead(lead, {
      inspection: { ...s, status: "enviada", observation: obs, finishedAt: now.toISOString(), ...(crmError ? { crmError } : {}) },
    }),
  };
}
