import type { FieldValue, Timestamp } from "firebase/firestore";
import type {
  PaymentMethod as PaymentMethodContract,
  PaymentStatus as PaymentStatusContract,
} from "../../shared/payments/contracts";
import type { MachineConfig } from "../lib/pricing";

export type FirestoreDate = Timestamp | { seconds: number };

export type UserRole = "CUSTOMER" | "ADMIN" | "OPERATOR";

export interface UserProfile {
  email: string | null;
  name: string | null;
  firstName?: string;
  lastName?: string;
  photoURL: string | null;
  role: UserRole;
  createdAt?: Timestamp | FieldValue;
  loyaltyPoints?: number;
  phone?: string;
  addresses?: ShippingAddress[];
}

export type UserProfileUpdate = Partial<
  Pick<UserProfile, "name" | "firstName" | "lastName" | "phone" | "addresses" | "photoURL">
>;

export type CartItemType = "PRODUCT" | "QUOTE";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  type: CartItemType;
  /** Id do produto de origem (para recálculo de preço no servidor). */
  productId?: string;
  /** Id do material selecionado, quando houver. */
  materialId?: string;
  options?: Record<string, string | number | boolean | null | undefined>;
}

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "QUEUE"
  | "SLICING"
  | "PRINTING"
  | "FINISHING"
  | "READY"
  | "SHIPPED"
  | "COMPLETED"
  | "CANCELED";

export type PaymentStatus = PaymentStatusContract;

export type PaymentMethod = PaymentMethodContract;

export interface PaymentAttempt {
  id: string;
  orderId: string;
  /** Tentativas do mesmo pedido são versionadas: v1, v2, v3… */
  attemptNumber?: number;
  paymentId?: string;
  paymentProvider: "mercadopago" | "manual";
  paymentProviderStatus?: string;
  paymentStatusDetail?: string;
  paymentMethod?: PaymentMethod;
  idempotencyKey: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  createdAt: FirestoreDate;
  updatedAt?: FirestoreDate;
  paidAt?: FirestoreDate;
  qrCodeBase64?: string;
  qrCodeUrl?: string;
  pixCode?: string;
  /** Vencimento definido pelo servidor ao criar a cobrança. */
  expiresAt?: FirestoreDate;
  /** @deprecated Nome usado antes da política de expiração; só para leitura. */
  expirationDate?: FirestoreDate;
}

export type QuoteStatus =
  | "PENDING"
  | "IN_REVIEW"
  | "APPROVED"
  | "SENT_TO_CUSTOMER"
  | "CONVERTED_TO_ORDER"
  | "REJECTED"
  | "CANCELED"
  | "DISCARDED";

