# Plano Mestre — Novo INOVAPRO3D (Auditoria 360° & Arquitetura 2026)

> **Data:** 24/12/2026  
> **Origem:** Força-tarefa multi-agentes equipada com 5 skills especializadas (`frontend-ui-ux-design-system`, `motion-3d-performance-effects`, `odoo-erp-admin-architecture`, `backend-logic-ai-architecture`, `security-quality-assurance`).  
> **Escopo desta entrega:** Diagnóstico completo (somente leitura) + arquitetura do **Novo Site Público**, do **Novo Painel ERP (inspirado no Odoo 19/20)**, da **Camada de Lógica & IA Gemini**, e **Cronograma de Execução em 6 Ondas**. Nenhum código de produção foi alterado ainda.

> [!IMPORTANT]
> **Restrições Inegociáveis Preservadas:**
>
> - **Sem análise automática de falhas em STL, previsão de probabilidade de falha ou monitoramento de câmera IA** (explicitamente descartados pelo proprietário). Simulação financeira do custo de uma reimpressão (`ScenarioSimulator`) continua permitida.
> - **Separação rigorosa Produção × Pagamento:** `"Faturado"` / `CONVERTED_TO_ORDER` e avanços de etapa **nunca** significam `"Pago"`. Os valores do enum `OrderStatus` acoplados a `src/lib/inventory.ts` permanecem intactos (mudam apenas rótulos e UI).
> - **Santa Maria do Pará sem dados inventados:** destaque real à cidade **Santa Maria do Pará — PA**; endereço completo, coordenadas e link do app de mapas ficam como `"Localização detalhada em breve"` até confirmação do proprietário.

---

## 1. Resumo Executivo & Baseline Técnico Real

A base do projeto já possui fundamentos excelentes (`React 19`, `Vite 6`, `TypeScript strict`, `server/_middleware/`, CSP em modo `enforce`, `calculatorProject.ts`, `calculatorSnapshot.ts`, máquina de estados Mercado Pago e `inventory.ts`). Porém, a auditoria revelou **regressões ativas em produção**, **bugs financeiros/de estoque críticos**, **limitações de UX/design Desktop e Mobile** e **gargalos de GPU/cache**.

### 1.1 Métricas do Baseline (`npm install` + `check`)

| Verificação            | Resultado                              | Observações                                                                                                                                                                                |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run typecheck`    | **OK** (`exit 0`)                      | `tsc --noEmit` limpo                                                                                                                                                                       |
| `npm run lint`         | **OK com dívida** (`exit 0`)           | **0 erros, 16 warnings** (15× `react-hooks/set-state-in-effect` + 1× `exhaustive-deps` em `useQuoteAdmin.ts:316`). CI trava em `--max-warnings 17`.                                        |
| `npm run format:check` | **OK** (`exit 0`)                      | 100% conforme Prettier                                                                                                                                                                     |
| `npm run test:run`     | **48/51 suítes verdes** (`393` testes) | 3 suítes falham no import por exigir `VITE_FIREBASE_API_KEY` (`src/services/firebase.ts:10`) sem `.env` local: `quotes.test.ts`, `useOrderPaymentStatus.test.ts`, `useAdminOrders.test.ts` |
| `npm run build`        | **OK** (`24.99s`)                      | CSP enforce validada (`3` scripts inline cobertos). `dist/server.cjs` `98.5 kB`.                                                                                                           |
| `npm audit`            | **Alerta**                             | `61` vulnerabilidades totais (`30` mod / `25` high / `6` crit); `--omit=dev`: **`40`** (`22` mod / `14` high / `4` crit, ex.: `vite`, `websocket-driver`, `ws`).                           |

### 1.2 Maiores Chunks do Build (`dist/assets`)

| Chunk                |     Tamanho |        Gzip | Situação                                                                               |
| -------------------- | ----------: | ----------: | -------------------------------------------------------------------------------------- |
| `vendor-3d`          | `978.34 kB` | `269.59 kB` | Isolado, **mas** disparado prematuramente em `ProductDetail.tsx:48` (`useState("3d")`) |
| `vendor-firebase`    | `691.78 kB` | `160.57 kB` | Alto — `Knowledge.tsx:5` importa `limit` estaticamente                                 |
| `vendor-charts`      | `369.70 kB` | `108.38 kB` | Alto — `AdminDashboard.tsx` importa os 28 painéis eagerly                              |
| `AdminDashboard`     | `351.45 kB` |  `86.54 kB` | God Component (`1.574` linhas) sem lazy-load por aba                                   |
| `vendor-react`       | `264.14 kB` |  `85.02 kB` | Normal                                                                                 |
| `index.css`          | `194.34 kB` |  `28.36 kB` | CSS preload assíncrono sem fallback `error`                                            |
| `index` (entry JS)   | `134.41 kB` |  `39.48 kB` | Carrega `framer-motion` no caminho crítico                                             |
| `vendor-motion`      | `128.70 kB` |  `42.29 kB` | Import estático em `App.tsx:10` e `Home.tsx:1`                                         |
| `FilamentCalculator` | `111.72 kB` |  `30.33 kB` | Razoável, mas `NumberField` adiciona `77.37 kB`                                        |
| `vendor-fb-storage`  |  `51.20 kB` |  `12.19 kB` | Puxado cedo no `/admin` por imports estáticos nos hooks                                |

---

## 2. Skills Criadas e Time de Agentes

Foram criadas em `.agents/skills/` e registradas via `save_skill`:

1. **`frontend-ui-ux-design-system`** — Paleta Light/Dark sóbria, tipografia fluida, WCAG AA, ergonomia mobile `44×44px`, zero sobreposição sticky e conversão local em Santa Maria do Pará.
2. **`motion-3d-performance-effects`** — Framer Motion leve, `STLViewer` com PBR dinâmico na cor do filamento, `frameloop="demand"`, `dispose()`, cache `Cache-Control` no Storage e Core Web Vitals.
3. **`odoo-erp-admin-architecture`** — Padrões **Odoo 19/20** (Sales, Project, MRP, Shop Floor, Inventory, CRM): separação Comercial × Produção × Financeiro, Portal `/proposta/:token`, Work Centers, BoM, Shop Floor 1-toque, Rentabilidade Real e Chatter.
4. **`backend-logic-ai-architecture`** — DDD pragmático, precificação autoritativa, máquina de estados Pix/parciais, e-commerce 3D completo e IA Gemini (`@google/genai`) exclusivamente server-side (sem análise de falha STL).
5. **`security-quality-assurance`** — Guardas dual-runtime (Express & Vercel), regras Firestore/Storage (`get` vs `list`), CSP enforce, SSRF/XSS, RBAC (`ADMIN`/`OPERATOR`) e cobertura de testes.

**Agentes executados em paralelo:** `Visual UX Inspector Desktop & Mobile` (navegação real em `https://www.inovapro3d.com.br/` + análise das capturas locais `home-desktop.png` e `final_step_52.png`), `Lead Frontend & UI/UX Designer`, `Odoo ERP & Admin Panel Architect`, `Domain Logic & Applied AI Architect` e `Security, Performance & Code Auditor`.

