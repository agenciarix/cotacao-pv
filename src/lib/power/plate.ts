import { normalize } from "../format";
import type { VehicleType } from "../types";
import type { PlateLookupResult } from "../vehicles/types";
import type { PowerClient } from "./client";

const TYPE: Record<VehicleType, 1 | 2 | 3> = { carro: 1, utilitario: 1, moto: 2, caminhao: 3 };
const ZERO_KM = 32000;

/**
 * Casa o resultado da consulta de placa com o catálogo do Power:
 * marca pelo nome FIPE, ano pelo ano modelo e modelo pelo código FIPE (campo `back`).
 * Devolve null quando não dá para casar com segurança (o cliente escolhe na lista).
 */
export async function matchPlateToPower(
  client: PowerClient,
  type: VehicleType,
  plate: PlateLookupResult,
): Promise<PlateLookupResult | null> {
  if (!plate.found || !plate.brand || !plate.year || !plate.candidates?.length) return null;
  const brands = await client.brands(TYPE[type]);
  const wanted = normalize(plate.brand);
  const brand =
    brands.find((b) => normalize(b.text) === wanted) ??
    brands.find((b) => normalize(b.text).includes(wanted) || wanted.includes(normalize(b.text)));
  if (!brand) return null;

  const years = await client.years(brand.id);
  const yearIds = years.filter((y) => y.text.includes(String(plate.year))).map((y) => y.id);
  if (plate.year >= new Date().getFullYear() && years.some((y) => y.id === ZERO_KM)) yearIds.push(ZERO_KM);

  for (const yearId of yearIds) {
    const models = await client.models(brand.id, yearId);
    for (const c of plate.candidates) {
      const model = models.find((m) => m.back === c.fipeCode);
      if (model) {
        return {
          ...plate,
          brand: brand.text,
          model: model.text,
          fipeCode: c.fipeCode,
          fipeValueCents: typeof model.value === "number" ? Math.round(model.value * 100) : c.fipeValueCents,
          refs: { cb: String(brand.id), mdlYr: String(yearId), mdl: String(model.id) },
        };
      }
    }
  }
  return null;
}
