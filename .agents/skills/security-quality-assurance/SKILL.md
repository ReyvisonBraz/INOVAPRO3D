---
name: security-quality-assurance
description: Security auditing, Firebase Firestore/Storage rules verification, dual-runtime API guards (Express & Vercel), CSP enforcement, SSRF/XSS hardening, and code quality standards for INOVAPRO3D.
---

# Security & Quality Assurance — INOVAPRO3D

Skill de referência para Auditoria de Segurança, Governança Firebase/Vercel, Hardening Web e Qualidade de Código no **INOVAPRO3D**.

## 1. Segurança Dual-Runtime (Express & Vercel)

- **Middleware unificado obrigatório:** todas as rotas em `api/**` e `server.ts` devem usar `server/_middleware/guards.ts`, `_guardDecision.ts`, `vercelGuards.ts` ou `expressGuards.ts`.
- **Ordem invariável de execução:**
  1. Método HTTP permitido (`405`).
  2. Rate limit transacional no Firestore (`_rateLimit.ts` — falha aberto **apenas** para indisponibilidade do limitador, **nunca** vazando fail-open para autenticação).
  3. Verificação de configuração do Admin SDK (`isAdminSdkConfigured()`).
  4. Verificação de Bearer Token Firebase (`verifyBearerIdentity()` — falha fechado `401`).
  5. Verificação de papel (`ADMIN`, `OPERATOR`, `CUSTOMER` — falha fechado `403`).
- **RBAC real:** revisar onde `OPERATOR` deve ter acesso (ex.: produção/Shop Floor/pedidos) versus operações exclusivas de `ADMIN` (preços globais, exclusão permanente, configurações financeiras, chaves).
- **Contratos de erro consistentes:** convergir para o catálogo único `shared/errors/catalog.ts` com envelope previsível, evitando vazamento de stack traces ou detalhes internos para o cliente.

## 2. Defesa em Profundidade — Firebase (`firestore.rules` & `storage.rules`)

- **Diferença crítica entre `get` e `list`:**
  - `get` avalia contra o documento real.
  - `list` é analisado estaticamente contra as restrições da **query** (`where`). Expressões como `resource.data.get('active', true) != false` não vinculam ao `where` e podem liberar leitura indevida! Use igualdade direta (`resource.data.active == true`) e garanta que o frontend filtre corretamente antes do deploy das regras.
- **Segurança por coleção (Firestore não filtra campos):**
  - Dados internos (`sourceUrl`, `productionMaterial`, custo de compra, fornecedor, margem, lote) **devem** viver em coleções/documentos admin-only (`productsInternal`, `materials`, `settings/global`, `ordersInternal` se necessário).
- **Storage sem enumeração pública:**
  - `read` concede `get` + `list`. Prefixes de vitrine devem conceder `get` público e `list` apenas admin/dono; prefixes privados (`quotes/`) nunca podem ser públicos.
  - Validar `contentType` e limite de tamanho em regras de escrita.
- **Identidade confiável:** campos de autor (`userId`, `userName`, `userPhoto` em avaliações/tickets) devem ser validados contra o token JWT (`request.auth.uid`, claims `name`/`picture`/`email`).
- **Bootstrap seguro de admin e migrações:** nunca depender de UID/email hardcoded frágil em regras ou permitir auto-escalação de `role` em `users/{uid}` update.
- **Método de sonda anônima:** periodicamente auditar coleções Firestore e Storage REST **sem token** para detectar exposição acidental por configuração (não apenas por leitura de código).

## 3. Hardening Web (CSP, SSRF, XSS, Secrets)

- **CSP em modo `enforce`:** fonte única em `shared/security/cspPolicy.ts`. Nunca publicar `Content-Security-Policy` e `Content-Security-Policy-Report-Only` com a mesma política (duplica relatórios). Qualquer alteração exige `npm run csp:sync` e validação via `scripts/verify-csp.ts`.
- **Prevenção de SSRF:** endpoints que buscam URLs externas (`model-metadata`, proxy de imagens) devem exigir autenticação apropriada, validar protocolo (`https:`), bloquear IPs privados/loopback/metadata (`169.254.169.254`, `127.0.0.1`, `10.x`, `192.168.x`), validar allowlist de hosts e revalidar redirects.
- **Prevenção de XSS:** sanitizar/escapar todo conteúdo dinâmico inserido em templates HTML/e-mail (`server/_escapeHtml.ts`) e proibir `dangerouslySetInnerHTML` sem sanitização comprovada.
- **Higiene de segredos:** nunca expor chaves privadas, `MERCADOPAGO_ACCESS_TOKEN`, `GEMINI_API_KEY` ou `SENDPULSE_API_SECRET` em variáveis `VITE_*`, logs ou respostas de erro. Confirmar revogação operacional de chaves legadas (ex.: `STRIPE_SECRET_KEY`).

## 4. Padrões de Qualidade de Código e Verificação

- **TypeScript estrito:** evitar `any` e assertions inseguras (`as unknown as`); preferir type guards e validação em bordas de API.
- **Lint & Formatação:** meta contínua de reduzir `--max-warnings` do ESLint para `0` e manter `prettier --check` verde.
- **Cobertura de testes obrigatória para código crítico:**
  - Domínio puro (preço, estoque, máquina de estados de pagamento, derivação financeira, conversões) → Vitest unitário (`npm run test:run`).
  - Regras de segurança → Firebase Emulator Suite (`npm run test:rules`).
  - Build e CSP → `npm run build` (inclui `verify-csp.ts`).
- **Formato de achados de auditoria:** sempre classificar gravidade (**Crítico / Alto / Médio / Baixo**), informar caminho/linha, explicar o risco real e propor a correção concreta.
