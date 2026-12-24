---
name: motion-3d-performance-effects
description: Engineering guidelines for Framer Motion micro-interactions, GPU-friendly visual effects, Three.js / React Three Fiber STLViewer dynamic color preview, media caching, bundle splitting, and Core Web Vitals (LCP, CLS, INP) for INOVAPRO3D.
---

# Motion, 3D & Performance Effects — INOVAPRO3D

Skill de referência para efeitos visuais de alta qualidade, visualização 3D interativa e otimização de performance (Core Web Vitals e rede) no **INOVAPRO3D**.

> **Restrição inegociável:** Esta skill trata apenas de **visualização 3D comercial** (cor/material/iluminação/enquadramento), micro-interações e performance. **Nunca** propor ou implementar análise automática de falhas em arquivos STL, previsão de probabilidade de falha de impressão ou monitoramento por câmera IA (itens explicitamente descartados pelo dono do projeto).

## 1. Motion Design Intencional e Leve

- **Regra das propriedades compositor:** animar preferencialmente `transform`, `opacity` e `clip-path`. Evitar animar `width`, `height`, `top`, `left`, `filter: blur(...)` em grandes áreas ou loops contínuos que disparam repaint/layout.
- **Acessibilidade obrigatória (`prefers-reduced-motion`):** respeitar sempre a preferência do sistema (já monitorada em `App.tsx` e `<MotionConfig reducedMotion="user">`), degradando transições para crossfades curtos ou estáticos.
- **Orçamento de efeitos de fundo:**
  - Substituir/limitar canvas pesados contínuos (`ShapeGrid`), filtros SVG full-screen (`.noise` com `feTurbulence` fixo `z-9999`) e múltiplos `backdrop-blur(20px+)` simultâneos no mobile.
  - Em telas móveis ou dispositivos com `deviceMemory`/CPU restritos, manter estética nítida e fluida com superfícies limpas e sombras sutis.
- **Micro-interações úteis:** feedback tátil visual de `120ms–200ms` em cliques, transições suaves de drawer/modal (`220ms–300ms`, easing desacelerado), hover sutil em cards de produto e skeleton shimmer leve durante carregamentos.

## 2. Visualização 3D Dinâmica (`STLViewer` / R3F)

- **Stack existente:** `three`, `@react-three/fiber`, `@react-three/drei` (isolados no chunk `vendor-3d`).
- **Cor dinâmica do material (`ROADMAP.md` #1):**
  - Sincronizar a cor/swatch do filamento selecionado em `ProductDetail.tsx` diretamente com o material PBR do mesh 3D (`meshStandardMaterial` / `meshPhysicalMaterial`).
  - Ajustar `roughness` e `metalness` conforme o tipo de filamento (ex.: PLA fosco `roughness ~0.65`, PLA Silk `roughness ~0.25 / metalness ~0.35`, PETG translúcido/acetinado, TPU emborrachado).
- **Performance WebGL:**
  - Utilizar `frameloop="demand"` sempre que não houver animação automática contínua, disparando `invalidate()` em mudanças de câmera, cor ou escala.
  - Limitar `dpr={[1, 2]}` para proteger GPUs mobile.
  - Garantir `dispose()` de `BufferGeometry`, `Material` e `Texture` ao desmontar ou trocar de modelo.
  - Reaproveitar `src/lib/modelCache.ts` para evitar re-download de arquivos `.stl`/`.3mf`/`.obj`.
- **Resiliência e lazy loading:**
  - Carregar o visualizador 3D via `React.lazy` somente quando o produto possuir `modelUrl` válido e o usuário ativar a visualização 3D (ou entrar na viewport), exibindo imagem de capa otimizada primeiro.
  - Envolver o Canvas em ErrorBoundary dedicado + tratamento de `webglcontextlost` com fallback claro e botão de recarregar visualização.

## 3. Pipeline de Mídia e Cache (Firebase Storage)

Atendendo à diretriz de evitar re-downloads repetitivos de imagens em navegação entre telas (`ANOTACOES-MELHORIAS-INOVAPRO3D.md` §9):

- **Separação de tamanhos:** usar miniaturas leves em listas, Kanban, tabela e catálogo; carregar imagem original/alta resolução apenas nos detalhes ou ao ampliar no lightbox.
- **Dimensões explícitas:** sempre informar `width`/`height` ou `aspect-ratio` no container da `<img>`, `loading="lazy"` fora da dobra inicial e `decoding="async"`.
- **LCP (Largest Contentful Paint):** apenas a mídia hero acima da dobra recebe `fetchPriority="high"` e carregamento eager (sem `loading="lazy"`).
- **Cache HTTP estável:**
  - Configurar metadado `Cache-Control` adequado no upload para o Firebase Storage (`public, max-age=31536000, immutable` quando o caminho da imagem inclui hash/versão ou timestamp único).
  - Ao substituir uma foto de produto/orçamento, gravar nova URL/versão para invalidar cache sem servir imagem obsoleta.
  - Aproveitar URLs estáveis no cliente sem gerar query strings randômicas que quebrem o cache do navegador.
  - Comprimir imagens no upload (`src/lib/imageCompression.ts`) em WebP/AVIF quando compatível.
  - Respeitar privacidade/permissões (especialmente em `quotes/`, que é autenticado/restrito).

## 4. Bundle Splitting e Core Web Vitals

- **Metas de referência:**
  - LCP `<= 2.5s` em 4G mobile.
  - CLS `<= 0.1` (zero saltos perceptíveis).
  - INP `<= 200ms`.
- **Code-splitting (`vite.config.ts`):**
  - Manter `vendor-3d`, `vendor-charts`, `vendor-fb-storage`, `vendor-motion` e `vendor-firebase` fora do caminho crítico da Home.
  - Garantir que utilitários pequenos (`clsx`, `zustand`, helpers) não arrastem chunks pesados para o entry estático.
  - Usar `content-visibility: auto` com `contain-intrinsic-size` calibrado em seções longas fora da dobra (evitando alturas superestimadas/subestimadas que perturbem a barra de rolagem).
- **CSS não bloqueante:** validar que a estratégia de `preload` de CSS em `vite.config.ts` não cause Flash of Unstyled Content (FOUC) ou CLS no primeiro paint.

## 5. Checklist de Auditoria de Performance

- [ ] Nenhum import estático de `three`, `recharts` ou `firebase/storage` nas rotas públicas leves (`Home`, `Catalog`).
- [ ] Imagens acima da dobra otimizadas com `fetchPriority="high"` e sem lazy loading.
- [ ] Miniaturas com `aspect-ratio` fixo, `loading="lazy"` abaixo da dobra e cache HTTP validado no Network tab (1º vs 2º acesso).
- [ ] Animações pesadas desabilitadas ou simplificadas sob `prefers-reduced-motion` e em hardware modesto.
- [ ] `STLViewer` com `frameloop="demand"`, `dispose()` correto e cor PBR conectada ao seletor de filamento.
