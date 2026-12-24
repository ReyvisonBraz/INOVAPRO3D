---
name: frontend-ui-ux-design-system
description: Design system, UI/UX guidelines, typography, Light/Dark palettes, mobile-first ergonomics, accessibility, and conversion patterns for the INOVAPRO3D storefront and admin panel (React 19, Vite 6, Tailwind CSS 4).
---

# Frontend UI/UX Design System — INOVAPRO3D

Skill de referência para Web Designers e Engenheiros Frontend responsáveis por redesenhar o site público e o painel operacional do **INOVAPRO3D** (desktop `1280px–1920px` e mobile-first `360px–430px`).

## 1. Contexto de Produto e Público

- **Empresa:** Inova Pro 3D — **Santa Maria do Pará** (identidade local deve permanecer explícita e confiável; **nunca** inventar endereço físico, CEP ou coordenadas até confirmação do proprietário).
- **Stack visual:** React 19, Vite 6, TypeScript, Tailwind CSS 4 (`@theme` e variáveis CSS em `src/index.css`), Framer Motion, Lucide React, Sonner.
- **Público duplo:** clientes locais/regionais que podem ter pouca familiaridade técnica (exige linguagem simples, direta e rótulos claros) e compradores técnicos/recorrentes (exige clareza em materiais, dimensões, acabamento e prazo).

## 2. Sistema Tipográfico e Hierarquia

- **Famílias:**
  - Display / Títulos: `Outfit` (`--font-display`) com tracking ajustado (`-0.02em` a `-0.03em`), `text-balance` em títulos.
  - Corpo / Interface: `Plus Jakarta Sans` (`--font-sans`), leitura confortável (`line-height: 1.5–1.65`).
  - Dados numéricos / Protocolos / Preços / Gramas: `JetBrains Mono` (`--font-mono`) com `tabular-nums`.
- **Escala fluida:** usar `clamp()` em headlines (`heading-xl`, `heading-lg`, `heading-md`) para evitar saltos bruscos entre breakpoints.
- **Regra de legibilidade (crítico):**
  - Eliminar uso excessivo de `text-[9px]` / `text-[10px]` em `uppercase` com `tracking-[0.2em+]` para informações críticas (preços, status, rótulos de campo, protocolos).
  - Mínimo operacional recomendado: `12px` (`text-xs`) para metadados secundários e `14px–16px` (`text-sm`/`text-base`) para corpo, labels de formulário e ações.
  - Cor nunca pode comunicar estado sozinha — **todo status/badge deve combinar cor + ícone/texto claro**.

## 3. Tokens de Superfície Light/Dark e Anti-Clichês

- **Direção estética:** Industrial-técnica refinada, confiável e sóbria — priorizando clareza de produto e conversão sobre "efeito futurístico".
- **Paletas (Light & Dark em `src/index.css`):**
  - Superfícies neutras em camadas bem definidas (`--app-surface`, `--app-surface-card`, `--app-surface-elevated`, `--app-border`) com contraste WCAG AA (`>= 4.5:1` texto normal, `>= 3:1` texto grande e controles).
  - Light mode como excelente opção de clareza comercial (com alto contraste para fotos de produtos); Dark mode refinado sem preto absoluto agresivo ou excesso de neon.
  - Cor primária coerente para ação principal, reservando cores semânticas exclusivamente para feedback (sucesso, alerta, erro, em produção, pago/a receber).
- **Padrões proibidos (anti-clichês):**
  - Sem acentos roxos/violeta sobre fundo escuro.
  - Sem bordas neon brilhantes (`border-glow` excessivo) ou efeitos que prejudiquem contraste de formulários e tabelas.
  - Sem "pills/biscuit badges" com ponto pulsante acima da headline principal.
  - Sem texto em gradiente exagerado em palavras-chave de headlines.
  - Sem cards hiper-aninhados (evitar 3+ níveis de cards com bordas/cantos arredondados).
  - Sem fundos de grade pesada/poluída atrás de textos densos de leitura.

## 4. Ergonomia Mobile-First e Acessibilidade (a11y)

- **Alvos de toque:** mínimo `44×44px` em botões, seletores de cor/material, fechamento de modais, cópia de protocolo e ações de tabela/Kanban no mobile.
- **Zero sobreposição de elementos sticky/fixos:**
  - Qualquer barra ou resumo `sticky`/`fixed` (ex.: bloco `"Valor da Proposta"`, barra da calculadora, CTA de compra mobile) deve ter fundo **100% opaco**, borda sutil, respeitar a altura da `Navbar` (`scroll-margin-top` / `top-offset`), ficar confinado ao seu contêiner e reservar `padding-bottom` no conteúdo para **nunca cobrir campos, foco ou teclado virtual**.
  - Se um painel lateral for mais alto que a viewport, manter no fluxo normal em vez de `sticky`.
- **Navegação por teclado e foco:**
  - Todos os controles interativos com `focus-visible` nítido, `aria-label` descritivo em botões de ícone, `Escape` fechando modais/drawers/lightboxes e retorno de foco ao elemento acionador.
  - Áreas clicáveis separadas: copiar protocolo, selecionar checkbox, ampliar imagem e arrastar **nunca** devem disparar abertura acidental do modal de detalhes.

## 5. UX de Conversão — Loja Pública INOVAPRO3D

- **Home (primeira dobra):**
  - Mensagem **fixa** (sem rotação automática que dificulta leitura), direta e local: destaque real a **Santa Maria do Pará** e linguagem compreensível para não técnicos.
  - Três caminhos de ação hierarquizados: **Ver catálogo e comprar** (primário), **Solicitar orçamento** (secundário) e **Mandar mensagem** (terciário/contato direto).
  - Mídia real de produtos/trabalhos: desktop à direita do texto; mobile abaixo. Controle manual, capa e play para vídeos (sem som automático; legendas quando houver fala).
- **Localização confiável:**
  - Botão discreto e clicável `"Santa Maria do Pará · Ver localização"` abrindo modal acessível.
  - Enquanto endereço exato, coordenadas e link não forem confirmados pelo proprietário, exibir `"Localização detalhada em breve"` **sem** mapa ou rota fictícia apontando para o centro da cidade.
- **Cards, Imagens e Miniaturas:**
  - Sempre reservar `aspect-ratio` (`aspect-square`, `aspect-[4/3]`) para evitar layout shift (CLS).
  - `object-cover` / `object-contain` sem distorção.
  - Ausência de foto: placeholder neutro **"Sem imagem"** — jamais usar foto aleatória ou banco de imagem genérico como se fosse o produto.
  - Erro de carregamento (`onError`) tratado de forma graciosa, sem bloquear o card ou pedido.

## 6. Checklist de Revisão Visual

- [ ] Desktop (`1440×900` e `1280×720`) e Mobile (`390×844` e `360×740`) sem overflow horizontal.
- [ ] Light mode e Dark mode com contraste AA validado em textos, inputs, tabelas e badges.
- [ ] Um único `<h1>` por página, hierarquia semântica HTML5 (`header`, `main`, `nav`, `section`, `footer`).
- [ ] Nenhum elemento sticky/flutuante sobrepondo texto, inputs ou botões críticos.
- [ ] Todos os estados de UI contemplados: loading (skeletons proporcionais), vazio, erro, parcial/com pendências e sucesso.
- [ ] Linguagem natural em português do Brasil, sem jargões técnicos desnecessários na vitrine.
