import { APP_VISTO_INSPECTION } from "@/lib/inspection/defaults";
import type { Tenant } from "@/lib/types";

/**
 * VIX Benefícios: primeiro cliente real, ligado ao Power CRM.
 * Planos, preços e regras de aceitação vêm do Power da VIX; `pricing` e
 * boa parte de `acceptance` só valem se o modo voltar para "simulado".
 */
export const vix: Tenant = {
  slug: "vix",
  domains: [],
  branding: {
    name: "VIX Benefícios",
    // Cores e logos do site da VIX (vixprotecaoveicular.com.br).
    primaryColor: "#102848",
    accentColor: "#fe371d",
    logoLightUrl: "https://vixprotecaoveicular.com.br/wp-content/uploads/2026/10/logo-negativa.webp",
    logoUrl: "https://vixprotecaoveicular.com.br/wp-content/uploads/2026/10/logo.webp",
    whatsapp: "5527998332998",
    legalName: "VIX Benefícios e Socorro Mútuo",
    cnpj: "57.920.731/0001-72",
    assistancePhone: "0800 666 0606",
    headline: "Proteção veicular para acompanhar o seu caminho",
    subheadline: "Veja o preço da proteção do seu veículo em menos de 1 minuto, sem compromisso.",
    benefits: [
      { title: "Roubo e furto", text: "Proteção para o seu veículo contra roubo e furto." },
      { title: "Colisão", text: "Amparo em caso de batida, conforme o plano escolhido." },
      { title: "Assistência 24 horas", text: "Atendimento a qualquer hora para pedir assistência." },
    ],
  },
  acceptance: {
    vehicleTypes: ["carro", "moto", "caminhao"],
    minYear: 1950,
    maxFipeCents: Number.MAX_SAFE_INTEGER,
    blockedBrands: [],
    blockedModels: [],
    states: [],
    blockedCities: [],
    usageTypes: ["particular", "aplicativo", "taxi"],
  },
  pricing: { plans: [], bands: {}, stateMultiplier: {}, usageMultiplier: {}, enrollmentFeeCents: 0, coupons: {} },
  crm: {
    provider: "powercrm",
    mode: "power",
    tokenEnv: "POWER_TOKEN_VIX",
    // Só quem vem de anúncio do Meta (utm_source=meta/facebook/instagram ou fbclid) entra com a
    // origem 26323 "Meta Ads – Cotação online" (Minha empresa > Personalização > Origens).
    // Os demais ficam com a origem padrão do Power.
    power: { coop: 11778, origemByChannel: { meta: 26323 } },
  },
  // Conjunto de dados "Vix Proteçao Veicular (mensagens)" da conta de anúncios 1844479369419572.
  metaPixelId: "1944578693112024",
  // A VIX faz a vistoria pelo App Visto (Hinova), ligado ao Power: o checkout orienta o
  // cliente a baixar o app e a equipe libera a vistoria no Power (a API não libera, ver docs/power-api.md).
  inspection: APP_VISTO_INSPECTION,
};
