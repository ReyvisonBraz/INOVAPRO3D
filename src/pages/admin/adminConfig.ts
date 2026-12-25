import {
  AlertCircle,
  Box,
  CheckCircle2,
  Factory,
  FileText,
  Folder,
  HelpCircle,
  History,
  Layers,
  LayoutTemplate,
  ListTodo,
  Package,
  PackageCheck,
  Printer,
  Scissors,
  Settings,
  Shield,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Truck,
  Trash2,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { OrderStatus } from "../../types/domain";

export type AdminTabId =
  | "overview"
  | "orders"
  | "quotes"
  | "products"
  | "categories"
  | "materials"
  | "printers"
  | "calculatorTemplates"
  | "showcase"
  | "coupons"
  | "crm"
  | "support"
  | "faqs"
  | "reviews"
  | "settings"
  | "logs"
  | "trash";

export interface AdminMenuItem {
  id: AdminTabId;
  name: string;
  icon: LucideIcon;
}

export interface ProductionStage {
  id: OrderStatus;
  label: string;
  icon: LucideIcon;
}

export const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  { id: "overview", name: "Painel", icon: TrendingUp },
  { id: "orders", name: "Pedidos", icon: Package },
  { id: "quotes", name: "Orçamentos", icon: FileText },
  { id: "products", name: "Catálogo", icon: Printer },
  { id: "categories", name: "Categorias", icon: Folder },
  { id: "materials", name: "Materiais & Estoque", icon: Box },
  { id: "printers", name: "Impressoras", icon: Factory },
  { id: "calculatorTemplates", name: "Modelos da Calc.", icon: LayoutTemplate },
  { id: "showcase", name: "Vitrine", icon: Sparkles },
  { id: "coupons", name: "Cupons", icon: Tag },
  { id: "crm", name: "Clientes (CRM)", icon: Users },
  { id: "support", name: "Suporte", icon: AlertCircle },
  { id: "faqs", name: "FAQs", icon: HelpCircle },
  { id: "reviews", name: "Avaliações", icon: Star },
  { id: "settings", name: "Ajustes & Empresa", icon: Settings },
  { id: "logs", name: "Auditoria & Erros", icon: History },
  { id: "trash", name: "Lixeira", icon: Trash2 },
];

export const ADMIN_TAB_SUBTITLES: Record<AdminTabId, string> = {
  overview: "Caixa recebido, saldo a receber, fila de produção e propostas",
  orders: "Tabela, Kanban completo e Chão de Fábrica com status financeiro separado",
  quotes: "Pipeline de orçamentos, propostas PDF e conversão em pedido",
  products: "Gerencie o catálogo de produtos",
  categories: "Organize como os clientes encontram os produtos",
  materials: "Materiais, filamentos e livro-razão de estoque",
  printers: "Máquinas, peças e custo-hora usados no cálculo",
  calculatorTemplates: "Gerencie configurações reutilizáveis da calculadora",
  showcase: "Curadoria da vitrine pública",
  coupons: "Cupons e descontos promocionais",
  crm: "Base de clientes e relacionamento",
  support: "Tickets e atendimento ao cliente",
  faqs: "Perguntas frequentes da loja",
  reviews: "Moderação de avaliações e denúncias",
  settings: "Parâmetros da loja, calculadora, máquina e empresa",
  logs: "Histórico de ações administrativas e relatos de erro",
  trash: "Restaure ou remova definitivamente itens excluídos",
};

export const PRODUCTION_STAGES: ProductionStage[] = [
  { id: "PENDING_PAYMENT", label: "Aguard. liberação", icon: Wallet },
  { id: "PAID", label: "Liberado (legado)", icon: CheckCircle2 },
  { id: "QUEUE", label: "Na fila", icon: ListTodo },
  { id: "SLICING", label: "Fatiamento", icon: Scissors },
  { id: "PRINTING", label: "Em produção", icon: Zap },
  { id: "FINISHING", label: "Acabamento", icon: Layers },
  { id: "READY", label: "Pronto", icon: PackageCheck },
  { id: "SHIPPED", label: "Enviado", icon: Truck },
  { id: "COMPLETED", label: "Entregue", icon: Shield },
];
