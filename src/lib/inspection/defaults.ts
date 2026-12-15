import type { InspectionConfig } from "./types";

/**
 * Roteiro padrão de vistoria de proteção veicular. Cada associação pode trocar
 * a lista inteira em `tenant.inspection.photos` (e `documents`).
 */
export const DEFAULT_INSPECTION: InspectionConfig = {
  enabled: true,
  mode: "propria",
  stage: "apos-dados",
  deadlineHours: 72,
  maxAttempts: 3,
  maxExtraPhotos: 6,
  requireLocation: true,
  photos: [
    {
      id: "frente-codigo",
      name: "Frente com o código",
      description: "Fique de frente para o veículo, com a placa visível, segurando o papel com o código da vistoria.",
      required: true,
      showCode: true,
    },
    { id: "frente", name: "Frente", description: "Frente inteira do veículo, com a placa legível.", required: true },
    { id: "diagonal-dianteira-esq", name: "Diagonal dianteira esquerda", description: "Pegue a frente e a lateral do motorista na mesma foto.", required: true },
    { id: "lateral-esq", name: "Lateral esquerda", description: "Lateral do motorista inteira, de ponta a ponta.", required: true },
    { id: "diagonal-traseira-esq", name: "Diagonal traseira esquerda", description: "Pegue a traseira e a lateral do motorista na mesma foto.", required: true },
    {
      id: "traseira-codigo",
      name: "Traseira com o código",
      description: "Traseira inteira, com a placa legível, segurando o papel com o código da vistoria.",
      required: true,
      showCode: true,
    },
    { id: "diagonal-traseira-dir", name: "Diagonal traseira direita", description: "Pegue a traseira e a lateral do passageiro na mesma foto.", required: true },
    { id: "lateral-dir", name: "Lateral direita", description: "Lateral do passageiro inteira, de ponta a ponta.", required: true },
    { id: "diagonal-dianteira-dir", name: "Diagonal dianteira direita", description: "Pegue a frente e a lateral do passageiro na mesma foto.", required: true },
    { id: "teto", name: "Teto", description: "Teto do veículo, de cima ou de lado, mostrando a pintura.", required: false },
    { id: "painel", name: "Painel ligado", description: "Painel com o motor ligado, mostrando a quilometragem e as luzes de aviso.", required: true },
    { id: "hodometro", name: "Hodômetro", description: "Foto de perto da quilometragem.", required: true },
    { id: "banco-dianteiro", name: "Bancos dianteiros", description: "Bancos da frente, pela porta do motorista.", required: true },
    { id: "banco-traseiro", name: "Bancos traseiros", description: "Bancos de trás, pela porta traseira.", required: false },
    { id: "motor", name: "Motor", description: "Capô aberto, mostrando o motor inteiro.", required: true },
    { id: "chassi", name: "Número do chassi", description: "Chassi gravado no veículo (assoalho, coluna ou para-brisa), legível.", required: true },
    { id: "pneus", name: "Pneus e estepe", description: "Um pneu da frente e o estepe, mostrando o estado da borracha.", required: false },
    { id: "porta-malas", name: "Porta-malas", description: "Porta-malas aberto, com o estepe e as ferramentas.", required: false },
  ],
  documents: [
    { id: "cnh", name: "CNH", description: "Carteira de motorista do titular, aberta, frente e verso.", required: true },
    { id: "crlv", name: "Documento do veículo (CRLV)", description: "CRLV do veículo. Pode ser o PDF do app Carteira Digital de Trânsito.", required: true },
    { id: "comprovante", name: "Comprovante de residência", description: "Conta de luz, água ou telefone dos últimos 3 meses.", required: false },
  ],
};

/** Lojas do App Visto (Hinova). */
export const APP_VISTO = {
  android: "https://play.google.com/store/apps/details?id=com.movbr.android.vistoria",
  ios: "https://apps.apple.com/br/app/id1528046192",
};

/** Associação que faz a vistoria pelo App Visto. */
export const APP_VISTO_INSPECTION: InspectionConfig = { ...DEFAULT_INSPECTION, mode: "app-visto" };
