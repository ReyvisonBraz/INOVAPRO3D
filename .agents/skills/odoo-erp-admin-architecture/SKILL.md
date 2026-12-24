---
name: odoo-erp-admin-architecture
description: Operational ERP and admin panel architecture inspired by Odoo 19/20 (Sales, Project, Manufacturing/MRP, Shop Floor, Inventory, CRM) adapted for INOVAPRO3D 3D printing production, decoupled payment tracking, work centers, and profitability.
---

# Odoo ERP & Admin Panel Architecture — INOVAPRO3D

Skill de referência para o redesenho estrutural e operacional do painel administrativo do **INOVAPRO3D**, aplicando padrões comprovados do **Odoo 19/20 (Sales, Project, MRP, Shop Floor, Inventory & CRM)** à realidade de uma operação de impressão 3D sob encomenda e catálogo.

> **Restrições inegociáveis do projeto:**
>
> 1. **Nunca** tratar `"Faturado"` / `CONVERTED_TO_ORDER` ou mudança de etapa de produção como `"Pago"`.
> 2. **Manter** os identificadores atuais do enum `OrderStatus` (`PENDING_PAYMENT`, `PAID`, `QUEUE`, `PRINTING`, `FINISHING`, `SHIPPED`, `COMPLETED`, `CANCELED`) enquanto `src/lib/inventory.ts` depender deles para reserva/consumo/estorno de filamento — alterar **rótulos de exibição e estrutura visual**, sem quebrar regras de estoque.
> 3. **Não** incluir previsão automática de falha de impressão/STL ou monitoramento de câmera por IA. Simulação financeira do impacto de uma reimpressão é permitida.

## 1. Separação Estrita: Comercial × Produção × Financeiro

Inspirado na separação `sales_state` / `delivery_status` / `invoice_status` do Odoo e no diagnóstico em `planejamento/12-producao-pagamento.md`:

- **Regra de ouro:** O backend já grava `paymentStatus`, `paidAt`, `paymentProviderStatus` e `fulfillmentHold` separadamente de `order.status`. A interface admin **nunca** deve derivar pagamento apenas de `order.status === "PAID"`.
- **Função pura de derivação financeira:**
  - `Pago` → `paymentStatus === "APPROVED"` ou `paidAt` preenchido ou `status === "PAID"` (compatibilidade histórica sem reescrever legado).
  - `Parcialmente recebido` → soma de recebimentos registrados `> 0` e `< total`.
  - `A receber` → nenhum recebimento confirmado (padrão seguro; `CONVERTED_TO_ORDER` legado jamais vira `Pago` automaticamente).
  - `Em revisão (Hold)` → `fulfillmentHold === true` (estorno/chargeback).
- **Exibição obrigatória em todas as visões (Kanban, Tabela, Modal de Detalhes, Overview):** dois badges textuais distintos — um de **Produção** e outro de **Pagamento** (com condição de pagamento: `Antecipado`, `Na entrega`, `Data combinada`, além de Total / Recebido / Saldo).
- **Produção antes do pagamento:** permitir explicitamente aprovar um orçamento e liberar a produção (entrando em `QUEUE`) mantendo o pagamento como `A receber`. Entregar o pedido **não** marca como pago; registrar pagamento **não** retrocede a etapa de produção.

## 2. Odoo Sales: Pipeline de Orçamentos & Portal Externo

- Substituir termos ambíguos `"Faturado"` / `"Aprovar e faturar"` por **"Aprovar e criar pedido"**.
- **Abas claras priorizando trabalho aberto:**
  1. `Guardados` (rascunho, ainda não enviados);
  2. `Aguardando resposta` (enviados ao cliente, com alerta de validade/follow-up);
  3. `Convertidos em pedido` (preservados com smart button **"Ver pedido"**);
  4. `Encerrados` (recusados, cancelados ou arquivados, mantendo distinção real no registro).
- **Modal de Aprovação e Conversão:** revisar cliente, produto/itens, quantidade, valor, prazo, **condição de pagamento** (`paymentTerms` copiado do orçamento para o pedido) e decisão explícita de **liberação de produção** (`Liberar para fila agora` vs. `Aguardar pagamento`). Garantir idempotência para impedir conversão duplicada.
- **Portal Externo da Proposta (padrão Odoo Online Quotation):** link compartilhável seguro (`/proposta/:token`) com detalhes da peça, imagem, material, prazo, validade e botão de aprovação online (ou recusa com motivo) que registra assinatura/timestamp sem exigir conta complexa.
- **Indicadores separados:** KPI de _Valor em Propostas Abertas_ **nunca** deve ser somado ou misturado com _Contas a Receber de Pedidos_.

## 3. Odoo MRP: Work Centers (Impressoras), BoM e Shop Floor

- **Work Centers (Impressoras como Centros de Trabalho):**
  - Evoluir `printers` para exibir: status em tempo real (`Disponível`, `Imprimindo`, `Manutenção`, `Pausada`), fila de horas alocadas, capacidade estimada em dias, custo-hora, horímetro acumulado e **alertas de manutenção preventiva** (troca de bico, lubrificação, limpeza de mesa/extruder).
- **BoM Simplificada (Bill of Materials):**
  - Distinguir claramente **produtos finais** de **componentes/bandejas** (ex.: 1 base + 1 tampa = 1 produto final).
  - Suportar múltiplos filamentos por item e reserva/consumo consistente via `inventory.ts`.
  - Checagem visual de estoque com três estados explícitos: **Suficiente**, **Falta** ou **Não verificado**.
