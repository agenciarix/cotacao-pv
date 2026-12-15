import { notFound } from "next/navigation";
import { formatBRL } from "@/lib/format";
import { listCrmLog, listLeads } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { getTenant } from "@/tenants";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ chave?: string }>;
};

/**
 * Painel provisório: leads e o que foi (ou seria) enviado ao Power CRM.
 * Em produção, exige PAINEL_CHAVE na URL (?chave=...). Vira painel com login na fase seguinte.
 */
function inspectionSummary(l: Lead, fileUrl: (item: string) => string) {
  const v = l.inspection;
  if (!v) return "—";
  const files = v.photos.filter((p) => p.storedAt);
  const failed = v.photos.filter((p) => p.error).length;
  const status = [
    v.status === "enviada" ? "Enviada" : `Pendente (até ${new Date(v.expiresAt).toLocaleString("pt-BR")})`,
    `código ${v.code}`,
    `${v.photos.length} arquivos`,
    `tentativa ${v.attempts}`,
    failed ? `${failed} com erro no CRM` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      {status}
      {v.observation ? <div>Obs.: {v.observation}</div> : null}
      {files.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
          {files.map((p) => (
            <a
              key={p.item}
              href={fileUrl(p.item)}
              target="_blank"
              rel="noreferrer"
              title={`${new Date(p.takenAt).toLocaleString("pt-BR")}${p.lat != null ? ` · ${p.lat}, ${p.lng} (±${Math.round(p.accuracy ?? 0)} m)` : ""}`}
            >
              {p.item}
            </a>
          ))}
        </div>
      )}
    </>
  );
}

export default async function PainelPage({ params, searchParams }: Props) {
  const tenant = getTenant((await params).tenant);
  if (!tenant) notFound();
  const key = process.env.PAINEL_CHAVE;
  const { chave } = await searchParams;
  if ((key && chave !== key) || (!key && process.env.NODE_ENV === "production")) notFound();

  const leads = await listLeads(tenant.slug);
  const log = (await listCrmLog(tenant.slug, 50));
  const mode = process.env.CRM_MODE === "power" ? "Power API" : "simulado";

  return (
    <main className="wrap" style={{ maxWidth: 1000, ["--primary" as string]: tenant.branding.primaryColor }}>
      <h1>Painel · {tenant.branding.name}</h1>
      <p className="sub">Integração com o Power CRM: modo {mode}.</p>

      <div className="card">
        <h2>Leads ({leads.length})</h2>
        <table>
          <thead>
            <tr><th>Atualizado</th><th>Nome</th><th>Telefone</th><th>Etapa</th><th>Veículo</th><th>Plano</th><th>CRM</th><th>Vistoria</th></tr>
          </thead>
          <tbody>
            {leads.map((l) => {
              const plan = l.quoteOptions?.find((o) => o.planId === l.chosenPlanId);
              return (
                <tr key={l.id}>
                  <td>{new Date(l.updatedAt).toLocaleString("pt-BR")}</td>
                  <td>{l.name}</td>
                  <td>{l.phone}</td>
                  <td>{l.step}</td>
                  <td>{l.vehicle ? `${l.vehicle.brand} ${l.vehicle.model} ${l.vehicle.year}` : "—"}</td>
                  <td>{plan ? `${plan.planName} ${formatBRL(plan.monthlyCents)}` : "—"}</td>
                  <td>{l.crmSyncError ? `Erro: ${l.crmSyncError}` : l.crmQuoteId ?? "—"}</td>
                  <td>{inspectionSummary(l, (item) => `/api/${tenant.slug}/painel/vistoria/${l.id}?item=${encodeURIComponent(item)}${chave ? `&chave=${encodeURIComponent(chave)}` : ""}`)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Envios ao Power CRM</h2>
        <table>
          <thead><tr><th>Quando</th><th>Ação</th><th>Id</th><th>Dados enviados</th></tr></thead>
          <tbody>
            {log.map((e, i) => (
              <tr key={i}>
                <td>{new Date(e.at).toLocaleString("pt-BR")}</td>
                <td>{e.action === "create" ? "Criar cotação" : "Atualizar cotação"}</td>
                <td>{e.result}</td>
                <td><pre>{JSON.stringify(e.payload, null, 2)}</pre></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
