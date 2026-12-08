import { z } from "zod";
import type { Attribution, Channel, Tenant } from "./types";

/**
 * De onde veio a pessoa que fez a cotação. O navegador manda os parâmetros do link
 * (UTMs e ids de clique) junto com nome e telefone; aqui eles são limpos e viram um canal.
 */

const text = z.string().trim().max(200).optional().catch(undefined);
const clickId = z.string().trim().max(500).optional().catch(undefined);

export const attributionSchema = z
  .object({
    utm_source: text,
    utm_medium: text,
    utm_campaign: text,
    utm_content: text,
    utm_term: text,
    fbclid: clickId,
    gclid: clickId,
  })
  .partial()
  .optional()
  .catch(undefined);

const META_SOURCES = ["meta", "facebook", "fb", "instagram", "ig", "facebook_ads", "meta_ads"];
const GOOGLE_SOURCES = ["google", "google_ads", "adwords"];

/** Limpa o que chegou do navegador; devolve undefined quando não há nada útil. */
export function parseAttribution(input: unknown): Attribution | undefined {
  const parsed = attributionSchema.parse(input);
  if (!parsed) return undefined;
  const clean = Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === "string" && v.length > 0));
  return Object.keys(clean).length ? (clean as Attribution) : undefined;
}

/** Canal do lead: anúncio do Meta, do Google ou outro (site, orgânico, link direto). */
export function channelOf(attr: Attribution | undefined): Channel {
  if (!attr) return "outros";
  const source = attr.utm_source?.toLowerCase();
  if (attr.fbclid || (source && META_SOURCES.includes(source))) return "meta";
  if (attr.gclid || (source && GOOGLE_SOURCES.includes(source))) return "google";
  return "outros";
}

/**
 * Origem do Power para o lead: a do canal, se o cliente configurou;
 * senão `origemId` (origem padrão); senão nenhuma (o Power usa a dele).
 */
export function powerOrigemFor(tenant: Tenant, attr: Attribution | undefined): number | undefined {
  const p = tenant.crm.power ?? {};
  return p.origemByChannel?.[channelOf(attr)] ?? p.origemId;
}
