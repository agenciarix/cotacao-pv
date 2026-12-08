import { describe, expect, it } from "vitest";
import { demo } from "@/tenants/demo";
import { vix } from "@/tenants/vix";
import { channelOf, parseAttribution, powerOrigemFor } from "./attribution";
import type { Tenant } from "./types";

describe("canal do lead", () => {
  it("reconhece anúncio do Meta pela UTM ou pelo fbclid", () => {
    expect(channelOf({ utm_source: "meta" })).toBe("meta");
    expect(channelOf({ utm_source: "Facebook" })).toBe("meta");
    expect(channelOf({ utm_source: "instagram" })).toBe("meta");
    expect(channelOf({ fbclid: "IwAR0abc" })).toBe("meta");
  });

  it("reconhece Google e trata o resto como outros", () => {
    expect(channelOf({ gclid: "Cj0K" })).toBe("google");
    expect(channelOf({ utm_source: "google" })).toBe("google");
    expect(channelOf({ utm_source: "site" })).toBe("outros");
    expect(channelOf(undefined)).toBe("outros");
  });
});

describe("parâmetros do link", () => {
  it("guarda só os parâmetros conhecidos e não vazios", () => {
    expect(parseAttribution({ utm_source: "meta", utm_campaign: "vix-cotacao", utm_term: "", outro: "x" })).toEqual({
      utm_source: "meta",
      utm_campaign: "vix-cotacao",
    });
  });

  it("ignora entrada inválida em vez de recusar a cotação", () => {
    expect(parseAttribution(undefined)).toBeUndefined();
    expect(parseAttribution("lixo")).toBeUndefined();
    expect(parseAttribution({ utm_source: 123 })).toBeUndefined();
    expect(parseAttribution({ utm_source: "x".repeat(300) })).toBeUndefined();
  });
});

describe("origem no Power", () => {
  it("VIX: só anúncio do Meta entra como Meta Ads – Cotação online", () => {
    expect(powerOrigemFor(vix, { utm_source: "meta" })).toBe(26323);
    expect(powerOrigemFor(vix, { fbclid: "IwAR0abc" })).toBe(26323);
    expect(powerOrigemFor(vix, { utm_source: "site" })).toBeUndefined();
    expect(powerOrigemFor(vix, undefined)).toBeUndefined();
  });

  it("usa a origem padrão quando o canal não tem uma própria", () => {
    const t: Tenant = { ...demo, crm: { ...demo.crm, power: { origemId: 10, origemByChannel: { meta: 20 } } } };
    expect(powerOrigemFor(t, { utm_source: "meta" })).toBe(20);
    expect(powerOrigemFor(t, { utm_source: "google" })).toBe(10);
    expect(powerOrigemFor(t, undefined)).toBe(10);
  });
});
