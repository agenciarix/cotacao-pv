# Power API: o que usamos

Fonte: documentação oficial em https://power-crm.readme.io (link do próprio Power em
Minha empresa > Plugins > Power API). Lida em 27/11/2026.

- Base: `https://api.powercrm.com.br`
- Autenticação: `Authorization: Bearer <token>`. O token é criado em Minha empresa > Plugins > Power API > Adicionar.
  Sem token a API responde 401.

## Fluxo de cotação

| Passo | Chamada | Observação |
| --- | --- | --- |
| Criar cotação | `POST /api/quotation/add` | Só `name` é obrigatório. Aceita `phone`, `email`, `plts` (placa), `mdl`, `mdlYr`, `city`, `coop`, `origemId`, `leadSource`, `slsmnId`, `workVehicle`, `discount`. A resposta traz `quotationResponse.quotationCode`. |
| Atualizar cotação | `POST /api/quotation/update` | `code` obrigatório. Aceita veículo (`mdl`, `mdlYr`, `plates`, `chassi`, `fuel`...), endereço (`addressZipcode`, `addressAddress`...), `fullName`, `registration` (CPF), `email` e `tppId` (plano escolhido). |
| Planos e preços | `GET /api/quotation/plansQuotation?quotationCode=` | **O Power calcula o preço** com as tabelas da associação. Retorna `acquisitionPrice` (adesão), `monthlyPrice` e `plans[]` com `planId`, `name`, `tablePricePlanId`, `price`, `coverages`, `assistances`, `benefits`. |
| FIPE da cotação | `GET /api/quotation/quotationFipeApi?quotationCode=` | |
| Consultar | `GET /api/quotation/{quotationCode}` | |
| Mover no funil | `POST /api/quotation/card/move?quotationCode=&cardColumn=` | |
| Observação | `POST /api/quotation/send-observation?quotationCode=&observation=` | |

## Catálogo (ids do Power)

| Dado | Chamada |
| --- | --- |
| Marcas | `GET /api/quotation/cb?type=` (1 carro/utilitário, 2 moto, 3 caminhão) |
| Anos da marca | `GET /api/quotation/bmy?cb=` |
| Modelos da marca no ano | `GET /api/quotation/cmby?cb=&cy=` |
| Estados | `GET /api/quotation/stt` |
| Cidades | `GET /api/quotation/ct?st=` |

Todos devolvem `[{ id, text }]`. A ordem é marca, depois **ano**, depois modelo.

## Conta de teste (VIX Benefícios)

- Cooperativa: `VIX BENEFICIOS E SOCORRO MUTUO`, id `11778`.

## Suposições a confirmar no primeiro teste com token

- `plans[].price` é a mensalidade do plano e `acquisitionPrice` é a taxa de adesão.
- `tppId` da atualização recebe o `tablePricePlanId` do plano escolhido.
- O Power devolve `plans` vazio quando o veículo ou a cidade não são aceitos.

## Testado na conta da VIX (2026-11-29, só leitura)

- `stt`, `ct?st=8` (Espírito Santo, Vitória = 78), `cb?type=1` (108 marcas), `cb?type=2` (motos), `bmy`, `cmby` responderam 200.
- `bmy` começa com **"Zero KM" (id 32000)** antes dos anos; o catálogo trata como ano corrente.
- `cmby` devolve em cada modelo `back` = código FIPE e `value` = valor FIPE em reais; o catálogo repassa como `fipeCode` e `fipeValueCents`.
- Nomes de marca do Power não são os da FIPE (ex.: "VW - VolksWagen").
- Cotação de teste "TESTE COTACAO PV" (código `DalmnGNq`, Fiat Argo 1.0 Zero KM, Vitória/ES), criada com ok do Genidar:
  - `add` + `update` (mdl, mdlYr, city) → `plansQuotation` devolveu BASIC R$ 284,90, PLUS R$ 299,90, MASTER R$ 339,90.
  - **Confirmado:** `price` = mensalidade; `accessPrice` (por plano) = adesão (R$ 150); `tablePricePlanId` é o id aceito em `tppId` (após o update, `isSelected` = true no PLUS e `monthlyPrice` = 299,90).
  - Novos campos usados: `franchisePrice` = participação por evento (R$ 5.433,72 ≈ 6% da FIPE), `hideFranchise`, `trackerIncluded` + `trackerPrice` (R$ 120). Também vêm `optionals` (6 opcionais), ainda não exibidos.
  - Etapa "dados" (CPF/endereço) não foi testada para não gravar dados fictícios.

### Token no ambiente de nuvem do Claude
O token fica como segredo de rede do ambiente (host `api.powercrm.com.br`, header `Authorization`), e o proxy injeta o header. Para rodar o app nesse ambiente:

```
NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt POWER_TOKEN_VIX=injetado-pelo-proxy npm run dev
```
(o valor de `POWER_TOKEN_VIX` é só um marcador; o proxy substitui o header). Em produção, `POWER_TOKEN_VIX` recebe o token real.

