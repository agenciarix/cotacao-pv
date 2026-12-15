import { NextResponse } from "next/server";
import { listTenants } from "@/tenants";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico da configuração: diz SE cada variável existe, nunca o valor.
 */
export function GET() {
  const has = (name: string) => Boolean(process.env[name]);
  return NextResponse.json({
    versao: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    banco: has("DATABASE_URL") || has("POSTGRES_URL"),
    fotos_vistoria: has("BLOB_READ_WRITE_TOKEN"),
    placas: has("API_PLACAS_TOKEN"),
    painel: has("PAINEL_CHAVE"),
    dominio_base: process.env.COTACAO_BASE_DOMAIN ?? null,
    power: Object.fromEntries(
      listTenants()
        .filter((t) => t.crm.mode === "power")
        .map((t) => [t.slug, has(t.crm.tokenEnv)]),
    ),
  });
}
