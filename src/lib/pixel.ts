/**
 * Eventos do funil de cotação para o Pixel do Meta.
 *
 * - Lead: deixou nome e WhatsApp (a cotação já foi criada no CRM).
 * - ViewContent: informou o veículo e viu os preços.
 * - InitiateCheckout: escolheu um plano.
 * - CompleteRegistration: enviou os dados finais (cotação concluída).
 *
 * O eventID segue `<evento>-<id da cotação>` para, no futuro, deduplicar com a API de Conversões.
 * Nenhum dado pessoal (nome, telefone, CPF) vai nos parâmetros.
 */
export type PixelEvent = "Lead" | "ViewContent" | "InitiateCheckout" | "CompleteRegistration";

type Fbq = (cmd: "track", event: PixelEvent, params?: Record<string, unknown>, options?: { eventID?: string }) => void;

export function trackPixel(event: PixelEvent, leadId: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (typeof fbq !== "function") return;
  try {
    fbq("track", event, params, { eventID: `${event}-${leadId}` });
  } catch {
    /* pixel nunca pode quebrar a cotação */
  }
}
