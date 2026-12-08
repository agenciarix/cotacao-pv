import type { Lead } from "./types";

/**
 * Armazenamento de cotações e do registro de envios ao CRM.
 * - Com DATABASE_URL: Postgres (Neon, Supabase etc.), ver store-pg.ts.
 * - Sem: memória do processo (desenvolvimento, testes e a demo estática).
 */
export interface CrmLogEntry {
  at: string;
  tenant: string;
  leadId: string;
  action: "create" | "update";
  payload: unknown;
  result: string;
}

export interface StoreBackend {
  saveLead(lead: Lead): Promise<void>;
  getLead(tenant: string, id: string): Promise<Lead | undefined>;
  listLeads(tenant: string, limit: number): Promise<Lead[]>;
  logCrm(entry: CrmLogEntry): Promise<void>;
  listCrmLog(tenant: string, limit: number): Promise<CrmLogEntry[]>;
}

interface Mem {
  leads: Map<string, Lead>;
  crmLog: CrmLogEntry[];
}
const g = globalThis as unknown as { __cotacaoStore?: Mem; __cotacaoBackend?: Promise<StoreBackend> };
const mem: Mem = (g.__cotacaoStore ??= { leads: new Map(), crmLog: [] });

export const memoryBackend: StoreBackend = {
  async saveLead(lead) {
    mem.leads.set(lead.id, lead);
  },
  async getLead(tenant, id) {
    const lead = mem.leads.get(id);
    return lead && lead.tenant === tenant ? lead : undefined;
  },
  async listLeads(tenant, limit) {
    return [...mem.leads.values()]
      .filter((l) => l.tenant === tenant)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit);
  },
  async logCrm(entry) {
    mem.crmLog.unshift(entry);
    mem.crmLog.length = Math.min(mem.crmLog.length, 500);
  },
  async listCrmLog(tenant, limit) {
    return mem.crmLog.filter((e) => e.tenant === tenant).slice(0, limit);
  },
};

function backend(): Promise<StoreBackend> {
  const url = typeof process !== "undefined" ? (process.env?.DATABASE_URL ?? process.env?.POSTGRES_URL) : undefined;
  if (!url) return Promise.resolve(memoryBackend);
  // Se a conexão falhar, a próxima chamada tenta de novo.
  return (g.__cotacaoBackend ??= import("./store-pg")
    .then((m) => m.pgBackend(url))
    .catch((err) => {
      g.__cotacaoBackend = undefined;
      throw err;
    }));
}

export async function createLead(data: Pick<Lead, "tenant" | "name" | "phone" | "attribution">): Promise<Lead> {
  const now = new Date().toISOString();
  const lead: Lead = { id: globalThis.crypto.randomUUID(), createdAt: now, updatedAt: now, step: "contato", ...data };
  await (await backend()).saveLead(lead);
  return lead;
}

export async function getLead(tenant: string, id: string): Promise<Lead | undefined> {
  return (await backend()).getLead(tenant, id);
}

export async function updateLead(lead: Lead, patch: Partial<Lead>): Promise<Lead> {
  const updated: Lead = { ...lead, ...patch, id: lead.id, tenant: lead.tenant, updatedAt: new Date().toISOString() };
  await (await backend()).saveLead(updated);
  return updated;
}

export async function listLeads(tenant: string, limit = 200): Promise<Lead[]> {
  return (await backend()).listLeads(tenant, limit);
}

export async function logCrm(entry: CrmLogEntry): Promise<void> {
  try {
    await (await backend()).logCrm(entry);
  } catch (err) {
    // O registro é auxiliar: falhar aqui não pode derrubar a cotação.
    console.error("[store] logCrm:", err);
  }
}

export async function listCrmLog(tenant: string, limit = 200): Promise<CrmLogEntry[]> {
  return (await backend()).listCrmLog(tenant, limit);
}

/** Só para testes. */
export function resetStore() {
  mem.leads.clear();
  mem.crmLog.length = 0;
}
