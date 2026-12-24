---
name: backend-logic-ai-architecture
description: Domain-driven architecture, commercial pricing integrity, Mercado Pago/Pix payment state machines, essential 3D e-commerce workflows, and server-side Gemini AI (@google/genai) patterns for INOVAPRO3D.
---

# Backend Logic, Domain & Applied AI Architecture — INOVAPRO3D

Skill de referência para Engenheiros de Software, Domínio e IA responsáveis pelas regras de negócio, integrações, APIs dual-runtime e inteligência aplicada no **INOVAPRO3D**.

> **Restrição inegociável:** **Nunca** projetar ou implementar análise automática de falhas em arquivos STL, detecção de overhangs/defeitos para prever falha ou monitoramento remoto de câmera com IA (itens explicitamente descartados pelo dono do projeto). Focar IA em **triagem de atendimento, leitura de fatiador por print, enriquecimento de catálogo e inteligência comercial/operacional**.

## 1. Arquitetura Limpa e Modularização (DDD Pragmático)

- **Camadas claras:**
  - `shared/` → contratos, precificação autoritativa (`commercePricing.ts`), máquinas de estado (`payments/`), política de CSP e catálogo de erros (`errors/catalog.ts`) compartilhados entre frontend, Express e Vercel.
  - `src/features/<modulo>/domain/` e `src/lib/` → funções puras e determinísticas de regra de negócio (100% testáveis com Vitest sem mocks pesados de Firebase).
  - `src/features/<modulo>/data/` e `src/services/` → adaptadores de I/O (Firestore, Storage, HTTP APIs).
  - `src/features/<modulo>/hooks/` e componentes → orquestração de estado React e UI apresentacional.
- **Quebra de God Components:**
  - Limite saudável: componentes de página/painel devem ser orquestradores coesos (`<= 300–400` linhas). Qualquer arquivo acima disso (`AdminDashboard.tsx`, `ProductDetail.tsx`, `Home.tsx`, `Knowledge.tsx`) deve ser decomposto em subcomponentes focados e hooks de caso de uso.
- **Dual-runtime sem divergência:**
  - Toda nova rota de backend deve reutilizar lógica pura em `server/` e ser registrada com paridade entre `server.ts` (Express) e `api/` (Vercel Serverless), sempre passando pelos guardas em `server/_middleware/`.

## 2. Integridade Comercial, Pagamentos e Funções Essenciais

- **Precificação autoritativa no servidor:** o cliente envia IDs, quantidades, material/variação e cupom; o servidor recalcula preço unitário, desconto e frete a partir do banco de dados (`server/_orderPricing.ts` + `shared/commercePricing.ts`).
- **Máquina de estados de pagamento (Mercado Pago / Pix):**
  - Webhooks e polling devem ser idempotentes e respeitar `shared/payments/paymentStateMachine.ts`.
  - Suportar **recebimentos parciais** (ex.: entrada de 50% + saldo na entrega) por meio de um ledger imutável de transações (`payments[]` ou subcoleção `receipts`), mantendo `totalAmount`, `paidAmount`, `balanceDue` e `paymentTerms`.
  - Fluxo de **recuperação de Pix expirado**: gerar nova tentativa (`paymentAttemptNumber`) sem perder o pedido ou duplicar reservas de estoque.
- **Fluxos essenciais de e-commerce de impressão 3D:**
  - **Página real de Orçamento Personalizado (`/orcamento`):** substituir redirecionamento morto de `/upload` por fluxo guiado onde o cliente descreve a ideia, envia foto de referência ou arquivo 3D opcional, escolhe uso/tamanho e cria solicitação rastreável no painel admin.
  - **Entrega local + Frete nacional:** regras claras para **Retirada / Entrega local em Santa Maria do Pará** (valor fixo ou a combinar) e integração/estimativa de frete nacional (ex.: Correios / Melhor Envio).
  - **Notificações multicanal por evento:** gatilhos consistentes em criação de pedido, aprovação de proposta, início de impressão, pronto para retirada, envio com código de rastreio e confirmação de pagamento (E-mail SendPulse, Push, Telegram admin e template pronto de WhatsApp 1-clique).
  - **Programa de Afiliados / Revendedores (`ROADMAP.md` #2):** cupons vinculados a parceiro, rastreio de conversão no pedido e cálculo automático de comissão (com aprovação manual/auditoria no admin).

## 3. Inteligência Artificial Aplicada (`@google/genai`)

Toda chamada ao Gemini deve rodar **exclusivamente no servidor** (nunca expor `GEMINI_API_KEY` no bundle Vite), com autenticação/rate-limit, timeout, schema JSON validado (Zod ou validação estrita manual) e **fallback manual imediato** se a IA falhar ou retornar confiança baixa.

### Casos de uso priorizados:

1. **Extração inteligente de prints do fatiador (`SlicerPasteBox` + `/api/calculator/extract-slicer`):**
   - Suportar três entradas: **arrastar e soltar (drag-and-drop)**, **colar da área de transferência (Ctrl+V)** e **seleção de arquivo no celular**.
   - Retornar prévia estruturada e **editável** com nível de confiança por campo (peso em gramas, tempo, filamentos, camadas/bandejas).
   - Tornar **explícita** a escolha entre **Substituir** os dados atuais e **Acrescentar** ao cálculo — jamais sobrescrever silenciosamente.
2. **Concierge IA de Orçamento Público (Triagem para Clientes Leigos):**
   - A partir de descrição simples + foto de referência opcional (ex.: _"quero um suporte para celular na mesa do escritório"_), sugerir material ideal (PLA vs PETG vs ABS vs TPU), faixa aproximada de resistência/acabamento e checklist de perguntas (dimensões, cor, quantidade) para gerar um briefing completo no admin. **Nunca prometer preço final definitivo ou aprovar fabricação sem revisão.**
3. **Copiloto de Catálogo & SEO (Admin):**
   - Ao importar metadados de links permitidos (MakerWorld/Bambu Lab), sugerir título limpo em pt-BR, descrição orientada a benefício para público leigo, dicas de conservação, categoria sugerida e meta description SEO.
4. **Inteligência Operacional e Financeira (Determinística + Resumo IA):**
   - Usar algoritmos determinísticos (`src/lib/inventoryForecast.ts`) para prever dias até ruptura de cada rolo de filamento, identificar pedidos atrasados/com margem comprimida e gerar alertas acionáveis no Overview.
   - Opcionalmente sumarizar o briefing diário da operação em linguagem natural (ex.: fila das impressoras, pedidos entregues com saldo aberto, filamentos críticos).

## 4. Checklist de Revisão Lógica e IA

- [ ] Regras de cálculo, estoque e estado vivem em funções puras cobertas por testes unitários Vitest.
- [ ] Nenhum preço, desconto de cupom ou status de pagamento é aceito cegamente do payload do cliente.
- [ ] Todas as chamadas Gemini estão no servidor com rate limit, validação de saída JSON, tratamento de erro e revisão humana antes de aplicar.
- [ ] Nenhuma feature de análise automática de falha em STL ou câmera IA foi introduzida.
- [ ] Operações críticas (aprovação de orçamento, webhook de pagamento, reserva de estoque) são idempotentes e auditadas.