- **Chão de Fábrica (Shop Floor) & Movimentação Acessível:**
  - Kanban, Tabela e Detalhes devem ler e atualizar **exatamente os mesmos registros**.
  - Além de drag-and-drop no desktop, oferecer modo **Shop Floor otimizado para celular/tablet** e controle **"Alterar etapa"** em 1 toque/teclado (informando o destino antes de confirmar, com rollback e toast claro em caso de erro).
  - Destacar **miniatura real** (ou placeholder `"Sem imagem"`) + **nome do produto** + **cliente** + **prazo/atraso**, mantendo protocolo como identificador secundário com botão de copiar isolado (`stopPropagation`).
  - Clicar na área principal do cartão/linha abre detalhes; ao fechar, restaurar posição de rolagem, aba e filtros anteriores.

## 4. Odoo Project: Rentabilidade Real & Chatter/Timeline

- **Custo Planejado vs. Custo Real (por pedido e no Overview):**
  - Persistir snapshot da calculadora (`calculatorSnapshot`) no orçamento e copiá-lo para o pedido na conversão.
  - Permitir lançar consumo extra (reimpressão/refugo), insumos e taxas reais de pagamento para mostrar **Lucro Líquido Real** e **Margem Real (%)** ao lado do orçado.
- **Chatter / Timeline Unificada (estilo Odoo):**
  - Dentro do modal/drawer de cada Orçamento e Pedido, exibir histórico cronológico único: criação, edições, aprovações, transições de etapa (anterior → nova, data, responsável), eventos de estoque (`RESERVE`/`CONSUME`/`RELEASE`), pagamentos/webhooks, notas internas e envios de WhatsApp/e-mail.
- **Organização da Navegação Admin (Agrupamento de Módulos):**
  - Reduzir fadiga visual da sidebar de 17 itens planos agrupando por domínio operacional (como App Switcher / grupos Odoo):
    - **Operação:** Painel, Pedidos (Kanban/Tabela/Shop Floor), Orçamentos, Calculadora.
    - **Comercial & Loja:** Catálogo, Categorias, Vitrine, Cupons, Avaliações.
    - **Chão de Fábrica:** Materiais & Estoque, Impressoras (Work Centers), Modelos da Calculadora.
    - **Relacionamento:** Clientes (CRM), Suporte, FAQs.
    - **Sistema:** Ajustes & Empresa, Auditoria, Erros, Lixeira.

## 5. As 2 Versões da Calculadora, PDFs Sob Medida e Bloco "Valor da Proposta"

- **Preservação obrigatória:** manter intactos o **PDF Comercial do Orçamento (`src/components/print/QuoteDocument.tsx`)** configurado conforme o pedido do cliente (imagem, ficha técnica, observações, validade, condições de pagamento e logo) e a **Ordem de Fabricação Interna (`src/components/print/ProductionSheet.tsx`)**, bem como todos os módulos complexos do painel (Catálogo, Estoque/Livro-Razão, Orçamentos, Templates, Impressoras, CRM, Venda Manual, Cupons, Vitrine, Suporte, Avaliações, Ajustes, Auditoria e Lixeira).
- **Versão 1 — Calculadora Simples / Expressa (`Orçamento Rápido`):**
  - Fluxo direto para precificação instantânea: `Filamento (g × R$/kg) + Desgaste & Energia da Máquina (tempo × R$/h da impressora) = Custo Base × Lucro/Margem Desejada = Preço Final & Lucro Líquido`.
  - Mantém geração direta do **PDF Comercial (`QuoteDocument.tsx`)**, salvar orçamento, WhatsApp e botão 1-clique **"Abrir na Calculadora Completa"** preservando os dados já digitados.
- **Versão 2 — Calculadora Completa / Anti-Prejuízo (`Engenharia Comercial`):**
  - Projetada para evitar perda de tempo e margem comprimida: importação de print/texto do fatiador (`SlicerPasteBox`: drag-and-drop, Ctrl+V, upload, prévia estruturada editável e escolha explícita _Substituir_ vs _Acrescentar_), modelos salvos, múltiplas bandejas e filamentos (produto final vs componentes), checagem de estoque em 3 estados (`Suficiente`, `Falta`, `Não verificado`), energia pico+regime, depreciação detalhada de peças, acabamento/mão de obra/insumos/embalagem (com opção explícita `"Sem acabamento"`), provisão de falha + impacto financeiro de 1 reimpressão (sem análise automática de falha em STL), piso mínimo sustentável, meta de lucro/hora-máquina e `ScenarioSimulator`.
  - Gera tanto o **PDF do Cliente (`QuoteDocument.tsx`)** quanto a **Ficha de Produção (`ProductionSheet.tsx`)**.
- **Limpar calculadora a qualquer momento:** botão explícito com confirmação breve que zera apenas o formulário/rascunho local e desvincula orçamento em edição, **preservando tarifas globais e orçamentos salvos**.
- **Reorganização sem wizard obrigatório:** blocos progressivos na mesma tela; custos configurados recolhidos com indicação `"Padrão"` vs `"Personalizado"`.
- **Resumo `"Valor da Proposta"`:** coluna própria, fundo **opaco**, destaque visual no Total e distinção clara entre campos editáveis e calculados; **Salvar** e **Aprovar** como ações distintas; zero sobreposição em scroll, zoom ou mobile.

## 6. Checklist de Qualidade do Painel

- [ ] Nenhum componente admin deriva pagamento exclusivamente de `order.status`.
- [ ] Aprovar orçamento cria pedido sem marcar como pago e permite liberar produção com pagamento na entrega.
- [ ] Cartão/linha exibe miniatura + produto em destaque + protocolo secundário copiável sem abrir detalhes.
- [ ] Alternativa acessível ao drag-and-drop existe em tabela, detalhes e mobile (Shop Floor).
- [ ] Snapshot de custo preservado entre calculadora → orçamento → pedido para margem real.
