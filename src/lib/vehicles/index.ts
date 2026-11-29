import { powerClientFor } from "../power/client";
import { powerCatalogFor } from "../power/catalog";
import { matchPlateToPower } from "../power/plate";
import type { Tenant, VehicleType } from "../types";
import { apiPlacasFromEnv } from "./apiplacas";
import { mockCatalog, mockPlates } from "./mock";
import { parallelumCatalog } from "./parallelum";
import type { PlateLookupResult, PlateProvider, VehicleCatalog } from "./types";

/** No modo Power o catálogo vem do Power (os ids são exigidos na cotação). */
export function getCatalog(tenant: Tenant): VehicleCatalog {
  if (tenant.crm.mode === "power") return powerCatalogFor(tenant);
  return process.env.FIPE_MODE === "parallelum" ? parallelumCatalog : mockCatalog;
}

/** API PLACAS quando API_PLACAS_TOKEN está configurado; senão, placas de exemplo. */
export function getPlateProvider(): PlateProvider {
  return apiPlacasFromEnv() ?? mockPlates;
}

/** No modo Power só oferecemos a busca por placa com um serviço real (as placas de exemplo não casam com o Power). */
export function plateLookupEnabled(tenant: Tenant): boolean {
  return tenant.crm.mode !== "power" || apiPlacasFromEnv() !== null;
}

/** Consulta a placa e, no modo Power, já devolve os ids do catálogo do Power. */
export async function lookupPlate(tenant: Tenant, plate: string, type: VehicleType): Promise<PlateLookupResult> {
  const result = await getPlateProvider().lookup(plate);
  if (tenant.crm.mode !== "power" || !result.found) return result;
  const matched = await matchPlateToPower(powerClientFor(tenant.crm.tokenEnv), result.type ?? type, result);
  // Achou a placa mas não o modelo no Power: o cliente escolhe na lista.
  return matched ?? { ...result, fipeValueCents: undefined, refs: undefined };
}

export type * from "./types";