---

## 3. Achados Críticos Consolidados (Ação Imediata — Onda 0/1)

| #   | Severidade  | Achado Confirmado                                                                                                                                                                             | Evidência (`arquivo:linha`)                                                                                           | Impacto Real                                                                                                                                      |
| --- | :---------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Crítico** | **Pix Copia e Cola falso/hardcoded** na tela pós-aprovação de orçamento                                                                                                                       | `AdminQuoteApprovalSuccess.tsx:20-28,89-93`                                                                           | Se o operador enviar ao cliente, entrega payload inválido desligado do Mercado Pago; ainda busca logo externa da Wikimedia.                       |
| 2   | **Crítico** | **Regressão Onda 5 ao vivo na Home e `/conhecimento`**: queries de `products` sem `where("active","==",true)`                                                                                 | `Home.tsx:85-91`, `Knowledge.tsx:231-235`, `firestore.rules:214`                                                      | Confirmado em produção pelo browser: **todos os cards de categoria na Home mostram `0 MODELOS`**.                                                 |
| 3   | **Crítico** | **`productionMaterial` lido da coleção errada** no servidor                                                                                                                                   | `api/orders/create.ts:59-68`, `server.ts:230-239`                                                                     | Pós-Onda 5, todo pedido `SILK`/`PETG` cai silenciosamente para `"PLA"`.                                                                           |
| 4   | **Crítico** | **Webhook atrasado de Pix v1 pode expirar/sobrescrever tentativa v2**                                                                                                                         | `server/mercadopago/_webhookService.ts:61-64`, `_webhookDecision.ts:71-85`                                            | Busca `attemptRef` por `order.paymentAttemptId` (vigente) em vez do `paymentId` do evento.                                                        |
| 5   | **Crítico** | **`paymentStatus` nunca é lido no Admin nem em `MyOrders.tsx`**                                                                                                                               | `AdminOverviewPanel.tsx:81-84`, `AdminOrdersPanel.tsx:130`, `AdminOrderDetailModal.tsx:60-73`, `MyOrders.tsx:254-268` | Pedido produzido antes do pagamento e pago depois aparece como "não pago"; `"Receita acumulada"` soma pedidos `PENDING_PAYMENT`.                  |
| 6   | **Crítico** | **Bugs em `handleApproveQuote`** (sem idempotência, sem `writeBatch`, stale state cross-quote, `price = total` do lote, `userId` do admin gravado no pedido, perda de `phone`/`paymentTerms`) | `useQuoteAdmin.ts:195-297,380-414`, `src/lib/quotes.ts:123-124`, `AdminManualSaleModal.tsx:105`                       | Duplica pedido, infla preço `quantity×` ao editar item em `useOrderEditing.ts:21-24` e impede o cliente de ver/pagar o pedido em `/meus-pedidos`. |
| 7   | **Crítico** | **Dupla reserva/consumo de estoque e ausência de `transaction.get(orderRef)`**                                                                                                                | `src/lib/inventory.ts:5-10`, `src/services/inventory.ts:72-175`                                                       | `QUEUE → PENDING_PAYMENT → QUEUE` ou `PRINTING → QUEUE → PRINTING` reserva/consome em dobro; não checa `fulfillmentHold`.                         |
| 8   |  **Alto**   | **`storage.rules` bloqueia `deleteObject` e permite `image/svg+xml`**                                                                                                                         | `storage.rules:13-15,32,38,44,62,69,77`                                                                               | `allow write` avalia `request.resource.contentType` mesmo quando `delete` envia `null`; SVG abre risco de XSS.                                    |
| 9   |  **Alto**   | **`api/proxy-image.ts` ausente na Vercel + SSRF por redirect**                                                                                                                                | `src/lib/adminHelpers.tsx:122`, `server.ts:584`, `server/_modelMetadata.ts:284`                                       | `/api/proxy-image` retorna `index.html` em produção; `redirect: "follow"` não revalida destino contra allowlist/IPs privados.                     |
| 10  |  **Alto**   | **Race condition pós-`createPayment` + sem `currencyId` / alerta de pagamento duplicado**                                                                                                     | `server/mercadopago/_service.ts:244-260`, `_webhookDecision.ts:65-80`                                                 | `batch.update` pode reverter `APPROVED` para `PENDING`; não valida `"BRL"` nem alerta segundo pagamento em `paymentId` distinto.                  |
| 11  |  **Alto**   | **Exclusão em lote quebrada + exclusão de pedido pago permitida + badge `"Pendente"` fixo**                                                                                                   | `AdminOrdersPanel.tsx:315-326`, `useAdminActions.ts:38`, `AdminOverviewSummary.tsx:174-176`                           | Só o último pedido é confirmado; pedido pago pode ir para lixeira; todos os 5 orçamentos do resumo exibem `"Pendente"`.                           |
| 12  |  **Alto**   | **Etapas `SLICING` e `READY` invisíveis** no Admin + **Zero `Cache-Control`** nos 6 uploads Storage                                                                                           | `adminConfig.ts:101-109`, `AdminOrdersPanel.tsx:30-43`, `adminHelpers.tsx:154`, `useCategoryAdmin.ts:203`             | Pedidos somem dos Kanbans; imagens de até 8 MB sem WebP nem cache imutável são rebaixadas frequentemente.                                         |

