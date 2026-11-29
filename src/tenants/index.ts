import type { Tenant } from "@/lib/types";
import { demo } from "./demo";
import { sulminas } from "./sulminas";
import { vix } from "./vix";

/**
 * Registro dos clientes. Por enquanto em código; depois vai para o banco
 * e para o painel administrativo.
 */
const TENANTS: Record<string, Tenant> = {
  [demo.slug]: demo,
  [sulminas.slug]: sulminas,
  [vix.slug]: vix,
};

export function getTenant(slug: string): Tenant | undefined {
  return TENANTS[slug];
}

export function listTenants(): Tenant[] {
  return Object.values(TENANTS);
}

/**
 * Cliente dono de um domínio (sem porta, sem diferenciar maiúsculas).
 * 1) Domínio próprio do cliente, listado em `domains`.
 * 2) Subdomínio do nosso domínio: vix.cotacaopv.com.br -> "vix"
 *    (COTACAO_BASE_DOMAIN=cotacaopv.com.br).
 */
export function getTenantByHost(host: string | null | undefined, baseDomain = process.env.COTACAO_BASE_DOMAIN): Tenant | undefined {
  if (!host) return undefined;
  const h = host.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  const own = Object.values(TENANTS).find((t) => t.domains.some((d) => d.toLowerCase() === h));
  if (own) return own;
  const base = baseDomain?.trim().toLowerCase().replace(/^\./, "");
  if (base && h.endsWith(`.${base}`)) {
    const sub = h.slice(0, -(base.length + 1));
    if (!sub.includes(".")) return TENANTS[sub];
  }
  return undefined;
}
