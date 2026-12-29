import { formatBRL, type PricingResult } from "../../../lib/pricing";
import type { Quote, QuoteProductSpec, Ticket } from "../../../types/domain";
import type { QuoteApprovalStatus } from "../hooks/useQuoteAdmin";
import { AdminModal } from "./AdminModal";
import { AdminQuoteApprovalSuccess } from "./AdminQuoteApprovalSuccess";
import { AdminQuoteCalcSnapshotNotice } from "./AdminQuoteCalcSnapshotNotice";
import { AdminQuoteCommercialSection } from "./AdminQuoteCommercialSection";
import { AdminQuoteCustomerSection } from "./AdminQuoteCustomerSection";
import { AdminQuoteEditorActions } from "./AdminQuoteEditorActions";
import { AdminQuoteEditorOverview } from "./AdminQuoteEditorOverview";
import { AdminQuoteImageSection } from "./AdminQuoteImageSection";
import { AdminQuoteNotesSection } from "./AdminQuoteNotesSection";
import { AdminQuotePricingAssistant } from "./AdminQuotePricingAssistant";
import { AdminQuoteProductSpecSection } from "./AdminQuoteProductSpecSection";
import { AdminQuoteTechnicalSection } from "./AdminQuoteTechnicalSection";

interface AdminQuoteDetailModalProps {
  quote: Quote | Ticket;
  approvalStatus: QuoteApprovalStatus | null;
  total: number;
  fileName: string;
  material: string;
  quantity: number;
  unitPrice: number;
  printTime: string;
  weight: number;
  infill: number;
  customerName: string;
  phone: string;
  customerEmail: string;
  customerNotes: string;
  imageUrl: string;
  productSpec: QuoteProductSpec;
  derivedSpec: { material: string; colors: string };
  showProductSpec: boolean;
  highlightNotes: boolean;
  validUntil: string;
  paymentTerms: string;
  showImage: boolean;
  adminNotes: string;
  isCalcAssistantOpen: boolean;
  quoteAssistantResult: PricingResult;
  isApproving: boolean;
  canPrintDocuments: boolean;
  onClose: () => void;
  onSendWhatsApp: () => void;
  onSendApprovedWhatsApp: () => void;
  onGoToOrders: () => void;
  onEditInCalculator: () => void;
  onDuplicateInCalculator: () => void;
  onChangeFileName: (value: string) => void;
  onChangeMaterial: (value: string) => void;
  onChangeQuantity: (value: number) => void;
  onChangeUnitPrice: (value: number) => void;
  onChangePrintTime: (value: string) => void;
  onChangeWeight: (value: number) => void;
  onChangeInfill: (value: number) => void;
  onChangeCustomerName: (value: string) => void;
  onChangePhone: (value: string) => void;
  onChangeCustomerEmail: (value: string) => void;
  onChangeCustomerNotes: (value: string) => void;
  onChangeImageUrl: (value: string) => void;
  onUploadImage: (file: File) => void;
  onProductSpecChange: (spec: QuoteProductSpec) => void;
  onShowProductSpecChange: (value: boolean) => void;
  onHighlightNotesChange: (value: boolean) => void;
  onToggleCalcAssistant: () => void;
  onChangeTotal: (value: number) => void;
  onChangeValidUntil: (value: string) => void;
  onChangePaymentTerms: (value: string) => void;
  onChangeShowImage: (value: boolean) => void;
  onChangeAdminNotes: (value: string) => void;
  onPrintClientQuote?: () => void;
  onPrintProductionSheet?: () => void;
  onSave: () => void;
  onApprove: () => void;
  onDiscard: () => void;
}

