export type FilamentFinishId = "pla-matte" | "pla-pro" | "pla-silk" | "petg" | "tpu";

export interface FilamentFinish {
  id: FilamentFinishId;
  name: string;
  hint: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

export interface FilamentColorOption {
  id: string;
  name: string;
  hex: string;
  /** Usa checkmark escuro em cores claras para manter contraste >= 4.5:1 */
  lightSwatch?: boolean;
}

export const FILAMENT_FINISHES: FilamentFinish[] = [
  {
    id: "pla-matte",
    name: "PLA Fosco",
    hint: "Visual moderno e discreto, suaviza linhas de camada.",
    roughness: 0.72,
    metalness: 0.04,
    clearcoat: 0,
    clearcoatRoughness: 0.8,
  },
  {
    id: "pla-pro",
    name: "PLA Pro",
    hint: "Acabamento acetinado e ótima definição de detalhes.",
    roughness: 0.42,
    metalness: 0.06,
    clearcoat: 0.15,
    clearcoatRoughness: 0.45,
  },
  {
    id: "pla-silk",
    name: "PLA Silk",
    hint: "Brilho sedoso/metálico ideal para presentes e colecionáveis.",
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  },
  {
    id: "petg",
    name: "PETG Resistente",
    hint: "Mais firme para uso diário e peças funcionais.",
    roughness: 0.28,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  },
  {
    id: "tpu",
    name: "TPU Flexível",
    hint: "Material emborrachado e flexível para proteção e encaixes.",
    roughness: 0.8,
    metalness: 0.02,
    clearcoat: 0,
    clearcoatRoughness: 0.9,
  },
];

export const FILAMENT_COLORS: FilamentColorOption[] = [
  { id: "preto-carbono", name: "Preto Carbono", hex: "#1f242b" },
  { id: "branco-polar", name: "Branco Polar", hex: "#f3f4f6", lightSwatch: true },
  { id: "cinza-titanio", name: "Cinza Titânio", hex: "#6b7280" },
  { id: "azul-cobalto", name: "Azul Cobalto", hex: "#1d4ed8" },
  { id: "vermelho-carmim", name: "Vermelho Carmim", hex: "#dc2626" },
  { id: "verde-floresta", name: "Verde Floresta", hex: "#047857" },
  { id: "dourado-seda", name: "Dourado Seda", hex: "#ca8a04" },
  { id: "laranja-maker", name: "Laranja Maker", hex: "#ea580c" },
];

export function getFinishById(id: FilamentFinishId): FilamentFinish {
  return FILAMENT_FINISHES.find((finish) => finish.id === id) ?? FILAMENT_FINISHES[1];
}
