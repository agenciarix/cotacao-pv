import { describe, expect, it } from "vitest";
import { getTenantByHost } from "@/tenants";
import { routeForTenantHost } from "./routing";

describe("getTenantByHost", () => {
  it("acha o cliente pelo domínio, ignorando porta e maiúsculas", () => {
    expect(getTenantByHost("Cotacao.ProtegeDemo.com.br:443")?.slug).toBe("demo");
    expect(getTenantByHost("mutuasuldeminas.com.br")?.slug).toBe("sulminas");
    expect(getTenantByHost("localhost:3000")).toBeUndefined();
  });
  it("subdomínio do nosso domínio: vix.cotacaopv.com.br", () => {
    const base = "cotacaopv.com.br";
    expect(getTenantByHost("vix.cotacaopv.com.br", base)?.slug).toBe("vix");
    expect(getTenantByHost("VIX.CotacaoPV.com.br:443", base)?.slug).toBe("vix");
    expect(getTenantByHost("naoexiste.cotacaopv.com.br", base)).toBeUndefined();
    expect(getTenantByHost("a.vix.cotacaopv.com.br", base)).toBeUndefined();
    expect(getTenantByHost("cotacaopv.com.br", base)).toBeUndefined();
    expect(getTenantByHost("vix.outrodominio.com.br", base)).toBeUndefined();
  });
});

describe("routeForTenantHost", () => {
  it("subdomínio: raiz é o checkout e /api vai para a API do cliente", () => {
    expect(routeForTenantHost("demo", "/")).toEqual({ path: "/demo/cotacao", base: "" });
    expect(routeForTenantHost("demo", "/api/leads")).toEqual({ path: "/api/demo/leads", base: "" });
    expect(routeForTenantHost("demo", "/vistoria/abc.def")).toEqual({ path: "/demo/vistoria/abc.def", base: "" });
    expect(routeForTenantHost("demo", "/cotacao/vistoria/abc.def")).toEqual({ path: "/demo/vistoria/abc.def", base: "/cotacao" });
  });
  it("caminho /cotacao no site do cliente", () => {
    expect(routeForTenantHost("demo", "/cotacao")).toEqual({ path: "/demo/cotacao", base: "/cotacao" });
    expect(routeForTenantHost("demo", "/cotacao/")).toEqual({ path: "/demo/cotacao", base: "/cotacao" });
    expect(routeForTenantHost("demo", "/cotacao/api/leads/abc")).toEqual({ path: "/api/demo/leads/abc", base: "/cotacao" });
    expect(routeForTenantHost("demo", "/cotacao/painel")).toEqual({ path: "/demo/painel", base: "/cotacao" });
  });
  it("não deixa um domínio acessar outro cliente", () => {
    expect(routeForTenantHost("demo", "/api/sulminas/leads")?.path).toBe("/api/demo/sulminas/leads");
    expect(routeForTenantHost("demo", "/api/demo/leads")?.path).toBe("/api/demo/leads");
  });
  it("deixa passar o que não é do checkout", () => {
    expect(routeForTenantHost("demo", "/sobre")).toBeNull();
  });
});