---

## 4. Arquitetura Visual do "Site Novo" (Desktop & Mobile)

### 4.1 Diagnóstico ao Vivo Confirmado (`inovapro3d.com.br` + `home-desktop.png` + `final_step_52.png`)

- **Bloqueio de entrada:** `WelcomeModal` cobre 100% da primeira dobra exigindo login antes de mostrar produtos.
- **Hero vazio à direita + `<h1>` rotativo:** ~45–50% da viewport direita vazia no Desktop; título alterna entre 4 frases (quando cai em `"DO PARÁ PRO BRASIL INTEIRO."`, esconde que o serviço é impressão 3D); contradição entre `"48h"` (`Home.tsx:57`) e `"3 a 7 dias úteis"` (`Knowledge.tsx:46`).
- **Fontes nunca carregadas & Light mode quebrado:** `index.html:79-80` não carrega `Outfit`/`Plus Jakarta Sans`/`JetBrains Mono`; não existe `ThemeToggle`; classes dark hardcoded e divergência Tailwind v4 (`--color-text-secondary` vs `text-secondary`).
- **Bugs visuais e de catálogo ao vivo:** `MÃOS` cortado na galeria vazia; `"19 MODELOS · 15 CATEGORIAS"` vs `"5 RESULTADOS"`; chip `GAMES` repetido **3 vezes**; `Senhora Justiça` com imagem quebrada colidindo com tag `ÚLTIMA UNIDADE`; `ADD` em inglês; placeholder `"adicione uma foto real aqui no admin"` visível em `/conhecimento`; `Case Hollyland` sem preço na PDP dizendo `"ESGOTADO · ENCOMENDA SOB DEMANDA"`; links mortos `#privacidade`/`#termos`.
- **Mobile `390×844` (`final_step_52.png`):** logo quebra em 2 linhas (`INOVA / PRO 3D`), busca cortada em `"Buscar model"`, botões/badges `8px–10px`, `FloatingSupport` sobrepõe cards e rodapé, `text-shimmer` sobre botão azul com baixo contraste.
- **Gargalos severos de GPU:** `.noise` SVG `feTurbulence` fixo (`z-9999`), `ShapeGrid` em canvas 2D contínuo a 60fps com hover morto (`pointer-events: none`) e `GradualBlur` criando **10 divs `backdrop-filter`** em `z-[-1]`.
- **`STLViewer`:** cor fixa `#2563EB` (sem seletor de material/cor), `metalness: 0.8` (visual cromado em vez de plástico), `autoRotate` ligado por padrão, sem `dispose()`, sem `webglcontextlost`, `<Environment preset="city" />` remoto, e carregado prematuramente em `ProductDetail.tsx:48`.

