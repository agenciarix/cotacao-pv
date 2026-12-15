/**
 * Vistoria online: a pessoa fotografa o veículo pelo celular, com a câmera ao vivo
 * (sem galeria), seguindo um roteiro de fotos definido pela associação.
 */

/** Uma foto do roteiro. */
export interface InspectionPhotoSpec {
  /** Identificador estável (vai no registro e no nome do arquivo). */
  id: string;
  /** Nome curto, ex.: "Frente do veículo". */
  name: string;
  /** Como tirar a foto. */
  description: string;
  /** Imagem de exemplo mostrada antes de abrir a câmera. */
  exampleUrl?: string;
  required: boolean;
  /** Câmera usada. Padrão: traseira. */
  camera?: "traseira" | "frontal";
  /** Pede que o papel com o código da vistoria apareça na foto. */
  showCode?: boolean;
}

/** Um documento pedido depois das fotos (foto ou PDF). */
export interface InspectionDocumentSpec {
  id: string;
  name: string;
  description: string;
  required: boolean;
}

/** Onde a vistoria entra no checkout. Só "apos-dados" existe enquanto não há pagamento. */
export type InspectionStage = "apos-dados" | "apos-pagamento";

/**
 * Como a associação faz a vistoria:
 * - "propria": a nossa vistoria pelo navegador; fotos ficam no nosso sistema (painel).
 * - "app-visto": a associação usa o App Visto (Hinova) ligado ao Power; o checkout
 *   orienta o cliente a baixar o app e a equipe libera a vistoria no Power.
 */
export type InspectionMode = "propria" | "app-visto";

export interface InspectionConfig {
  enabled: boolean;
  mode: InspectionMode;
  stage: InspectionStage;
  /**
   * Também tenta mandar as fotos para o Power (open-inspection/send-photo).
   * Desligado: em 14/12/2026 a API do Power devolveu 500 nesses endpoints (ver docs/power-api.md).
   */
  sendToCrm?: boolean;
  /** Prazo para concluir, em horas, contado de quando o link é criado. */
  deadlineHours: number;
  /** Quantas vezes a pessoa pode começar a vistoria. */
  maxAttempts: number;
  /** Fotos extras livres (avarias, acessórios). 0 desliga. */
  maxExtraPhotos: number;
  /** Exige localização (GPS) para tirar as fotos. */
  requireLocation: boolean;
  photos: InspectionPhotoSpec[];
  documents: InspectionDocumentSpec[];
}

export type InspectionStatus = "pendente" | "enviada";

/** Carimbo gravado em cada foto. */
export interface PhotoStamp {
  takenAt: string;
  lat?: number;
  lng?: number;
  /** Precisão do GPS em metros. */
  accuracy?: number;
}

export interface InspectionPhotoRecord extends PhotoStamp {
  /** Id da foto do roteiro, "extra-N" ou "doc-<id>". */
  item: string;
  receivedAt: string;
  bytes: number;
  contentType?: string;
  /** Caminho do arquivo no nosso armazenamento. */
  storedAt?: string;
  /** Enviada ao CRM. */
  sent: boolean;
  error?: string;
}

/** Estado da vistoria, guardado junto com a cotação. */
export interface InspectionState {
  /** Segredo do link (o link é <id da cotação>.<token>). */
  token: string;
  /** Código para escrever no papel e mostrar nas fotos. */
  code: string;
  createdAt: string;
  expiresAt: string;
  attempts: number;
  status: InspectionStatus;
  /** Id da inspeção aberta no Power. */
  crmInspectionId?: string;
  crmError?: string;
  photos: InspectionPhotoRecord[];
  observation?: string;
  finishedAt?: string;
}
