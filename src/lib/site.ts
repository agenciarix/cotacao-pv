/**
 * Configuração da página de vendas (cotacaopv.com.br).
 * - NEXT_PUBLIC_SALES_WHATSAPP: WhatsApp comercial que recebe os interessados (só dígitos, com 55).
 * - NEXT_PUBLIC_SALES_META_PIXEL_ID: Pixel do Meta da própria Cotação PV (opcional).
 */
export const SALES_WHATSAPP = (process.env.NEXT_PUBLIC_SALES_WHATSAPP || "5531999551137").replace(/\D/g, "");
export const SALES_PIXEL_ID = process.env.NEXT_PUBLIC_SALES_META_PIXEL_ID ?? "";
/** Associação de demonstração (dados fictícios, CRM simulado). */
export const DEMO_URL = process.env.NEXT_PUBLIC_SALES_DEMO_URL ?? "https://demo.cotacaopv.com.br";

export function whatsappLink(text: string): string {
  const base = SALES_WHATSAPP ? `https://wa.me/${SALES_WHATSAPP}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