export function AdminQuoteDetailModal(props: AdminQuoteDetailModalProps) {
  const { quote, approvalStatus, total, onClose } = props;
  const protocol = `#${quote.id.slice(0, 8).toUpperCase()}`;

  return (
    <AdminModal
      onClose={onClose}
      size="2xl"
      eyebrow={approvalStatus?.success ? "Orçamento aprovado" : "Editor de orçamento"}
      title={approvalStatus?.success ? `Pedido criado · ${protocol}` : protocol}
      description={
        approvalStatus?.success
          ? "Proposta convertida em pedido com sucesso."
          : props.customerName || quote.userName || "Cliente"
      }
      closeLabel="Fechar editor de orçamento"
      headerRight={
        !approvalStatus?.success ? (
          <div className="hidden rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-right sm:block">
            <span className="block text-[11px] font-medium text-emerald-200/80">Total</span>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-200">
              {formatBRL(total)}
            </span>
          </div>
        ) : undefined
      }
      bodyClassName="bg-[#090c13]"
    >
      {approvalStatus?.success ? (
        <AdminQuoteApprovalSuccess
          quote={quote}
          approvalStatus={approvalStatus}
          onSendWhatsApp={props.onSendApprovedWhatsApp}
          onGoToOrders={props.onGoToOrders}
        />
      ) : (
        <div className="space-y-4">
          {"calcSnapshot" in quote && quote.calcSnapshot && (
            <AdminQuoteCalcSnapshotNotice
              onEditInCalculator={props.onEditInCalculator}
              onDuplicate={props.onDuplicateInCalculator}
            />
          )}

          <AdminQuoteEditorOverview
            imageUrl={props.imageUrl}
            customerName={props.customerName}
            total={total}
            fileName={props.fileName}
            onChangeFileName={props.onChangeFileName}
          />

          <div className="quote-editor-grid">
            <AdminQuoteTechnicalSection
              material={props.material}
              quantity={props.quantity}
              unitPrice={props.unitPrice}
              printTime={props.printTime}
              weight={props.weight}
              infill={props.infill}
              onChangeMaterial={props.onChangeMaterial}
              onChangeQuantity={props.onChangeQuantity}
              onChangeUnitPrice={props.onChangeUnitPrice}
              onChangePrintTime={props.onChangePrintTime}
              onChangeWeight={props.onChangeWeight}
              onChangeInfill={props.onChangeInfill}
            />
            <AdminQuoteCustomerSection
              name={props.customerName}
              phone={props.phone}
              email={props.customerEmail}
              notes={props.customerNotes}
              onChangeName={props.onChangeCustomerName}
              onChangePhone={props.onChangePhone}
              onChangeEmail={props.onChangeCustomerEmail}
              onChangeNotes={props.onChangeCustomerNotes}
            />

            <AdminQuoteImageSection
              imageUrl={props.imageUrl}
              onChangeImageUrl={props.onChangeImageUrl}
              onUploadImage={props.onUploadImage}
            />

            <AdminQuoteProductSpecSection
              spec={props.productSpec}
              derived={props.derivedSpec}
              showOnQuote={props.showProductSpec}
              highlightNotes={props.highlightNotes}
              onSpecChange={props.onProductSpecChange}
              onShowOnQuoteChange={props.onShowProductSpecChange}
              onHighlightNotesChange={props.onHighlightNotesChange}
            />
            <AdminQuotePricingAssistant
              isOpen={props.isCalcAssistantOpen}
              result={props.quoteAssistantResult}
              onToggle={props.onToggleCalcAssistant}
              onApplySuggestedPrice={props.onChangeTotal}
            />

            <AdminQuoteCommercialSection
              total={total}
              quantity={props.quantity}
              unitPrice={props.unitPrice}
              validUntil={props.validUntil}
              paymentTerms={props.paymentTerms}
              showImage={props.showImage}
              onChangeTotal={props.onChangeTotal}
              onChangeValidUntil={props.onChangeValidUntil}
              onChangePaymentTerms={props.onChangePaymentTerms}
              onChangeShowImage={props.onChangeShowImage}
            />

            <AdminQuoteNotesSection
              notes={props.adminNotes}
              onChangeNotes={props.onChangeAdminNotes}
            />
            <AdminQuoteEditorActions
              documentActions={
                props.canPrintDocuments && props.onPrintClientQuote && props.onPrintProductionSheet
                  ? {
                      onPrintClientQuote: props.onPrintClientQuote,
                      onPrintProductionSheet: props.onPrintProductionSheet,
                    }
                  : null
              }
              isApproving={props.isApproving}
              onSendWhatsApp={props.onSendWhatsApp}
              onSave={props.onSave}
              onApprove={props.onApprove}
              onDiscard={props.onDiscard}
            />
          </div>
        </div>
      )}
    </AdminModal>
  );
}