## Consulta de placa (API PLACAS)
- `GET https://wdapi2.com.br/v3/basico-fipe/{placa}` com `Authorization: Bearer <token>` (R$ 0,03 + R$ 0,05; erros não cobram).
- `fipe.dados` é uma lista de modelos FIPE com `score`; usamos em ordem de score.
- Casamento com o Power (`src/lib/power/plate.ts`): marca pelo nome FIPE, ano pelo ano modelo (ou Zero KM, id 32000), modelo pelo código FIPE (`back` em `cmby`).
- Se não casar, o checkout mostra o que achou e pede para a pessoa escolher na lista.

## Vistoria online (2026-12-14)
Endpoints da documentação, usados em `src/lib/inspection/service.ts`:

| Passo | Chamada |
| --- | --- |
| Abrir a inspeção | `POST /api/quotation/open-inspection` com JSON `{ quotationCode, observation }`. A resposta é `ResponseEntity` (`body`, `statusCode`); a documentação não diz onde vem o id, então procuramos `id`/`inspectionId` em `body`. |
| Foto da inspeção | `POST /api/quotation/send-photo?inspectionId=` com o arquivo cru (`application/octet-stream`). |
| Documento | `POST /api/quotation/send-attachment?quotationCode=` com o arquivo cru. |
| Resumo | `POST /api/quotation/send-observation?quotationCode=&observation=` |

**A confirmar no primeiro envio real (com ok do Genidar):** onde vem o id da inspeção, se o arquivo cru é aceito
(se o Power recusar com 400/415/422, o código tenta de novo como formulário com o campo `file`) e como as fotos
aparecem no Power. Até lá a vistoria fica desligada na VIX (`inspection.enabled: false`) e ligada só na demo.

### Teste na VIX (2026-12-14, cotação de teste DalmnGNq, com ok do Genidar)
- `GET /api/quotation/DalmnGNq` → `inspection: null`, `consultantId: null`.
- `open-inspection` com JSON `{quotationCode, observation}` → **500** sem mensagem. Sem `quotationCode` no corpo → 412 "Cotação não encontrada", então o corpo JSON é lido.
- `send-attachment` (arquivo cru e também multipart `file`) → **500**.
- `send-observation` (query) → **500**, mesmo sendo só texto.
- Hipóteses: a cotação precisa de consultor (está sem), ou o módulo de vistoria não está ativo na conta. A confirmar com a VIX/suporte do Power.
- 2º teste (cotação nova `EBJpBz2E`, "TESTE VISTORIA PV", Fiat Argo 2022, Vitória, plano BASIC gravado por `tppId`, placa TST1A23): `open-inspection`, `send-observation` e `send-attachment` continuam em **500**. Então não é o plano. Restam: consultor na cotação (`slsmnId` vazio), permissão do token/usuário da API ou falha do próprio Power. Perguntar ao suporte do Power.
- Investigação no painel do Power (2026-12-14, cotação EBJpBz2E):
  - "Liberar vistoria" exige, nesta ordem: **origem do lead**, **plano selecionado** e **aceite da cotação** (botão "Aceitar" em Cotações, `POST /company/acceptQuotation` no app; não há endpoint público de aceite). A API devolve 500 em vez de dizer o que falta.
  - `POST /api/quotation/update` **sem `tppId` desmarca o plano** (o `origemId` gravado depois do plano apagou a seleção). `origemId` é aceito no update.
  - Com os três pré-requisitos, a API ainda deu 500. O painel abre um formulário: quem faz a vistoria (eu mesmo / o associado faz a própria / vistoriador), **tipo de vistoria** (na VIX: Carro 51482, Moto 51481, Revistoria 51483), data e endereço. A vistoria roda no **App Visto** e precisa de um vistoriador responsável; sem o usuário na lista, vai para o usuário padrão da associação. O `open-inspection` público não recebe tipo nem vistoriador, o que explica o 500.
  - O histórico da cotação registra "A api liberou a vistoria do veículo" a cada chamada, mesmo com o 500.

### Modo de vistoria por associação (15/12/2026)

- `inspection.mode = "app-visto"` (VIX): ao concluir a cotação, o cliente vê os passos do App Visto (baixar o app, pedir o código no WhatsApp, digitar o código). A vistoria é liberada pela equipe no painel do Power; fotos seguem Power → SGA nativamente.
- `inspection.mode = "propria"` (demo e associações sem Visto): nossa vistoria online. Fotos e documentos ficam no Vercel Blob privado (`BLOB_READ_WRITE_TOKEN`) e aparecem no painel em `/painel` (links protegidos por `PAINEL_CHAVE`). Envio ao Power só com `sendToCrm: true`.
- `update` dos dados agora reenvia `tppId`, porque o Power desmarca o plano quando ele falta.