### 4.2 Direção Visual Proposta — "Precisão de Estúdio"

- **Paleta:** Superfícies neutras limpas e opacas — **Light mode** padrão comercial (`#f6f7f8` / `#ffffff` / texto `#111820` / cobalto industrial `#1d4ed8` AA+ / compra `#047857` AA+) + **Dark mode** refinado (`#0e1116` / `#161b22` / `#eef2f6`), com **`ThemeToggle` (`44×44px`)** visível na `Navbar` e menu mobile. Zero roxo sobre escuro, zero neon exagerado, zero pill com ponto pulsante, zero `text-shimmer` em preços/botões.
- **Tipografia:** Hospedar WOFF2 locais (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono` com `tabular-nums`), sentence case legível, **inputs `16px` no mobile** (sem auto-zoom iOS), piso mínimo **`12px`** (zero `8px`/`9px`/`10px`).
- **Nova Home:**
  - **Esquerda (desktop) / topo (mobile):** botão discreto **`Santa Maria do Pará · Ver localização`** (modal acessível exibindo `"Localização detalhada em breve"` até confirmação de endereço/mapa) + **`<h1>` fixo** (_"Impressão 3D em Santa Maria do Pará"_) + subtítulo simples + **3 CTAs claros**: `Ver catálogo e comprar` (primário), `Solicitar orçamento` (`/orcamento`), `Mandar mensagem` (WhatsApp).
  - **Direita (desktop) / abaixo (mobile):** mídia real em `aspect-[4/3]` com troca manual, capa e botão Play/Pause para vídeos (sem som automático; legendas quando houver fala).
  - Remove `WelcomeModal` automático na 1ª visita, remove `CategoryExplorer` duplicado com "Clique 2x", exibe categorias reais do Firestore e galeria com Lightbox acessível (`Escape`, setas, `object-contain`).
- **Novo `ProductDetail` + 3D PBR Dinâmico (`ROADMAP.md` #1):**
  - Abre sempre na foto real `0` (`fetchPriority="high"`). Aba `"Ver em 3D"` lazy-load somente sob demanda.
  - **`MaterialColorSelector`** público (swatches `44×44px` com texto obrigatório, sem expor custo/fornecedor) conectado ao `STLViewer` PBR (`PLA Matte` roughness `0.72`, `PLA Silk` `0.24/0.35`, `PETG` `0.28`, `TPU` `0.80`) com fundo adaptativo à luminância da cor, `Environment` procedural local (`<Lightformer>`), auto-enquadramento `Box3`, `frameloop="demand"`, `dispose()` e fallback `webglcontextlost`.
- **Motion Budget:** Remover `.noise`, `ShapeGrid` contínuo e `GradualBlur`; envolver `App.tsx` em `<MotionConfig reducedMotion="user">`; animar apenas `transform`/`opacity` fora da dobra; sticky bars mobile **100% opacas** com `safe-area-inset-bottom` e `padding-bottom` reservado.

---

## 5. Blueprint do Novo Painel ERP (Inspirado no Odoo 19/20)

```mermaid
flowchart LR
  subgraph Sales["Odoo Sales — Orçamentos"]
    Q1["Guardados"] --> Q2["Aguardando resposta"]
    Q2 -->|"Aprovar e criar pedido<br/>ou /proposta/:token"| Q3["Convertidos em pedido"]
    Q2 --> Q4["Encerrados"]
  end

  subgraph Order["Pedido — 2 Eixos Independentes"]
    direction TB
    P["Produção (OrderStatus preservado)<br/>Aguard. liberação → Na fila → Fatiamento → Em produção → Acabamento → Pronto → Enviado → Entregue"]
    F["Financeiro (derivePaymentSummary)<br/>A receber | Parcialmente recebido | Pago | Em revisão (Hold)"]
  end

  subgraph MRP["Odoo MRP & Project"]
    W["Work Centers (Impressoras)<br/>Horímetro, carga, manutenção"]
    SF["Shop Floor Mobile<br/>Avanço 1-toque + BoM"]
    PR["Rentabilidade Real & Chatter<br/>Orçado vs. Real + Timeline"]
  end

  Q3 -->|"Liberar agora (QUEUE)<br/>sem marcar pago"| P
  Q3 -->|"Aguardar pagamento"| P
  Q3 -->|"Copia paymentTerms"| F
  P --- W
  P --- SF
  F --- PR
```

### 5.1 Separação Produção × Financeiro (`src/lib/paymentState.ts`)

- Função pura `derivePaymentSummary(order)` como **única fonte de verdade** para Overview, Gráficos, Sidebar, Pedidos (Tabela/Kanban/Shop Floor/Modal), CRM e `MyOrders.tsx`.
- Eixo Financeiro: **`Pago`** (`paymentStatus === "APPROVED"`, `paidAt`, `status === "PAID"` legado, ou soma de recibos `>= total`), **`Parcialmente recebido`** (soma de `receipts` ativa `> 0` e `< total`), **`A receber`** (padrão seguro; legado `CONVERTED_TO_ORDER` nunca vira `Pago`) e **`Em revisão`** (`fulfillmentHold === true`).
- Rótulos claros sobre o `OrderStatus` preservado (sem quebrar `inventory.ts`): `PENDING_PAYMENT` → `"Aguardando liberação"`, `QUEUE` → `"Na fila"`, `SLICING` → `"Fatiamento"` (restaurado!), `PRINTING` → `"Em produção"`, `FINISHING` → `"Acabamento"`, `READY` → `"Pronto"` (restaurado!), `SHIPPED` → `"Enviado"`, `COMPLETED` → `"Entregue"`.
- **KPIs separados:** _Caixa Recebido_ ≠ _A Receber de Pedidos_ ≠ _Em Propostas Abertas_.
- **Pix/Cartão alinhados:** remover Pix fake de `AdminQuoteApprovalSuccess.tsx` (trocar por cobrança real Mercado Pago ou baixa manual); corrigir `"Parcelas s/ juros"` em `AdminSettingsPanel.tsx:117` conforme decisão de juros pagos pelo comprador.

### 5.2 Odoo Sales, MRP, Shop Floor, Project e Calculadora

- **Sales:** renomear `"Faturado"` → **`"Convertido em pedido"`** / **`"Aprovar e criar pedido"`**; 4 abas (`Guardados`, `Aguardando resposta`, `Convertidos em pedido` com smart button `"Ver pedido"`, `Encerrados`); modal idempotente com decisão explícita **`Liberar para fila agora` vs `Aguardar pagamento`**; **Portal Externo `/proposta/:token`** (projeção pública sem custos/margens).
- **MRP & Work Centers:** evoluir `printers` com `workCenterStatus` (`Disponível`, `Imprimindo`, `Pausada`, `Manutenção`), `hourMeterTotal`, `dailyCapacityHours`, carga da fila e alertas de manutenção preventiva (troca de bico, lubrificação, limpeza). **BoM simplificada** distinguindo produto final × componentes/bandejas, com checagem de estoque em **3 estados** (`Suficiente`, `Falta`, `Não verificado`).
- **Pedidos & Shop Floor Mobile:** unificar cartão (`OrderItemThumb` com placeholder `"Sem imagem"` + `+N itens`, **nome do produto em destaque**, badges duplos Produção + Pagamento, prazo/atraso, protocolo secundário com botão `Copiar` via `stopPropagation`), linha inteira clicável, botão **`"Alterar etapa"`** acessível em todas as visões e aba **`Shop Floor`** otimizada para tablet/celular (alvos `>= 44×44px`). Remover duplicatas `ProductionKanban.tsx` e `AdminOverviewCharts.tsx`.
- **Project (Rentabilidade Real & Chatter):** copiar `calcSnapshot` + `costTotalPlanned` para o pedido; permitir lançar `extraCosts` (reimpressão ocorrida, filamento extra, insumos, taxas reais MP) mostrando **Margem Orçada × Margem Real (%)**; **Chatter / Timeline** unificada (`events`) com transições, estoque, pagamentos, notas internas e envios.
- **Preservação total dos módulos complexos e PDFs sob medida:** Catálogo (com importador e `productsInternal`), Estoque (`materials` + livro-razão `inventoryMovements`), Orçamentos, **PDF Comercial do Orçamento (`QuoteDocument.tsx`)** + **Ordem de Fabricação Interna (`ProductionSheet.tsx`)** vindos direto da calculadora, Modelos Salvos (`calculatorTemplates`), Impressoras, CRM, Venda Manual, Cupons, Vitrine, Suporte, Avaliações, Ajustes, Auditoria e Lixeira serão **100% preservados** e evoluídos.
- **2 Versões Reais da Calculadora (sem perder fórmulas nem PDF):**
  1. **Versão 1 — Calculadora Simples / Expressa (`Orçamento Rápido`):** fluxo enxuto para precificar em segundos: `Filamento (g × R$/kg) + Desgaste & Energia da Máquina (tempo × R$/h da impressora) = Custo Base × Lucro/Margem Desejada = Preço Final & Lucro Líquido`. Permite salvar orçamento, gerar o **PDF comercial (`QuoteDocument.tsx`)**, enviar WhatsApp e clicar em _"Abrir na Calculadora Completa"_ sem perder dados.
  2. **Versão 2 — Calculadora Completa / Anti-Prejuízo (`Engenharia Comercial`):** projetada para **evitar perda de tempo e pouco lucro** — importação de print/texto do fatiador (`SlicerPasteBox` com drag-and-drop, Ctrl+V, revisão estruturada e escolha explícita _Substituir_ vs _Acrescentar_), modelos salvos, múltiplas bandejas e filamentos (produto final vs componentes), checagem de estoque em 3 estados (`Suficiente` / `Falta` / `Não verificado`), energia pico+regime, depreciação detalhada de peças, acabamento/mão de obra/insumos/embalagem (com opção `"Sem acabamento"`), provisão de falha + impacto financeiro de 1 reimpressão (sem análise automática de falha em STL), piso mínimo sustentável, meta de lucro/hora-máquina, `ScenarioSimulator` e geração tanto do **PDF do Cliente (`QuoteDocument.tsx`)** quanto da **Ficha de Produção (`ProductionSheet.tsx`)**. Corrigir os 3 bugs de `discardCalculatorDraft`/`hasCalculatorData` em `useCalculatorState.ts:1272-1326` e remover `xl:sticky` da coluna inteira quando exceder a viewport.
- **Sidebar em 5 Domínios Odoo:** **Operação** (Painel, Pedidos, Orçamentos, **Calculadora**) · **Comercial & Loja** (Catálogo, Categorias, Vitrine, Cupons, Avaliações) · **Chão de Fábrica** (Materiais & Estoque, Impressoras/Work Centers, Modelos da Calculadora/BoM) · **Relacionamento** (Clientes CRM, Suporte, FAQs) · **Sistema** (Ajustes & Empresa, Auditoria & Erros, Lixeira) + atalho `Ctrl/Cmd+K`.

---

## 6. Funções Essenciais Faltantes & Camada de IA (Gemini)

### 6.1 Funções Essenciais (P0 → P2)

- **P0 — Página pública real `/orcamento`** (substituindo o redirect de `/upload` em `src/App.tsx:308` e trocando `/calculadora` por `/orcamento` em `server/_sitemap.ts:9`).
- **P0 — Ledger de recebimentos parciais** (`orders/{id}/receipts`, `paidAmount`, `balanceDue`, `paymentTerms`, suporte a 50%/50% prometido em `company.ts:25` com `expectedAmountCents`).
- **P0 — Retomada / Recuperação de Pix expirado** (`/pagar/:orderId`, reconciliação ativa com MP, criação de `v(n+1)` sem duplicar pedido/estoque; corrigir `Checkout.tsx:458` para não duplicar pedido ao voltar etapa e `VITE_MERCADOPAGO_PUBLIC_KEY`).
- **P1 — Entrega local Santa Maria do Pará + Frete nacional** (`PICKUP_LOCAL`, `LOCAL_DELIVERY`, `NATIONAL_SHIPPING` via Correios/Melhor Envio calculado server-side).
- **P1 — Portal do Cliente `/proposta/:token`** (visualização limpa + aprovação/recusa + link de pagamento da entrada).
- **P1 — Notificações transacionais automáticas por etapa** (SendPulse + Telegram admin + alerta de chargeback/estorno + `notificationSentAt` idempotente + rótulos `"pix"` + WhatsApp com DDI `55` corrigido e templates `SLICING`/`READY`).
- **P1 — Timeline & Rastreio real** em `MyOrders.tsx` (remover `"Cluster GR-01"`, `"PRONTO EM 24H"`, botões mortos `"LAUDO TÉCNICO"`/`"LOGS"` e bug `width: -17.6%` em cancelados).
- **P2 — Cupons autoritativos server-side + Programa de Afiliados/Revendedores (`ROADMAP.md` #2)** (comissão gerada somente em `financialStatus === "PAID"`, estornada em chargeback).

### 6.2 IA Aplicada Server-Side (`server/ai/` com `@google/genai`)

Base única: `server/ai/_client.ts` (corrigir `DEFAULT_MODELS` que hoje começa em `gemini-3.6-flash`, timeout `AbortController`), `_validation.ts` (schema runtime estrito), `_budget.ts` (cota diária + cache SHA-256) e paridade Express ↔ Vercel.

1. **`SlicerPasteBox` / `/api/calculator/extract-slicer` (P0):** drag-and-drop + `Ctrl+V` + upload mobile (WebP `1800px / 0.85`), prévia estruturada editável com selo de confiança por campo, alerta para `ABS`/`TPU`/`UNKNOWN` (corrigindo fallback silencioso para `PLA`), botões explícitos `Substituir` vs `Acrescentar` (sem sobrescrever nem duplicar).
2. **Concierge IA de Orçamento `/api/ai/quote-concierge` (P1):** ajuda clientes leigos em `/orcamento` com sugestão de material, perguntas de medida/fixação e briefing estruturado para o admin (proibido prometer preço final ou aprovar produção).
3. **Copiloto IA de Catálogo & SEO `/api/ai/catalog-copy` (P1):** transforma importações MakerWorld/Bambu Lab em título pt-BR, descrição clara, cuidados e meta description SEO com diff antes de aplicar (sem vazar `sourceHost`/`author`/`license` em tags públicas).
4. **Inteligência Operacional & Financeira (P2):** Camada 1 determinística (`operationsIntelligence.ts` + `inventoryForecast.ts` estendido para `daysToStockout`, margem líquida e alertas de fila/estorno) + Camada 2 opcional `/api/ai/ops-briefing` (enviando **apenas agregados numéricos, zero PII**).

---

## 7. Segurança, Performance & Plano de Refatoração

### 7.1 Segurança & Paridade Dual-Runtime

- Corrigir `storage.rules` (`create, update` vs `delete` + allowlist raster sem SVG) e remover UID do admin do path `products/manual/...`.
- Criar `api/proxy-image.ts` + helper `server/_safeFetch.ts` (`redirect: "manual"`, revalidação de host/DNS privado em até 3 hops, timeout, teto de bytes em stream, sem `CORS *`).
- Unificar envelopes de erro em `shared/errors/catalog.ts` (removendo `applyLegacyGuards` e `error.message` cru em `server.ts`); montar headers de segurança **antes** das rotas `/api/*` + `app.disable("x-powered-by")`.
- Corrigir `X-Forwarded-For` spoofável (`trust proxy` + `req.ip` no Express), pular `tx.set` em `!decision.allowed`, mover `requireIdentity` antes de `express.json({ limit: "5mb" })` e adicionar rate limit no webhook MP.
- Definir matriz real de RBAC para **`OPERATOR`** (Shop Floor/Produção/Pedidos vs `ADMIN` exclusivo para preços/configs/exclusão definitiva).
- Endurecer `firestore.rules` (`tickets.userId == request.auth.uid`, `reviews` imutáveis/`rating is int`, `quotes.estimatedPrice >= 0`, `savedCalculations` e `addresses`); limpar CSP (`fonts.*`/pixels vazios), substituir `<Environment preset="city">` por `<Lightformer>` local, mover `translateToBR` para o servidor.
- **Ações operacionais do proprietário:** desligar Web Analytics no painel do Cloudflare e revogar `STRIPE_SECRET_KEY` / remover `STRIPE_*` na Vercel; revisar `npm audit fix` (40 vulns prod).

### 7.2 Performance, Cache & Qualidade de Código

- Adicionar `Cache-Control: public, max-age=31536000, immutable` nos 5 uploads públicos (`private` em `quotes/`), comprimir capas de categoria em WebP, gerar miniaturas `400px` em `imageCompression.ts` e revogar Object URLs em `modelCache.ts`/`STLViewer.tsx`.
- Corrigir `PageSEO.tsx:4` canonical para `https://www.inovapro3d.com.br`; corrigir `sortBy === "newest"` no-op em `Catalog.tsx:146`; lazy-load por aba no `AdminDashboard.tsx` (tirando `recharts` e `firebase/storage` do boot inicial do admin); remover `framer-motion` do caminho crítico onde dispensável; corrigir CSS preload handler de erro.
- **Decomposição de God Components:** `AdminDashboard.tsx` (`1.574L`), `ProductDetail.tsx` (`1.056L`), `Home.tsx` (`806L`), `Knowledge.tsx` (`722L`), `server.ts` (`700L`), `AdminOrdersPanel.tsx` (`665L`), `Checkout.tsx` (`609L`), `Catalog.tsx` (`551L`).
- **Higiene e CI:** mover pacotes de build/tipos para `devDependencies`, zerar os 16 warnings ESLint (`--max-warnings 0`), desacoplar testes que quebram sem `VITE_FIREBASE_API_KEY`, adicionar `npm run test:rules` e testes de paridade Express↔Vercel ao CI (`.github/workflows/ci.yml`).

---

## 8. Cronograma de Execução em 6 Ondas

|          Onda          | Foco Principal                                          | Entregas Principais                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Critério de Pronto                                                                                                                   |
| :--------------------: | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Onda 0** _(Urgente)_ | Hotfixes de Produção, Dinheiro e Estoque                | `where("active","==",true)` em `Home`/`Knowledge`; `productsInternal` em `orders/create`; remover Pix fake de `AdminQuoteApprovalSuccess`; corrigir `storage.rules` (`delete` + sem SVG); canonical `www`; webhook lookup por `paymentId`; transação pós-`createPayment`; `currencyId`/duplo pagamento; `inventory.ts` (`transaction.get` + sem dupla reserva + `fulfillmentHold`); `useQuoteAdmin` (idempotência, `writeBatch`, `price = unitPrice`, `userId`); `AdminOverviewSummary` badge `"Pendente"` e exclusão em lote.                                                                           | Testes unitários + `test:rules` verdes; Home exibindo contagens reais; zero Pix falso.                                               |
|       **Onda 1**       | Hardening Dual-Runtime, Cache e Segurança               | `api/proxy-image.ts` + `_safeFetch.ts`; unificação de envelopes de erro + headers no topo do Express; rate limit seguro + `notificationSentAt`; `Cache-Control` nos 6 uploads + WebP em categorias + miniaturas `400px`; remover UID do admin do path; `OPERATOR` RBAC; `npm audit` fix seguro.                                                                                                                                                                                                                                                                                                          | Zero divergência Express↔Vercel; 2º acesso a imagens servido do cache HTTP.                                                          |
|       **Onda 2**       | Novo Painel ERP (Estilo Odoo 19/20)                     | `derivePaymentSummary` + badges duplos (Produção × Pagamento) em Admin e `MyOrders.tsx`; KPIs separados; `SLICING`/`READY` nos Kanbans; 4 Abas de Orçamentos + modal `"Aprovar e criar pedido"`; Sidebar em 5 domínios + lazy-load por aba; cartão unificado com `OrderItemThumb`, `Copiar` protocolo, `"Alterar etapa"` acessível e **Modo Shop Floor mobile**; limpar/reorganizar Calculadora + `SlicerPasteBox` drag-and-drop/revisão + `ScenarioSimulator` no `QUICK`.                                                                                                                               | Mesmo registro em Tabela/Kanban/Shop Floor; produção antes do pagamento sem virar `"Pago"`; zero sobreposição em scroll/zoom/mobile. |
|       **Onda 3**       | Novo Site Público (Desktop & Mobile)                    | Tokens Light/Dark + `ThemeToggle` + fontes locais WOFF2 + fim de `readability.css`/shimmer/`8px–10px`; remoção de `.noise`, `ShapeGrid` contínuo e `GradualBlur`; nova Home fixa (Santa Maria do Pará + 3 CTAs + `LocationModal` seguro + mídia real); remoção de `WelcomeModal` bloqueador e `CategoryExplorer` duplicado; novo Catálogo (sem chips duplicados, `Adicionar`, fotos corrigidas); novo `ProductDetail` com **`MaterialColorSelector` + `STLViewer` PBR dinâmico**; `/conhecimento` (`#privacidade`/`#termos`, sem placeholder de admin); limpeza `MyOrders`/`Checkout`/`Navbar`/`Footer`. | Lighthouse Mobile >= 90, LCP `<= 2.5s`, CLS `<= 0.1`, zero overflow `360–1440px`, WCAG AA Light & Dark.                              |
|       **Onda 4**       | E-commerce 3D Completo & Fluxos Odoo Avançados          | Página pública `/orcamento` (+ sitemap); **Portal `/proposta/:token`**; ledger de **recebimentos parciais** (50%/50%); recuperação de Pix expirado (`/pagar/:orderId`); entrega local Santa Maria do Pará + frete nacional; notificações automáticas por etapa; **Work Centers** (horímetro, carga, manutenção preventiva), **Rentabilidade Real** (`extraCosts` vs snapshot) e **Chatter/Timeline**.                                                                                                                                                                                                    | Fluxo ponta a ponta testado: orçamento público → proposta → aprovação → entrada 50% → produção → entrega → saldo 50%.                |
|       **Onda 5**       | IA Aplicada (`server/ai/`), Afiliados & Qualidade Final | Base `server/ai/` (cota diária, cache, timeout, modelos válidos); **Concierge IA** de `/orcamento`, **Copiloto IA** de Catálogo/SEO e **Inteligência Operacional + Briefing IA** (zero PII); cupons server-side + **Afiliados/Revendedores (`ROADMAP.md` #2)**; zerar 16 warnings ESLint, quebrar últimos God Components e CI com `test:rules`.                                                                                                                                                                                                                                                          | `npm run check && npm run test:rules` 100% verdes com 0 warnings.                                                                    |

---

## 9. Decisões Confirmadas pelo Proprietário

1. **Escopo imediato (`A1`):** **Aprovado iniciar agora as Ondas 0 e 1** (correções críticas de produção, pagamentos, estoque, segurança, dual-runtime e cache), preservando **todos** os módulos complexos existentes e PDFs (`QuoteDocument.tsx` + `ProductionSheet.tsx`).
2. **Direção visual do Novo Site (`A2`, Onda 3):** **Light Mode `"Precisão de Estúdio"` como padrão comercial** + **Dark Mode `"Ardósia Carbono"`** com botão `ThemeToggle`.
3. **Pagamentos parciais & `/proposta/:token` (`A3`, Ondas 2 e 4):** **Suportar recebimento parcial** (ex.: 50% entrada / 50% entrega) e aprovação pelo link `/proposta/:token` criando automaticamente o pedido em **"Aguardando liberação"** (`PENDING_PAYMENT`) e avisando o admin.
4. **Pagamentos e prazos oficiais (`A4`, Ondas 2–4):** **Pix com desconto + Cartão parcelado** (juros pagos pelo comprador via Mercado Pago) · **Prazo padrão sob encomenda: 2 a 5 dias úteis**.
5. **2 Versões da Calculadora (Onda 2):** **Simples / Expressa** (filamento + desgaste/energia máquina × lucro desejado + PDF) e **Completa / Anti-Prejuízo** (SlicerPasteBox, templates, múltiplas bandejas, estoque, mão de obra, piso sustentável, ScenarioSimulator + PDF comercial + Ficha de Produção).
6. **Pendências operacionais / manuais restantes:** endereço completo + coordenadas/pin de Santa Maria do Pará (enquanto pendente, manter `"Localização detalhada em breve"`), desligar Web Analytics no painel do Cloudflare e revogar `STRIPE_SECRET_KEY` na Vercel.
