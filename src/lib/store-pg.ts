import postgres from "postgres";
import type { Lead } from "./types";
import type { CrmLogEntry, StoreBackend } from "./store";

/**
 * Postgres. As tabelas são criadas na primeira conexão (CREATE IF NOT EXISTS).
 * O lead fica inteiro em JSONB; tenant e datas em colunas para filtrar e ordenar.
 */
export async function pgBackend(url: string): Promise<StoreBackend> {
  const sql = postgres(url, { max: 5, idle_timeout: 20, prepare: false, onnotice: () => {} });
  await sql`
    create table if not exists leads (
      id uuid primary key,
      tenant text not null,
      data jsonb not null,
      created_at timestamptz not null,
      updated_at timestamptz not null
    )`;
  await sql`create index if not exists leads_tenant_updated on leads (tenant, updated_at desc)`;
  await sql`
    create table if not exists crm_log (
      id bigserial primary key,
      at timestamptz not null,
      tenant text not null,
      lead_id uuid not null,
      action text not null,
      payload jsonb,
      result text not null
    )`;
  await sql`create index if not exists crm_log_tenant_at on crm_log (tenant, at desc)`;

  const toJson = (v: unknown) => sql.json(JSON.parse(JSON.stringify(v ?? null)));

  return {
    async saveLead(lead) {
      await sql`
        insert into leads (id, tenant, data, created_at, updated_at)
        values (${lead.id}, ${lead.tenant}, ${toJson(lead)}, ${lead.createdAt}, ${lead.updatedAt})
        on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at`;
    },
    async getLead(tenant, id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
      const rows = await sql<{ data: Lead }[]>`select data from leads where id = ${id} and tenant = ${tenant}`;
      return rows[0]?.data;
    },
    async listLeads(tenant, limit) {
      const rows = await sql<{ data: Lead }[]>`
        select data from leads where tenant = ${tenant} order by updated_at desc limit ${limit}`;
      return rows.map((r) => r.data);
    },
    async logCrm(e) {
      await sql`
        insert into crm_log (at, tenant, lead_id, action, payload, result)
        values (${e.at}, ${e.tenant}, ${e.leadId}, ${e.action}, ${toJson(e.payload)}, ${e.result})`;
    },
    async listCrmLog(tenant, limit) {
      const rows = await sql<{ at: Date; tenant: string; lead_id: string; action: CrmLogEntry["action"]; payload: unknown; result: string }[]>`
        select at, tenant, lead_id, action, payload, result from crm_log
        where tenant = ${tenant} order by at desc limit ${limit}`;
      return rows.map((r) => ({ at: r.at.toISOString(), tenant: r.tenant, leadId: r.lead_id, action: r.action, payload: r.payload, result: r.result }));
    },
  };
}
