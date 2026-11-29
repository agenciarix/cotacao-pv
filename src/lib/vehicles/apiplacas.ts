import type { VehicleType } from "../types";
import type { PlateCandidate, PlateLookupResult, PlateProvider } from "./types";

/**
 * API PLACAS (apiplacas.com.br): GET /v3/basico-fipe/{placa}, Bearer token.
 * Custo: básico R$ 0,03 + FIPE R$ 0,05 por placa; erros não são cobrados.
 */
const BASE = process.env.API_PLACAS_BASE ?? "https://wdapi2.com.br/v3";
const TOKEN_ENV = "API_PLACAS_TOKEN";

type Fetch = typeof fetch;

interface BasicoDados {
  marca?: string;
  modelo?: string;
  marcamodelo?: string;
  ano?: string;
  anoModelo?: string;
  tipo?: string;
  especie?: string;
}

interface FipeDados {
  valor?: string;
  marca?: string;
  modelo?: string;
  ano?: number;
  codigo_fipe?: string;
  score?: number;
}

interface Resposta {
  error?: boolean;
  codigo?: string;
  basico?: { error?: boolean; dados?: BasicoDados };
  fipe?: { error?: boolean; dados?: FipeDados[] };
}

export function parseBRLToCents(valor: string | undefined): number | undefined {
  if (!valor) return undefined;
  const n = Number(valor.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined;
}

export function vehicleTypeFrom(tipo = "", especie = ""): VehicleType | undefined {
  const t = `${tipo} ${especie}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/moto|ciclomotor|triciclo|quadriciclo/.test(t)) return "moto";
  if (/caminhao|trator|onibus|micro-onibus/.test(t)) return "caminhao";
  if (/camioneta|caminhonete|utilitario/.test(t)) return "utilitario";
  if (/automovel|passageiro/.test(t)) return "carro";
  return undefined;
}

/** Converte a resposta do API PLACAS no formato do checkout. */
export function fromApiPlacas(res: Resposta): PlateLookupResult {
  const b = res.basico?.dados;
  const candidates: PlateCandidate[] = (res.fipe?.dados ?? [])
    .filter((f) => f.codigo_fipe)
    .sort((x, y) => (y.score ?? 0) - (x.score ?? 0))
    .map((f) => ({ fipeCode: f.codigo_fipe!, model: f.modelo ?? "", fipeValueCents: parseBRLToCents(f.valor), score: f.score }));
  if (!b && candidates.length === 0) return { found: false };
  const best = candidates[0];
  const fipeYear = res.fipe?.dados?.find((f) => f.codigo_fipe === best?.fipeCode)?.ano;
  const year = Number(b?.anoModelo || b?.ano) || fipeYear;
  return {
    found: true,
    type: vehicleTypeFrom(b?.tipo, b?.especie),
    brand: res.fipe?.dados?.[0]?.marca ?? b?.marca,
    model: best?.model || b?.modelo || b?.marcamodelo,
    year: year || undefined,
    fipeCode: best?.fipeCode,
    fipeValueCents: best?.fipeValueCents,
    candidates,
  };
}

export function apiPlacasProvider(token: string, fetchImpl: Fetch = fetch): PlateProvider {
  return {
    async lookup(plate) {
      const res = await fetchImpl(`${BASE}/basico-fipe/${encodeURIComponent(plate)}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
      if (res.status === 404 || res.status === 400) return { found: false };
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as Resposta | null;
        throw new Error(`API PLACAS ${res.status}${body?.codigo ? ` (${body.codigo})` : ""}`);
      }
      return fromApiPlacas((await res.json()) as Resposta);
    },
  };
}

export function apiPlacasFromEnv(): PlateProvider | null {
  const token = process.env[TOKEN_ENV];
  return token ? apiPlacasProvider(token) : null;
}
