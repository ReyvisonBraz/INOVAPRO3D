import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import {
  ContactShadows,
  Environment,
  Grid,
  Html,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import * as THREE from "three";
import { Box, Maximize2, RefreshCw } from "lucide-react";
import { modelCache } from "../../lib/modelCache";
import { getFinishById, type FilamentFinishId } from "../../lib/filamentCatalog";

interface STLViewerProps {
  url: string;
  color?: string;
  colorName?: string;
  finishId?: FilamentFinishId;
  scale?: number;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function frameCameraToRadius(cam: THREE.Camera, radius: number): void {
  const distance = radius * 2.85;
  cam.position.set(distance * 0.85, distance * 0.65, distance * 0.95);
  if (cam instanceof THREE.PerspectiveCamera) {
    cam.near = Math.max(0.05, radius / 100);
    cam.far = Math.max(200, radius * 40);
    cam.updateProjectionMatrix();
  }
  cam.lookAt(0, 0, 0);
}

function Loader() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2.5 rounded-xl bg-slate-900/80 px-4 py-3 text-white backdrop-blur-xs">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        <span className="whitespace-nowrap text-xs font-semibold">Carregando modelo 3D…</span>
      </div>
    </Html>
  );
}

function ModelScene({
  url,
  color = "#1d4ed8",
  finishId = "pla-pro",
  scale = 1,
  showGrid,
  autoRotate,
}: {
  url: string;
  color: string;
  finishId: FilamentFinishId;
  scale: number;
  showGrid: boolean;
  autoRotate: boolean;
}) {
  const sourceGeom = useLoader(STLLoader, url);
  const { get, invalidate } = useThree();
  const finish = useMemo(() => getFinishById(finishId), [finishId]);
  const meshRef = useRef<THREE.Mesh>(null);

  // Normaliza uma cópia da geometria (centralizada no eixo X/Z e apoiada em Y = 0) e faz dispose limpo.
  const { geometry, radius, groundY } = useMemo(() => {
    const geom = sourceGeom.clone();
    geom.computeBoundingBox();
    geom.computeVertexNormals();
    const box = geom.boundingBox ?? new THREE.Box3();
    const center = new THREE.Vector3();
    box.getCenter(center);
    geom.translate(-center.x, -center.y, -center.z);

    geom.computeBoundingBox();
    const sphere = new THREE.Sphere();
    geom.boundingBox?.getBoundingSphere(sphere);
    const normalizedRadius = Math.max(sphere.radius * scale, 0.5);
    const minY = (geom.boundingBox?.min.y ?? -1) * scale;
    return { geometry: geom, radius: normalizedRadius, groundY: minY };
  }, [sourceGeom, scale]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  // Enquadramento automático por bounding sphere (funciona com qualquer STL em mm ou m).
  useEffect(() => {
    frameCameraToRadius(get().camera, radius);
    invalidate();
  }, [get, radius, invalidate]);

  useEffect(() => {
    invalidate();
  }, [color, finishId, showGrid, autoRotate, invalidate]);

  const isDarkColor = relativeLuminance(color) < 0.12;
  const gridCellColor = isDarkColor ? "#94a3b8" : "#475569";

  return (
    <>
      <mesh
        ref={meshRef}
        geometry={geometry}
        scale={[scale, scale, scale]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={color}
          roughness={finish.roughness}
          metalness={finish.metalness}
          clearcoat={finish.clearcoat}
          clearcoatRoughness={finish.clearcoatRoughness}
        />
      </mesh>

      <ContactShadows
        position={[0, groundY - 0.02, 0]}
        opacity={isDarkColor ? 0.35 : 0.45}
        scale={radius * 4.5}
        blur={2.2}
        far={radius * 2.5}
      />

      {showGrid && (
        <Grid
          infiniteGrid
          fadeDistance={radius * 10}
          fadeStrength={2.2}
          cellSize={Math.max(1, radius / 4)}
          sectionSize={Math.max(5, radius)}
          sectionColor={isDarkColor ? "#3b82f6" : "#1d4ed8"}
          cellColor={gridCellColor}
          position={[0, groundY - 0.05, 0]}
        />
      )}

      <OrbitControls
        enablePan
        enableDamping
        dampingFactor={0.08}
        minDistance={radius * 1.15}
        maxDistance={radius * 9}
        autoRotate={autoRotate}
        autoRotateSpeed={1.2}
        makeDefault
        onChange={() => invalidate()}
      />
    </>
  );
}

export function STLViewer({
  url,
  color = "#1d4ed8",
  colorName,
  finishId = "pla-pro",
  scale = 1,
}: STLViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [cachedUrl, setCachedUrl] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [touchUnlocked, setTouchUnlocked] = useState(() =>
    typeof window !== "undefined" ? !window.matchMedia("(pointer: coarse)").matches : true,
  );

  const finish = useMemo(() => getFinishById(finishId), [finishId]);
  const isDarkFilament = relativeLuminance(color) < 0.12;
  const studioBg = isDarkFilament ? "#dfe6ee" : "#e9eef3";

  useEffect(() => {
    let isMounted = true;
    let createdBlobUrl: string | null = null;

    async function loadModel() {
      try {
        const result = await modelCache.getModel(url);
        if (result.startsWith("blob:")) {
          createdBlobUrl = result;
        }
        if (isMounted) {
          setCachedUrl(result);
        } else if (createdBlobUrl) {
          URL.revokeObjectURL(createdBlobUrl);
        }
      } catch (err) {
        console.error("Error loading model for viewer:", err);
        if (isMounted) setCachedUrl(url);
      }
    }

    if (url) {
      void loadModel();
    }

    return () => {
      isMounted = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [url, reloadNonce]);

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      return;
    }
    if (!document.fullscreenElement && typeof el.requestFullscreen === "function") {
      el.requestFullscreen().catch(() => {
        setIsPseudoFullscreen(true);
        setTouchUnlocked(true);
      });
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      setIsPseudoFullscreen(true);
      setTouchUnlocked(true);
    }
  };

  const handleReload = () => {
    setContextLost(false);
    setCachedUrl(null);
    setReloadNonce((n) => n + 1);
  };

  if (contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-surface-elevated p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface-card text-dim">
          <Box className="h-6 w-6" />
        </div>
        <p className="font-display text-sm font-bold text-foreground">Visualização 3D pausada</p>
        <p className="max-w-xs text-xs text-secondary">
          O navegador liberou a memória gráfica. Clique abaixo para recarregar o modelo.
        </p>
        <button
          type="button"
          onClick={handleReload}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-dark"
        >
          <RefreshCw className="h-4 w-4" />
          Recarregar visualização 3D
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ backgroundColor: studioBg }}
      className={`group relative overflow-hidden border border-border ${
        isPseudoFullscreen
          ? "fixed inset-0 z-[160] h-[100dvh] w-screen rounded-none border-0"
          : "h-full w-full rounded-3xl"
      }`}
    >
      <Canvas
        key={reloadNonce}
        shadows
        dpr={[1, 2]}
        frameloop={autoRotate ? "always" : "demand"}
        camera={{ fov: 38, position: [60, 45, 70] }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const onLost = (event: Event) => {
            event.preventDefault();
            setContextLost(true);
          };
          canvas.addEventListener("webglcontextlost", onLost, false);
        }}
      >
        <color attach="background" args={[studioBg]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[40, 60, 50]} intensity={1.5} castShadow />
        <directionalLight position={[-40, 25, -35]} intensity={0.7} />

        {/* Ambiente local procedural (sem fetch remoto de HDR) */}
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={2}
            position={[0, 10, 6]}
            scale={[14, 6, 1]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            position={[-10, 4, 2]}
            scale={[8, 8, 1]}
            rotation={[0, Math.PI / 2, 0]}
            color="#dbeafe"
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            position={[10, 3, -4]}
            scale={[8, 8, 1]}
            rotation={[0, -Math.PI / 2, 0]}
            color="#f8fafc"
          />
        </Environment>

        <Suspense fallback={<Loader />}>
          {cachedUrl ? (
            <ModelScene
              url={cachedUrl}
              color={color}
              finishId={finishId}
              scale={scale}
              showGrid={showGrid}
              autoRotate={autoRotate}
            />
          ) : (
            <Loader />
          )}
        </Suspense>
      </Canvas>

      {/* Proteção contra scroll-trap em telas touch: libera o giro 3D ao tocar */}
      {!touchUnlocked && (
        <button
          type="button"
          onClick={() => setTouchUnlocked(true)}
          className="absolute inset-0 z-10 flex touch-pan-y items-end justify-center bg-transparent pb-16 sm:hidden"
          aria-label="Ativar controle de giro 3D"
        >
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-900/15 bg-white/95 px-4 text-xs font-semibold text-slate-900 shadow-lg">
            Toque para girar em 3D
          </span>
        </button>
      )}

      {/* Cabeçalho de status truncado para não colidir com botão fullscreen em 360px */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[calc(100%-5rem)] truncate rounded-xl border border-slate-900/10 bg-white/90 px-3 py-1.5 text-slate-900 shadow-xs backdrop-blur-xs sm:left-4 sm:top-4">
        <p className="truncate text-xs font-semibold leading-tight">
          Prévia 3D · {finish.name}
          {colorName ? ` · ${colorName}` : ""}
        </p>
      </div>

      {/* Tela cheia */}
      <div className="absolute right-3 top-3 z-20 sm:right-4 sm:top-4">
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isPseudoFullscreen ? "Sair da tela cheia" : "Alternar tela cheia"}
          title={isPseudoFullscreen ? "Sair da tela cheia" : "Tela cheia"}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-900/10 bg-white/92 text-slate-800 shadow-xs transition-colors hover:bg-white"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {/* Controles inferiores acessíveis (>= 44px) */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:bottom-4 sm:left-4 sm:right-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
            className={`min-h-11 rounded-xl border px-3 text-xs font-semibold shadow-xs transition-colors ${
              autoRotate
                ? "border-primary bg-primary text-white"
                : "border-slate-900/10 bg-white/92 text-slate-800 hover:bg-white"
            }`}
          >
            Giro: {autoRotate ? "Ativo" : "Off"}
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            aria-pressed={showGrid}
            className={`min-h-11 rounded-xl border px-3 text-xs font-semibold shadow-xs transition-colors ${
              showGrid
                ? "border-primary bg-primary text-white"
                : "border-slate-900/10 bg-white/92 text-slate-800 hover:bg-white"
            }`}
          >
            Grade: {showGrid ? "Ativa" : "Off"}
          </button>
          {touchUnlocked && !isPseudoFullscreen && (
            <button
              type="button"
              onClick={() => setTouchUnlocked(false)}
              className="min-h-11 rounded-xl border border-slate-900/10 bg-white/92 px-3 text-xs font-semibold text-slate-700 shadow-xs sm:hidden"
            >
              Rolar página
            </button>
          )}
        </div>

        <p className="hidden rounded-xl border border-slate-900/10 bg-white/85 px-3 py-1.5 text-xs font-medium text-slate-700 sm:block">
          Arraste para girar · Role para aproximar
        </p>
      </div>
    </div>
  );
}
