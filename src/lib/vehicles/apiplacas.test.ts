import { describe, expect, it } from "vitest";
import { apiPlacasProvider, fromApiPlacas, parseBRLToCents, vehicleTypeFrom } from "./apiplacas";
import { matchPlateToPower } from "../power/plate";
import { PowerClient } from "../power/client";

const sample = {
  basico: { error: false, dados: { marca: "FIAT", modelo: "ARGO", anoModelo: "2024", tipo: "Automovel", especie: "Passageiro" } },
  fipe: {
    error: false,
    dados: [
      { valor: "R$ 80.000,00", marca: "Fiat", modelo: "ARGO DRIVE 1.0", ano: 2024, codigo_fipe: "001494-0", score: 70 },
      { valor: "R$ 75.500,50", marca: "Fiat", modelo: "ARGO 1.0 6V Flex", ano: 2024, codigo_fipe: "001509-1", score: 90 },
    ],
  },
};

describe("API PLACAS", () => {
  it("converte valores e tipos", () => {
    expect(parseBRLToCents("R$ 75.500,50")).toBe(7550050);
    expect(vehicleTypeFrom("Motocicleta")).toBe("moto");
    expect(vehicleTypeFrom("Automovel", "Passageiro")).toBe("carro");
  });

  it("escolhe o candidato FIPE de maior score", () => {
    const r = fromApiPlacas(sample);
    expect(r).toMatchObject({ found: true, type: "carro", brand: "Fiat", year: 2024, fipeCode: "001509-1", fipeValueCents: 7550050 });
    expect(r.candidates).toHaveLength(2);
  });

  it("placa não encontrada não é erro", async () => {
    const p = apiPlacasProvider("t", (async () => new Response("{}", { status: 404 })) as typeof fetch);
    expect(await p.lookup("ABC1D23")).toEqual({ found: false });
  });

  it("casa a placa com o catálogo do Power pelo código FIPE", async () => {
    const fake = (async (url: string) => {
      const u = String(url);
      const body = u.includes("/cb?")
        ? [{ id: 27, text: "Fiat" }]
        : u.includes("/bmy?")
          ? [{ id: 32000, text: "Zero KM" }, { id: 2024, text: "2024" }]
          : [{ id: 917, text: "ARGO 1.0 6V Flex", back: "001509-1", value: 76000 }];
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;
    const client = new PowerClient("t", "https://power.test", fake);
    const r = await matchPlateToPower(client, "carro", fromApiPlacas(sample));
    expect(r?.refs).toEqual({ cb: "27", mdlYr: "2024", mdl: "917" });
    expect(r?.fipeValueCents).toBe(7600000);
  });
});
