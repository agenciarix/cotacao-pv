/**
 * Cliente da Power API (https://power-crm.readme.io). Ver docs/power-api.md.
 * O fetch é injetável para os testes.
 */
export interface PowerItem {
  id: number;
  text: string;
  /** Nos modelos: código FIPE. */
  back?: string | null;
  /** Nos modelos: valor FIPE em reais. */
  value?: number | null;
}

export interface PowerPlanItem {
  id?: number;
  name?: string;
  description?: string;
  value?: number;
}

export interface PowerPlan {
  planId: number;
  name: string;
  tablePricePlanId: number;
  price: number;
  accessPrice?: number;
  /** Rastreador: incluso no plano e valor de instalação. */
  trackerIncluded?: boolean;
  trackerPrice?: number;
  /** Participação (franquia) em reais, por evento. */
  franchisePrice?: number;
  hideFranchise?: boolean;
  active?: boolean;
  isSelected?: boolean;
  coverages?: PowerPlanItem[];
  assistances?: PowerPlanItem[];
  benefits?: PowerPlanItem[];
}

export interface PowerPlansResponse {
  quotationCode: string;
  acquisitionPrice?: number;
  monthlyPrice?: number;
  trackerPrice?: number;
  plans: PowerPlan[];
}

export class PowerApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Fetch = typeof fetch;

export class PowerClient {
  constructor(
    private token: string,
    private base = "https://api.powercrm.com.br",
    private fetchImpl: Fetch = fetch,
  ) {}

  private async request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    return this.send<T>(method, path, body !== undefined ? JSON.stringify(body) : undefined, body !== undefined ? "application/json" : undefined);
  }

  private async send<T>(method: "GET" | "POST", path: string, body?: BodyInit, contentType?: string, timeoutMs = 15_000): Promise<T> {
    const res = await this.fetchImpl(this.base + path, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.token}`,
        ...(contentType ? { "Content-Type": contentType } : {}),
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) {
      let message = text.slice(0, 300);
      try {
        const j = JSON.parse(text);
        message = (j.errors ?? j.errorVO?.errors ?? [j.message ?? j.error]).join("; ") || message;
      } catch {
        /* texto puro */
      }
      throw new PowerApiError(res.status, `Power API ${res.status}: ${message}`);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }

  async createQuotation(data: Record<string, unknown>): Promise<string> {
    const r = await this.request<{ quotationResponse?: { quotationCode?: string }; quotationCode?: string }>(
      "POST",
      "/api/quotation/add",
      data,
    );
    const code = r.quotationResponse?.quotationCode ?? r.quotationCode;
    if (!code) throw new PowerApiError(502, "Power API não devolveu o código da cotação.");
    return code;
  }

  updateQuotation(code: string, data: Record<string, unknown>) {
    return this.request<unknown>("POST", "/api/quotation/update", { ...data, code });
  }

  plans(code: string) {
    return this.request<PowerPlansResponse>("GET", `/api/quotation/plansQuotation?quotationCode=${encodeURIComponent(code)}`);
  }

  /**
   * Abre a inspeção (vistoria) da cotação: POST /api/quotation/open-inspection.
   * A documentação não mostra a resposta; procuramos o id em `body`. Ver docs/power-api.md.
   */
  async openInspection(quotationCode: string, observation?: string): Promise<{ id?: string; raw: unknown }> {
    const r = await this.request<unknown>("POST", "/api/quotation/open-inspection", {
      quotationCode,
      ...(observation ? { observation } : {}),
    });
    return { id: findInspectionId(r), raw: r };
  }

  /** Foto da vistoria: POST /api/quotation/send-photo?inspectionId= com o arquivo cru no corpo. */
  sendInspectionPhoto(inspectionId: string, data: Uint8Array, contentType: string, filename: string) {
    return this.sendFile(`/api/quotation/send-photo?inspectionId=${encodeURIComponent(inspectionId)}`, data, contentType, filename);
  }

  /** Anexo da cotação (documentos): POST /api/quotation/send-attachment?quotationCode=. */
  sendAttachment(quotationCode: string, data: Uint8Array, contentType: string, filename: string) {
    return this.sendFile(`/api/quotation/send-attachment?quotationCode=${encodeURIComponent(quotationCode)}`, data, contentType, filename);
  }

  /** Observação na cotação: POST /api/quotation/send-observation?quotationCode=&observation=. */
  sendObservation(quotationCode: string, observation: string) {
    return this.send<unknown>(
      "POST",
      `/api/quotation/send-observation?quotationCode=${encodeURIComponent(quotationCode)}&observation=${encodeURIComponent(observation)}`,
    );
  }

  /**
   * A documentação pede o arquivo cru (application/octet-stream). Se o Power recusar o formato,
   * tenta de novo como formulário (campo "file"), que é o comum nesse tipo de API.
   * TODO(power): confirmar o formato no primeiro envio real e tirar a segunda tentativa.
   */
  private async sendFile(path: string, data: Uint8Array, contentType: string, filename: string) {
    const bytes = new Uint8Array(data);
    try {
      return await this.send<unknown>("POST", path, new Blob([bytes], { type: contentType }), "application/octet-stream", 60_000);
    } catch (err) {
      if (!(err instanceof PowerApiError) || ![400, 415, 422].includes(err.status)) throw err;
      const form = new FormData();
      form.append("file", new Blob([bytes], { type: contentType }), filename);
      return await this.send<unknown>("POST", path, form, undefined, 60_000);
    }
  }

  brands(type: 1 | 2 | 3) {
    return this.request<PowerItem[]>("GET", `/api/quotation/cb?type=${type}`);
  }
  years(brandId: string | number) {
    return this.request<PowerItem[]>("GET", `/api/quotation/bmy?cb=${encodeURIComponent(brandId)}`);
  }
  models(brandId: string | number, yearId: string | number) {
    return this.request<PowerItem[]>("GET", `/api/quotation/cmby?cb=${encodeURIComponent(brandId)}&cy=${encodeURIComponent(yearId)}`);
  }
  states() {
    return this.request<PowerItem[]>("GET", "/api/quotation/stt");
  }
  cities(stateId: number) {
    return this.request<PowerItem[]>("GET", `/api/quotation/ct?st=${stateId}`);
  }
}

/** Procura o id da inspeção na resposta do Power (formato não documentado). */
export function findInspectionId(r: unknown): string | undefined {
  if (typeof r === "number" || (typeof r === "string" && /^\d+$/.test(r))) return String(r);
  if (!r || typeof r !== "object") return undefined;
  const o = r as Record<string, unknown>;
  for (const k of ["inspectionId", "id", "idInspection", "inspection_id"]) {
    const v = o[k];
    if (typeof v === "number" || (typeof v === "string" && /^\d+$/.test(v))) return String(v);
  }
  for (const k of ["body", "data", "inspection", "inspectionResponse"]) {
    const found = findInspectionId(o[k]);
    if (found) return found;
  }
  return undefined;
}

export function powerClientFor(tokenEnv: string, fetchImpl?: Fetch): PowerClient {
  const token = process.env[tokenEnv];
  if (!token) throw new PowerApiError(500, `Token do Power não configurado (${tokenEnv}).`);
  return new PowerClient(token, process.env.POWER_API_BASE || "https://api.powercrm.com.br", fetchImpl);
}