export interface ShippingAddress {
  zipCode: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface OrderItem extends CartItem {
  fileName?: string;
  description?: string;
  printTime?: string;
  infill?: number;
  materialUsages?: MaterialUsage[];
}

export interface MaterialUsage {
  materialId: string;
  materialName?: string;
  itemId?: string;
  plateId?: string;
  plateName?: string;
  /** Filamento com preço manual não movimenta o estoque. */
  inventoryTracked?: boolean;
  manualColor?: string;
  manualBrand?: string;
  manualType?: string;
  pricePerKg?: number;
  estimatedGrams: number;
  reservedGrams?: number;
  consumedGrams?: number;
}

export interface Order {
  id: string;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  phone?: string;
  customerId?: string;
  source?: "store" | "manual" | "quote";
  items: OrderItem[];
  total: number;
  subtotal?: number;
  discount?: number;
  surcharge?: number;
  shippingRate?: number;
  deliveryMethod?: "shipping" | "pickup";
  customerNotes?: string;
  internalNotes?: string;
  materialUsages?: MaterialUsage[];
  calculationProject?: import("../lib/calculatorProject").CalculatorProject;
  shippingAddress?: ShippingAddress;
  status: OrderStatus;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
  trackingCode?: string;
  _deleted?: boolean;
  deletedAt?: FirestoreDate;
  // Mercado Pago - Payment fields
  paymentStatus?: PaymentStatus;
  paymentProvider?: "mercadopago" | "manual";
  paymentProviderStatus?: string;
  paymentProviderStatusDetail?: string;
  paymentId?: string;
  paymentMethod?: PaymentMethod;
  paymentAttemptId?: string;
  idempotencyKey?: string;
  paidAt?: FirestoreDate;
  paymentUpdatedAt?: FirestoreDate;
  /** Número da tentativa de pagamento vigente. */
  paymentAttemptNumber?: number;
  /** Vencimento da cobrança vigente, definido pelo servidor. */
  paymentExpiresAt?: FirestoreDate;
  /** Estorno ou chargeback tiram o pedido do fluxo normal até revisão manual. */
  fulfillmentHold?: boolean;
  fulfillmentHoldReason?: PaymentStatus;
  paidAmount?: number;
  paymentTerms?: string;
  quoteId?: string;
  documentNumber?: string;
  costTotalPlanned?: number;
  calcSnapshot?: import("../lib/calculatorSnapshot").QuoteCalcSnapshot;
  printerId?: string;
  printerName?: string;
  priceTier?: "RETAIL" | "WHOLESALE";
  notes?: string;
}

export interface TrashEntry {
  id: string;
  sourceCollection: string;
  originalId: string;
  label: string;
  data: Record<string, unknown>;
  deletedAt?: FirestoreDate;
  deletedBy?: string | null;
}

/**
 * Ficha comercial do produto exibida na proposta impressa. Todos os campos são
 * opcionais: o que ficar vazio simplesmente não é renderizado no PDF.
 *
 * As medidas são gravadas exatamente como digitadas, junto da unidade escolhida
 * — não há conversão entre mm e cm em lugar nenhum, só formatação.
 */
export interface QuoteProductSpec {
  width?: number;
  height?: number;
  depth?: number;
  unit?: "mm" | "cm";
  /** Sobrescreve o material derivado dos filamentos do projeto. */
  material?: string;
  /** Sobrescreve as cores derivadas dos filamentos do projeto. */
  colors?: string;
  finish?: string;
}

export interface Quote {
  id: string;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  customerId?: string;
  status: QuoteStatus;
  /** Pedido gerado quando o orçamento é aprovado/faturado. */
  convertedOrderId?: string;
  fileName: string;
  materialId: string;
  infill: number;
  estimatedPrice?: number;
  total?: number;
  /** Preço unitário de varejo (orçamentos vindos da calculadora). */
  unitPrice?: number;
  /** Custo real de produção interno (orçamentos vindos da calculadora). */
  costTotal?: number;
  /** Quantidade de peças no lote. */
  quantity?: number;
  weight?: number;
  printTime?: string;
  phone?: string;
  notes?: string;
  adminNotes?: string;
  /** Imagem opcional do produto anexada ao orçamento. */
  imageUrl?: string;
  /** Origem do orçamento: "calculator" quando salvo pela calculadora. */
  source?: string;
  email?: string;
  message?: string;
  items?: OrderItem[];
  materialUsages?: MaterialUsage[];
  calculationProject?: import("../lib/calculatorProject").CalculatorProject;
  /**
   * Estado completo da calculadora no momento em que o orçamento foi salvo.
   * É o que permite reabrir a proposta e chegar exatamente no mesmo número:
   * `calculationProject` sozinho não guarda markups, mão de obra nem máquina.
   */
  calcSnapshot?: import("../lib/calculatorSnapshot").QuoteCalcSnapshot;
  /** Marcado quando os campos avulsos do painel editam um orçamento com ficha. */
  calcSnapshotStale?: boolean;
  /** Tabela comercial escolhida na proposta. */
  priceTier?: "RETAIL" | "WHOLESALE";
  /** Referências internas gravadas pela calculadora para auditoria do preço. */
  retailReference?: number;
  wholesaleReference?: number;
  sustainableFloor?: number;
  /** Impressora usada como base de cálculo. */
  printerId?: string;
  printerName?: string;
  /** Exibir a imagem do produto na proposta impressa do cliente. */
  showImageOnQuote?: boolean;
  /** Medidas, material, cores e acabamento mostrados na proposta. */
  productSpec?: QuoteProductSpec;
  /** Exibir o bloco "Ficha do produto" na proposta impressa. Padrão: true. */
  showProductSpecOnQuote?: boolean;
  /** Renderizar a observação do cliente como bloco destacado. Padrão: true. */
  highlightCustomerNotes?: boolean;
  /** Número legível da proposta (ex.: ORC-2026-000123). */
  documentNumber?: string;
  subtotal?: number;
  discount?: number;
  surcharge?: number;
  shippingRate?: number;
  validUntil?: string;
  paymentTerms?: string;
  customerNotes?: string;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
  _deleted?: boolean;
  deletedAt?: FirestoreDate;
}

export interface ProductTechnicalSpec {
  infill?: number;
  resolution?: string;
  printTime?: string;
  weight?: number;
}

export interface ProductDimensions {
  x: number;
  y: number;
  z: number;
}

export type ProductionMaterial = "PLA" | "SILK" | "PETG";

export interface Product {
  id: string;
  name: string;
  description: string;
  basePrice: number;
  images: string[];
  /**
   * Nome da categoria no momento da gravacao. Espelho de exibicao e fallback
   * dos produtos ainda nao migrados. Nao use para decidir pertencimento: o
   * mesmo nome existe sob pais diferentes (GAMES em CHAVEIROS e em QUADROS).
   */
  category: string;
  /** Id do doc em `categories`. Fonte da verdade do vinculo. */
  categoryId?: string;
  active?: boolean;
  /**
   * INTERNO — não mora no documento público de `products`, e sim em
   * `productsInternal/{id}`, fechado por regra. A procedência do modelo era
   * legível por qualquer visitante. Só o painel vê este campo, e só porque
   * `src/services/products.ts` junta as duas metades na leitura.
   */
  sourceUrl?: string;
  modelUrl?: string;
  stock?: number;
  tags?: string[];
  technical?: ProductTechnicalSpec;
  baseDimensions?: ProductDimensions;
  /** Oculta o bloco de dimensões na página pública do produto. */
  hideDimensions?: boolean;
  /**
   * INTERNO — material de fabricação, não é uma opção exibida ao cliente.
   * Como `sourceUrl`, mora em `productsInternal/{id}`, não no documento
   * público.
   */
  productionMaterial?: ProductionMaterial;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface Category {
  id: string;
  name: string;
  slug?: string;
  parentId?: string | null;
  image?: string;
  description?: string;
  order?: number;
  active?: boolean;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface Material {
  id: string;
  name: string;
  type?: string;
  color: string;
  desc?: string;
  priceMult?: number;
  pricePerGram?: number;
  pricePerKg?: number;
  inStock?: boolean;
  brand?: string;
  line?: string;
  diameterMm?: number;
  nominalWeightGrams?: number;
  stockGrams?: number;
  reservedGrams?: number;
  minimumStockGrams?: number;
  supplier?: string;
  batch?: string;
  location?: string;
  notes?: string;
  active?: boolean;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

/**
 * Impressora cadastrada. Estende `MachineConfig`, então o motor de preços
 * continua recebendo exatamente os mesmos 9 campos de custo que já recebia do
 * documento `settings/machine` — nenhuma bifurcação em `lib/pricing.ts`.
 */
export interface Printer extends MachineConfig {
  id: string;
  /** Nome comercial exibido na calculadora. Ex.: "Bambu Lab P2S + AMS". */
  name: string;
  model?: string;
  photoUrl?: string;
  /** Potência média desta máquina (W) quando o filamento não informa a sua. */
  defaultSteadyPowerWatts?: number;
  /** Pico de aquecimento desta máquina — sobrepõe `settings/pricing`. */
  startupPowerWatts?: number;
  startupMinutes?: number;
  /** Impressora usada por padrão e espelhada em `settings/machine`. */
  isDefault?: boolean;
  active?: boolean;
  order?: number;
  notes?: string;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface CompanyAddress {
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export type CompanyPaymentMethod =
  "PIX" | "CREDIT_CARD" | "DEBIT_CARD" | "CASH" | "BANK_TRANSFER" | "BOLETO";

/**
 * Identidade da empresa usada no cabeçalho e rodapé dos documentos impressos.
 * Guardada em `settings/company`.
 */
export interface CompanyProfile {
  /** Nome fantasia — o que aparece grande no cabeçalho. */
  tradeName: string;
  legalName?: string;
  /** CNPJ ou CPF, apenas dígitos ou já formatado. */
  document?: string;
  stateRegistration?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  site?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  linkedin?: string;
  /** Logo para impressão: preferir fundo claro ou transparente. */
  logoUrl?: string;
  address?: CompanyAddress;
  /** Validade padrão da proposta, em dias corridos. */
  defaultValidityDays: number;
  paymentTerms?: string;
  /** Meios aceitos, exibidos de forma objetiva na proposta. */
  acceptedPaymentMethods?: CompanyPaymentMethod[];
  warrantyTerms?: string;
  /** Ex.: "5 a 7 dias úteis após aprovação". */
  leadTimeText?: string;
  quoteFooterNote?: string;
  updatedAt?: FirestoreDate;
}

/**
 * Modelo de projeto salvo para começar um orçamento novo em um clique.
 * Guarda o mesmo snapshot do orçamento, então hidrata pela mesma função.
 */
export interface CalculatorTemplate {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  usageCount?: number;
  archived?: boolean;
  archivedAt?: FirestoreDate;
  deleted?: boolean;
  deletedAt?: FirestoreDate;
  snapshot: import("../lib/calculatorSnapshot").QuoteCalcSnapshot;
  /** Agrupa variantes de quantidade do mesmo produto. Ausente = modelo avulso. */
  productKey?: string;
  /** outputQuantity do projeto no momento em que este modelo foi salvo. */
  quantityValue?: number;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export type InventoryMovementType =
  "ENTRY" | "ADJUSTMENT" | "RESERVATION" | "RELEASE" | "CONSUMPTION" | "LOSS" | "RETURN";

export interface InventoryMovement {
  id: string;
  materialId: string;
  materialName?: string;
  type: InventoryMovementType;
  quantityGrams: number;
  orderId?: string;
  reason?: string;
  adminId?: string;
  stockAfterGrams: number;
  reservedAfterGrams: number;
  createdAt?: FirestoreDate;
}

export interface ShowcaseItem {
  id: string;
  image: string;
  title: string;
  category?: string;
  description?: string;
  subtitle?: string;
  link?: string;
  active?: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderValue?: number;
  maxUses?: number | null;
  usedCount?: number;
  active: boolean;
  description?: string;
  expiresAt?: Timestamp | null;
  createdAt?: FirestoreDate;
}

export interface Customer {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  tags?: string[];
  address?: string;
  customerType?: "PERSON" | "COMPANY";
  document?: string;
  secondaryPhone?: string;
  whatsapp?: string;
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  source?: string;
  preferredContact?: "WHATSAPP" | "PHONE" | "EMAIL";
  birthday?: string;
  notes?: string;
  internalNotes?: string;
  photoURL?: string;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface Ticket {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string | null;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
  status?: string;
  fileName?: string;
  materialId?: string;
  infill?: number;
  estimatedPrice?: number;
  total?: number;
  weight?: number;
  printTime?: string;
  notes?: string;
  adminNotes?: string;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
  category?: string;
  active?: boolean;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface AuditLog {
  id: string;
  action?: string;
  details?: string;
  adminId?: string;
  userEmail?: string;
  ticketId?: string;
  orderId?: string;
  quoteId?: string;
  reply?: string;
  createdAt?: FirestoreDate;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName?: string;
  userPhoto?: string | null;
  rating: number; // 1–5
  comment?: string;
  hidden?: boolean; // ocultada pelo admin (moderação)
  createdAt?: FirestoreDate;
}

export interface ReviewVote {
  id: string;
  reviewId: string;
  productId: string;
  userId: string;
  value: 1 | -1; // 1 = útil, -1 = não útil
  createdAt?: FirestoreDate;
}

export interface ReviewReport {
  id: string;
  reviewId: string;
  productId: string;
  reporterId: string;
  reason?: string;
  createdAt?: FirestoreDate;
}

export interface ErrorReport {
  id: string;
  message?: string;
  stack?: string;
  where?: string;
  route?: string;
  userAgent?: string;
  userEmail?: string | null;
  userId?: string | null;
  userNote?: string | null;
  userReported?: boolean;
  appVersion?: string;
  resolved?: boolean;
  createdAt?: FirestoreDate;
}

export interface GlobalSettings {
  promoBanner?: string;
  minOrderValue?: number;
  maintenanceMode?: boolean;
  flatRate?: number;
  [key: string]: unknown;
}
