import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import {
  collection,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { toast } from "sonner";
import { auth, db } from "../../../services/firebase";
import type { AdminTabId } from "../../../lib/adminHelpers";
import type { Customer, Order, Quote, QuoteProductSpec, Ticket } from "../../../types/domain";
import { sanitizeProductSpec } from "../../../lib/calculatorSnapshot";
import { buildCommercialQuoteMessage } from "../../../lib/quoteMessage";
import { InsufficientInventoryError, transitionOrderStatus } from "../../../services/inventory";

function normalizeBrazilWhatsApp(rawPhone: string): string {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
}

const CLOSED_QUOTE_STATUSES = new Set(["REJECTED", "CANCELED", "DISCARDED"]);

interface Deps {
  customers: Customer[];
  selectedCustomer: Quote | Ticket | null;
  setSelectedCustomer: Dispatch<SetStateAction<Quote | Ticket | null>>;
  activeTab: AdminTabId;
  fetchData: () => Promise<void>;
}

export interface QuoteApprovalOptions {
  releaseToQueue?: boolean;
  paymentMode?: "PENDING" | "PARTIAL" | "PAID";
  paidAmount?: number;
  paymentTerms?: string;
}

export interface QuoteApprovalStatus {
  success: boolean;
  orderId?: string;
  finalPrice?: number;
  finalInfill?: number;
  finalTime?: string;
  finalWeight?: number;
  finalPhone?: string;
  finalNotes?: string;
  productionLabel?: string;
  financialLabel?: string;
  financialState?: "PENDING" | "PARTIAL" | "PAID";
}

function isQuote(record: Quote | Ticket): record is Quote {
  return (
    typeof record.fileName === "string" &&
    typeof record.materialId === "string" &&
    typeof record.infill === "number"
  );
}

const roundMoney = (value: number): number => Number(Number(value).toFixed(2));

/**
 * Edição de orçamentos: especificações, abertura do motor de precificação,
 * aprovação (vira pedido) e envio da proposta por WhatsApp.
 */
export function useQuoteAdmin({
  customers,
  selectedCustomer,
  setSelectedCustomer,
  activeTab,
  fetchData,
}: Deps) {
  const [editingQuoteTotal, setEditingQuoteTotal] = useState(45.9);
  const [editingQuoteWeight, setEditingQuoteWeight] = useState(30);
  const [editingQuoteTime, setEditingQuoteTime] = useState("2h 30m");
  const [editingQuoteInfill, setEditingQuoteInfill] = useState(20);
  const [editingQuotePhone, setEditingQuotePhone] = useState("");
  const [editingQuoteNotes, setEditingQuoteNotes] = useState("");
  const [editingQuoteFileName, setEditingQuoteFileName] = useState("");
  const [editingQuoteMaterial, setEditingQuoteMaterial] = useState("");
  const [editingQuoteQuantity, setEditingQuoteQuantity] = useState(1);
  const [editingQuoteUnitPrice, setEditingQuoteUnitPrice] = useState(0);
  const [editingQuoteImageUrl, setEditingQuoteImageUrl] = useState("");
  const [editingQuoteCustomerNotes, setEditingQuoteCustomerNotes] = useState("");
  const [editingQuoteCustomerName, setEditingQuoteCustomerName] = useState("");
  const [editingQuoteCustomerEmail, setEditingQuoteCustomerEmail] = useState("");
  const [editingQuoteValidUntil, setEditingQuoteValidUntil] = useState("");
  const [editingQuotePaymentTerms, setEditingQuotePaymentTerms] = useState("");
  const [editingQuoteShowImage, setEditingQuoteShowImage] = useState(true);
  const [editingQuoteProductSpec, setEditingQuoteProductSpec] = useState<QuoteProductSpec>({});
  const [editingQuoteShowProductSpec, setEditingQuoteShowProductSpec] = useState(true);
  const [editingQuoteHighlightNotes, setEditingQuoteHighlightNotes] = useState(true);
  const [isCalcAssistantOpen, setIsCalcAssistantOpen] = useState(false);
  const [isApprovingQuote, setIsApprovingQuote] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState<QuoteApprovalStatus | null>(null);

  useEffect(() => {
    if (selectedCustomer && activeTab === "quotes") {
      const quoteRecord = isQuote(selectedCustomer) ? selectedCustomer : null;
      setEditingQuoteTotal(
        roundMoney(selectedCustomer.estimatedPrice || selectedCustomer.total || 45.9),
      );
      setEditingQuoteWeight(selectedCustomer.weight || 30);
      setEditingQuoteTime(selectedCustomer.printTime || "2h 30m");
      setEditingQuoteInfill(selectedCustomer.infill || 20);
      setEditingQuoteNotes(selectedCustomer.adminNotes || "");
      setEditingQuoteFileName(selectedCustomer.fileName || "");
      setEditingQuoteMaterial(selectedCustomer.materialId || "");
      const quantity = Math.max(1, Number(quoteRecord?.quantity) || 1);
      setEditingQuoteQuantity(quantity);
      const unitPrice = Number(quoteRecord?.unitPrice) || 0;
      setEditingQuoteUnitPrice(
        roundMoney(
          unitPrice > 0
            ? unitPrice
            : (selectedCustomer.total || selectedCustomer.estimatedPrice || 0) / quantity,
        ),
      );
      setEditingQuoteImageUrl(quoteRecord?.imageUrl || "");
      setEditingQuoteCustomerNotes(selectedCustomer.notes || "");
      setEditingQuoteCustomerName(selectedCustomer.userName || "");
      setEditingQuoteCustomerEmail(selectedCustomer.userEmail || "");
      setEditingQuoteValidUntil(quoteRecord?.validUntil || "");
      setEditingQuotePaymentTerms(quoteRecord?.paymentTerms || "");
      setEditingQuoteShowImage(quoteRecord?.showImageOnQuote !== false);
      setEditingQuoteProductSpec(
        quoteRecord?.productSpec ?? quoteRecord?.calcSnapshot?.productSpec ?? {},
      );
      setEditingQuoteShowProductSpec(quoteRecord?.showProductSpecOnQuote !== false);
      setEditingQuoteHighlightNotes(quoteRecord?.highlightCustomerNotes !== false);
      const matchedCustomer = customers.find(
        (c) =>
          (c.email &&
            selectedCustomer.userEmail &&
            c.email.toLowerCase() === selectedCustomer.userEmail.toLowerCase()) ||
          c.id === selectedCustomer.userId,
      );
      setEditingQuotePhone(matchedCustomer?.phone || selectedCustomer.phone || "");
    }
  }, [selectedCustomer, activeTab, customers]);

  useEffect(() => {
    if (!selectedCustomer) setApprovalStatus(null);
  }, [selectedCustomer]);

  const handleQuantityChange = useCallback(
    (quantity: number) => {
      const qty = Math.max(1, Math.floor(Number(quantity) || 1));
      setEditingQuoteQuantity(qty);
      setEditingQuoteTotal(roundMoney(editingQuoteUnitPrice * qty));
    },
    [editingQuoteUnitPrice],
  );

  const handleUnitPriceChange = useCallback(
    (unitPrice: number) => {
      const unit = Math.max(0, Number(unitPrice) || 0);
      setEditingQuoteUnitPrice(unit);
      setEditingQuoteTotal(roundMoney(unit * editingQuoteQuantity));
    },
    [editingQuoteQuantity],
  );

  const handleQuoteTotalChange = useCallback(
    (total: number) => {
      const value = Math.max(0, Number(total) || 0);
      setEditingQuoteTotal(value);
      setEditingQuoteUnitPrice(roundMoney(value / Math.max(1, editingQuoteQuantity)));
    },
    [editingQuoteQuantity],
  );

  const handleMarkQuoteSent = useCallback(
    async (q: Quote | Ticket) => {
      if (!isQuote(q)) return;
      if (q.status === "CONVERTED_TO_ORDER" || q.convertedOrderId) return;
      if (CLOSED_QUOTE_STATUSES.has(q.status || "")) return;
      try {
        await updateDoc(doc(db, "quotes", q.id), {
          status: "SENT_TO_CUSTOMER",
          updatedAt: serverTimestamp(),
        });
        if (selectedCustomer?.id === q.id) {
          setSelectedCustomer((prev) => (prev ? { ...prev, status: "SENT_TO_CUSTOMER" } : null));
        }
        await fetchData();
        toast.success("Orçamento marcado como enviado ao cliente.");
      } catch {
        toast.error("Não foi possível atualizar o status do orçamento.");
      }
    },
    [fetchData, selectedCustomer, setSelectedCustomer],
  );

  const handleWhatsAppQuote = useCallback(
    (
      q: Quote | Ticket,
      finalPrice: number,
      orderId?: string,
      phoneOverride?: string,
      _infillOverride?: number,
      _timeOverride?: string,
      _weightOverride?: number,
    ) => {
      const rawPhone = phoneOverride !== undefined ? phoneOverride : editingQuotePhone;
      const waPhone = normalizeBrazilWhatsApp(rawPhone);
      if (!waPhone) {
        toast.error("Preencha o celular do cliente.");
        return;
      }
      const quantity =
        "quantity" in q && Number(q.quantity) > 0
          ? Number(q.quantity)
          : Math.max(1, Number(editingQuoteQuantity) || 1);
      const projectName =
        selectedCustomer?.id === q.id && editingQuoteFileName ? editingQuoteFileName : q.fileName;
      const text = buildCommercialQuoteMessage({
        customerName: q.userName,
        projectName,
        quantity,
        total: finalPrice,
        orderId,
      });
      window.open(
        `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer",
      );
      if (
        !orderId &&
        isQuote(q) &&
        (!q.status || q.status === "PENDING" || q.status === "IN_REVIEW")
      ) {
        void (async () => {
          try {
            await updateDoc(doc(db, "quotes", q.id), {
              status: "SENT_TO_CUSTOMER",
              updatedAt: serverTimestamp(),
            });
            if (selectedCustomer?.id === q.id) {
              setSelectedCustomer((prev) =>
                prev ? { ...prev, status: "SENT_TO_CUSTOMER" } : null,
              );
            }
            await fetchData();
          } catch {
            // Não interrompe o envio via WhatsApp se a atualização de status falhar.
          }
        })();
      }
    },
    [
      editingQuotePhone,
      editingQuoteQuantity,
      editingQuoteFileName,
      selectedCustomer,
      setSelectedCustomer,
      fetchData,
    ],
  );

  const handleApproveQuote = useCallback(
    async (quote: Quote | Ticket, options?: QuoteApprovalOptions) => {
      if (isApprovingQuote) return;
      if (!isQuote(quote)) {
        toast.error("Este registro não é um orçamento válido para conversão.");
        return;
      }
      setIsApprovingQuote(true);
      try {
        // Relê o orçamento no Firestore para garantir idempotência entre abas.
        const quoteRef = doc(db, "quotes", quote.id);
        const liveSnap = await getDoc(quoteRef);
        if (!liveSnap.exists()) {
          toast.error("Orçamento não encontrado.");
          return;
        }
        const liveQuote = { id: liveSnap.id, ...liveSnap.data() } as Quote;
        if (liveQuote.status === "CONVERTED_TO_ORDER" || liveQuote.convertedOrderId) {
          toast.info("Este orçamento já foi convertido em pedido.");
          return;
        }
        if (CLOSED_QUOTE_STATUSES.has(liveQuote.status || "")) {
          toast.error("Orçamento encerrado não pode ser aprovado sem reabertura.");
          return;
        }

        const isSelected = selectedCustomer?.id === liveQuote.id;
        const finalPrice = roundMoney(
          isSelected ? editingQuoteTotal : Number(liveQuote.estimatedPrice || liveQuote.total || 0),
        );
        if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
          toast.error("Defina o valor final do orçamento antes de aprovar.");
          return;
        }

        const paymentMode = options?.paymentMode ?? "PENDING";
        let resolvedPaidAmount = 0;
        let resolvedPaymentStatus: "NOT_STARTED" | "PENDING" | "APPROVED" = "NOT_STARTED";
        let financialLabel = "A receber";

        if (paymentMode === "PAID") {
          resolvedPaidAmount = finalPrice;
          resolvedPaymentStatus = "APPROVED";
          financialLabel = "Pago";
        } else if (paymentMode === "PARTIAL") {
          const partial = roundMoney(Number(options?.paidAmount) || 0);
          if (!Number.isFinite(partial) || partial <= 0 || partial >= finalPrice) {
            toast.error("Informe uma entrada parcial válida (maior que zero e menor que o total).");
            return;
          }
          resolvedPaidAmount = partial;
          resolvedPaymentStatus = "PENDING";
          financialLabel = `Parcial (R$ ${partial.toFixed(2).replace(".", ",")})`;
        }

        const finalInfill = isSelected ? editingQuoteInfill : liveQuote.infill || 0;
        const finalTime = isSelected ? editingQuoteTime : liveQuote.printTime || "";
        const finalWeight = isSelected ? editingQuoteWeight : liveQuote.weight || 0;
        const finalNotes = isSelected ? editingQuoteNotes : liveQuote.adminNotes || "";
        const finalCustomerNotes = isSelected ? editingQuoteCustomerNotes : liveQuote.notes || "";
        const finalFileName = isSelected ? editingQuoteFileName : liveQuote.fileName || "";
        const finalMaterial = isSelected ? editingQuoteMaterial : liveQuote.materialId || "PLA Pro";
        const finalQuantity = Math.max(
          1,
          Math.floor(Number(isSelected ? editingQuoteQuantity : liveQuote.quantity) || 1),
        );
        const finalUnitPrice = roundMoney(finalPrice / finalQuantity);
        const finalCustomerName =
          (isSelected ? editingQuoteCustomerName.trim() : "") || liveQuote.userName || "Cliente";
        const finalCustomerEmail =
          (isSelected ? editingQuoteCustomerEmail.trim() : "") || liveQuote.userEmail || "";
        const finalPaymentTerms =
          options?.paymentTerms !== undefined
            ? options.paymentTerms.trim()
            : isSelected
              ? editingQuotePaymentTerms.trim()
              : liveQuote.paymentTerms || "";
        const finalValidUntil = isSelected ? editingQuoteValidUntil : liveQuote.validUntil || "";
        const finalShowImage = isSelected
          ? editingQuoteShowImage
          : liveQuote.showImageOnQuote !== false;
        const finalShowProductSpec = isSelected
          ? editingQuoteShowProductSpec
          : liveQuote.showProductSpecOnQuote !== false;
        const finalHighlightNotes = isSelected
          ? editingQuoteHighlightNotes
          : liveQuote.highlightCustomerNotes !== false;
        const finalProductSpec = sanitizeProductSpec(
          isSelected
            ? editingQuoteProductSpec
            : (liveQuote.productSpec ?? liveQuote.calcSnapshot?.productSpec),
        );

        const matchedCustomer = customers.find(
          (c) =>
            (c.email &&
              finalCustomerEmail &&
              c.email.toLowerCase() === finalCustomerEmail.toLowerCase()) ||
            c.id === liveQuote.customerId ||
            c.id === liveQuote.userId,
        );
        const finalPhone = isSelected
          ? editingQuotePhone
          : matchedCustomer?.phone || liveQuote.phone || "";
        const finalPhoneClean = finalPhone.replace(/\D/g, "");
        const finalImage = (isSelected ? editingQuoteImageUrl : liveQuote.imageUrl) || "";

        // Nunca grava o UID do admin logado como comprador do pedido.
        const currentAdminUid = auth.currentUser?.uid;
        const buyerUserId =
          liveQuote.source === "calculator" ||
          !liveQuote.userId ||
          liveQuote.userId === currentAdminUid
            ? "guest"
            : liveQuote.userId;

        const orderItems = liveQuote.items?.length
          ? liveQuote.items.map((item, index) =>
              index === 0 && !item.image && finalImage ? { ...item, image: finalImage } : item,
            )
          : [
              {
                name: finalFileName || "Impressão Personalizada",
                quantity: finalQuantity,
                price: finalUnitPrice,
                // Orçamento sem foto vira pedido sem foto: placeholder neutro na UI.
                image: finalImage,
                options: {
                  material: finalMaterial,
                  infill: finalInfill,
                  printTime: finalTime,
                  weight: finalWeight,
                  adminNotes: finalNotes,
                },
              },
            ];

        const orderRef = doc(collection(db, "orders"));
        const logRef = doc(collection(db, "logs"));
        const batch = writeBatch(db);
        const orderPayload = {
          userId: buyerUserId,
          userEmail: finalCustomerEmail,
          userName: finalCustomerName,
          phone: finalPhoneClean,
          customerId: liveQuote.customerId || matchedCustomer?.id || null,
          items: orderItems,
          materialUsages: liveQuote.materialUsages || [],
          ...(liveQuote.calculationProject
            ? { calculationProject: liveQuote.calculationProject }
            : {}),
          ...(liveQuote.calcSnapshot ? { calcSnapshot: liveQuote.calcSnapshot } : {}),
          ...(Number.isFinite(liveQuote.costTotal)
            ? { costTotalPlanned: liveQuote.costTotal }
            : {}),
          ...(liveQuote.priceTier ? { priceTier: liveQuote.priceTier } : {}),
          ...(liveQuote.printerId ? { printerId: liveQuote.printerId } : {}),
          ...(liveQuote.printerName ? { printerName: liveQuote.printerName } : {}),
          ...(liveQuote.documentNumber ? { documentNumber: liveQuote.documentNumber } : {}),
          ...(finalProductSpec ? { productSpec: finalProductSpec } : {}),
          ...(finalPaymentTerms ? { paymentTerms: finalPaymentTerms } : {}),
          ...(finalValidUntil ? { validUntil: finalValidUntil } : {}),
          ...(finalCustomerNotes ? { notes: finalCustomerNotes } : {}),
          source: "quote",
          total: finalPrice,
          status: "PENDING_PAYMENT" as const,
          paymentStatus: resolvedPaymentStatus,
          paidAmount: resolvedPaidAmount,
          ...(paymentMode === "PAID" ? { paidAt: serverTimestamp() } : {}),
          paymentProvider: "manual",
          quoteId: liveQuote.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        batch.set(orderRef, orderPayload);

        batch.update(quoteRef, {
          status: "CONVERTED_TO_ORDER",
          convertedOrderId: orderRef.id,
          total: finalPrice,
          unitPrice: finalUnitPrice,
          quantity: finalQuantity,
          printTime: finalTime,
          weight: finalWeight,
          infill: finalInfill,
          adminNotes: finalNotes,
          userName: finalCustomerName,
          userEmail: finalCustomerEmail,
          phone: finalPhoneClean,
          notes: finalCustomerNotes,
          paymentTerms: finalPaymentTerms,
          validUntil: finalValidUntil,
          showImageOnQuote: finalShowImage,
          showProductSpecOnQuote: finalShowProductSpec,
          highlightCustomerNotes: finalHighlightNotes,
          updatedAt: serverTimestamp(),
        });

        batch.set(logRef, {
          action: "TRANSFORM_QUOTE_TO_ORDER",
          details: `Orçamento de ${finalCustomerName} convertido em pedido #${orderRef.id} (${financialLabel}${options?.releaseToQueue ? " · liberar fila" : ""})`,
          adminId: currentAdminUid || null,
          userEmail: finalCustomerEmail,
          quoteId: liveQuote.id,
          orderId: orderRef.id,
          createdAt: serverTimestamp(),
        });

        await batch.commit();

        let productionLabel = "Aguard. liberação";
        if (options?.releaseToQueue) {
          try {
            await transitionOrderStatus(
              {
                ...orderPayload,
                id: orderRef.id,
                createdAt: undefined,
                updatedAt: undefined,
                paidAt: undefined,
              } as Order,
              "QUEUE",
            );
            productionLabel = "Na fila de produção";
            toast.success("Orçamento aprovado! Pedido criado na fila de produção.");
          } catch (err) {
            if (err instanceof InsufficientInventoryError) {
              productionLabel = "Aguard. liberação (estoque insuficiente)";
              toast.warning(
                "Pedido criado em Aguard. liberação (filamento insuficiente para a fila).",
                { description: err.shortages.join("; ") },
              );
            } else {
              productionLabel = "Aguard. liberação";
              toast.warning("Pedido criado, mas não foi possível liberar para a fila agora.");
            }
          }
        } else {
          toast.success(`Orçamento aprovado! Pedido criado (${financialLabel}).`);
        }

        setApprovalStatus({
          success: true,
          orderId: orderRef.id,
          finalPrice,
          finalInfill,
          finalTime,
          finalWeight,
          finalPhone: finalPhoneClean,
          finalNotes,
          productionLabel,
          financialLabel,
          financialState: paymentMode,
        });
        await fetchData();
      } catch {
        toast.error("Falha na conversão do orçamento.");
      } finally {
        setIsApprovingQuote(false);
      }
    },
    [
      isApprovingQuote,
      selectedCustomer,
      editingQuoteTotal,
      editingQuoteInfill,
      editingQuoteTime,
      editingQuoteWeight,
      editingQuoteNotes,
      editingQuotePhone,
      editingQuoteFileName,
      editingQuoteMaterial,
      editingQuoteQuantity,
      editingQuoteImageUrl,
      editingQuoteCustomerName,
      editingQuoteCustomerEmail,
      editingQuoteCustomerNotes,
      editingQuotePaymentTerms,
      editingQuoteValidUntil,
      editingQuoteShowImage,
      editingQuoteProductSpec,
      editingQuoteShowProductSpec,
      editingQuoteHighlightNotes,
      customers,
      fetchData,
    ],
  );

  const handleSaveQuoteSpecifications = useCallback(
    async (quote: Quote | Ticket) => {
      try {
        const phoneClean = editingQuotePhone.replace(/\D/g, "");
        const quantity = Math.max(1, Math.floor(Number(editingQuoteQuantity) || 1));
        const unitPrice = Math.max(0, Number(editingQuoteUnitPrice) || 0);
        const trimmedImage = editingQuoteImageUrl.trim();
        const imagePayload = trimmedImage !== "" ? { imageUrl: trimmedImage } : {};
        // Ficha vazia apaga o campo, para o PDF não guardar um bloco em branco.
        const productSpec = sanitizeProductSpec(editingQuoteProductSpec);
        await updateDoc(doc(db, "quotes", quote.id), {
          fileName: editingQuoteFileName.trim() || "Peça personalizada",
          materialId: editingQuoteMaterial.trim() || "PLA Pro",
          quantity,
          unitPrice,
          total: editingQuoteTotal,
          infill: editingQuoteInfill,
          printTime: editingQuoteTime,
          weight: editingQuoteWeight,
          adminNotes: editingQuoteNotes,
          notes: editingQuoteCustomerNotes,
          userName: editingQuoteCustomerName.trim() || "Cliente",
          userEmail: editingQuoteCustomerEmail.trim(),
          validUntil: editingQuoteValidUntil,
          paymentTerms: editingQuotePaymentTerms.trim(),
          showImageOnQuote: editingQuoteShowImage,
          showProductSpecOnQuote: editingQuoteShowProductSpec,
          highlightCustomerNotes: editingQuoteHighlightNotes,
          productSpec: productSpec ?? deleteField(),
          phone: phoneClean,
          ...imagePayload,
          ...(isQuote(quote) && quote.calcSnapshot ? { calcSnapshotStale: true } : {}),
          updatedAt: serverTimestamp(),
        });
        if (trimmedImage === "") {
          await updateDoc(doc(db, "quotes", quote.id), { imageUrl: deleteField() });
        }

        const isQuoteRecord = isQuote(quote);
        const convertedOrderId = isQuoteRecord ? quote.convertedOrderId : undefined;
        if (convertedOrderId) {
          const orderSnap = await getDoc(doc(db, "orders", convertedOrderId));
          if (orderSnap.exists()) {
            const orderData = orderSnap.data();
            // Não muta silenciosamente pedidos já pagos ou em produção/entregues.
            const canSyncOrder =
              orderData?.status === "PENDING_PAYMENT" &&
              orderData?.paymentStatus !== "APPROVED" &&
              !orderData?.paidAt;
            if (canSyncOrder) {
              const currentItems: Array<Record<string, unknown>> = Array.isArray(orderData?.items)
                ? orderData.items
                : [];
              const items =
                currentItems.length === 1
                  ? currentItems.map((item) => ({
                      ...item,
                      name: editingQuoteFileName.trim() || item.name,
                      quantity,
                      price: roundMoney(
                        unitPrice > 0 ? unitPrice : editingQuoteTotal / Math.max(1, quantity),
                      ),
                      ...(trimmedImage ? { image: trimmedImage } : {}),
                      options: {
                        ...((item.options as Record<string, unknown>) || {}),
                        material: editingQuoteMaterial.trim() || "PLA Pro",
                        infill: editingQuoteInfill,
                        printTime: editingQuoteTime,
                        weight: editingQuoteWeight,
                        adminNotes: editingQuoteNotes,
                      },
                    }))
                  : currentItems;
              await updateDoc(doc(db, "orders", convertedOrderId), {
                total: editingQuoteTotal,
                items,
                userName: editingQuoteCustomerName.trim() || "Cliente",
                userEmail: editingQuoteCustomerEmail.trim(),
                phone: phoneClean,
                paymentTerms: editingQuotePaymentTerms.trim(),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        setSelectedCustomer((prev) =>
          prev
            ? {
                ...prev,
                fileName: editingQuoteFileName.trim() || "Peça personalizada",
                materialId: editingQuoteMaterial.trim() || "PLA Pro",
                quantity,
                unitPrice,
                total: editingQuoteTotal,
                infill: editingQuoteInfill,
                printTime: editingQuoteTime,
                weight: editingQuoteWeight,
                adminNotes: editingQuoteNotes,
                notes: editingQuoteCustomerNotes,
                userName: editingQuoteCustomerName.trim() || "Cliente",
                userEmail: editingQuoteCustomerEmail.trim(),
                validUntil: editingQuoteValidUntil,
                paymentTerms: editingQuotePaymentTerms.trim(),
                showImageOnQuote: editingQuoteShowImage,
                showProductSpecOnQuote: editingQuoteShowProductSpec,
                highlightCustomerNotes: editingQuoteHighlightNotes,
                productSpec,
                imageUrl: trimmedImage || undefined,
                phone: phoneClean,
                ...(isQuote(prev) && prev.calcSnapshot ? { calcSnapshotStale: true } : {}),
              }
            : null,
        );
        await fetchData();
        toast.success("Especificações do orçamento salvas!");
      } catch {
        toast.error("Falha ao salvar especificações.");
      }
    },
    [
      editingQuoteTotal,
      editingQuoteInfill,
      editingQuoteTime,
      editingQuoteWeight,
      editingQuoteNotes,
      editingQuotePhone,
      editingQuoteFileName,
      editingQuoteMaterial,
      editingQuoteQuantity,
      editingQuoteUnitPrice,
      editingQuoteImageUrl,
      editingQuoteCustomerNotes,
      editingQuoteCustomerName,
      editingQuoteCustomerEmail,
      editingQuoteValidUntil,
      editingQuotePaymentTerms,
      editingQuoteShowImage,
      editingQuoteProductSpec,
      editingQuoteShowProductSpec,
      editingQuoteHighlightNotes,
      setSelectedCustomer,
      fetchData,
    ],
  );

  return {
    editingQuoteTotal,
    setEditingQuoteTotal,
    editingQuoteWeight,
    setEditingQuoteWeight,
    editingQuoteTime,
    setEditingQuoteTime,
    editingQuoteInfill,
    setEditingQuoteInfill,
    editingQuotePhone,
    setEditingQuotePhone,
    editingQuoteNotes,
    setEditingQuoteNotes,
    editingQuoteFileName,
    setEditingQuoteFileName,
    editingQuoteMaterial,
    setEditingQuoteMaterial,
    editingQuoteQuantity,
    editingQuoteUnitPrice,
    setEditingQuoteUnitPrice,
    editingQuoteImageUrl,
    setEditingQuoteImageUrl,
    editingQuoteCustomerNotes,
    setEditingQuoteCustomerNotes,
    editingQuoteCustomerName,
    setEditingQuoteCustomerName,
    editingQuoteCustomerEmail,
    setEditingQuoteCustomerEmail,
    editingQuoteValidUntil,
    setEditingQuoteValidUntil,
    editingQuotePaymentTerms,
    setEditingQuotePaymentTerms,
    editingQuoteShowImage,
    setEditingQuoteShowImage,
    editingQuoteProductSpec,
    setEditingQuoteProductSpec,
    editingQuoteShowProductSpec,
    setEditingQuoteShowProductSpec,
    editingQuoteHighlightNotes,
    setEditingQuoteHighlightNotes,
    handleQuantityChange,
    handleUnitPriceChange,
    handleQuoteTotalChange,
    isCalcAssistantOpen,
    setIsCalcAssistantOpen,
    isApprovingQuote,
    approvalStatus,
    setApprovalStatus,
    handleWhatsAppQuote,
    handleMarkQuoteSent,
    handleApproveQuote,
    handleSaveQuoteSpecifications,
  };
}
