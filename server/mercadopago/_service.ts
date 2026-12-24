// Serviço de pagamento para backend
// Centraliza a lógica de negócio de pagamentos

import { getAdminDb } from "../firebaseAdmin.js";
import { omitUndefined } from "../_firestoreData.js";
import type { ErrorCode } from "../../shared/errors/catalog.js";
import {
  decidePaymentAttempt,
  resolvePixExpirationMinutes,
  type PaymentAttemptDecision,
  type StoredPaymentAttempt,
} from "../../shared/payments/pixAttempt.js";
import { resolvePaymentTransition } from "../../shared/payments/paymentStateMachine.js";
import type { PaymentStatus } from "../../shared/payments/contracts.js";
import type { RequestContext } from "../_observability/context.js";
import { createPayment, getPaymentStatus, MercadoPagoApiError } from "./_client.js";
import { mapMercadoPagoStatus, mapMercadoPagoPaymentMethod } from "./_types.js";

const ORDER_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// Interface para criação de pagamento
export interface CreatePaymentRequest {
  orderId: string;
  paymentMethod: "pix";
  userId: string;
  /** E-mail obtido de uma claim `email_verified` do token, nunca do pedido. */
  verifiedPayerEmail?: string;
  context?: RequestContext;
}

// Interface para resultado do pagamento
export interface CreatePaymentResult {
  success: boolean;
  paymentId?: string;
  status?: string;
  statusDetail?: string;
  qrCodeBase64?: string;
  qrCodeUrl?: string;
  pixCode?: string;
  expiresAt?: string;
  attemptNumber?: number;
  errorCode?: ErrorCode;
  error?: string;
  errorDetails?: Record<string, unknown>;
}

/** Timestamp do Firestore, Date ou ausente — tudo vira Date ou nada. */
function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const timestamp = value as { toDate?: () => Date };
  return typeof timestamp.toDate === "function" ? timestamp.toDate() : null;
}

type AttemptReservation =
  | { ok: false; errorCode: ErrorCode; error: string }
  | { ok: true; action: "reuse_stored"; payment: CreatePaymentResult }
  | {
      ok: true;
      action: "create" | "resume_provider";
      decision: Extract<PaymentAttemptDecision, { expiresAt: Date }>;
      amount: number;
      payerEmail?: string;
    };

function fail(errorCode: ErrorCode, error: string): AttemptReservation {
  return { ok: false, errorCode, error };
}

// Processar pagamento
export async function processPayment(request: CreatePaymentRequest): Promise<CreatePaymentResult> {
  const { orderId, paymentMethod, userId, verifiedPayerEmail } = request;

  if (!ORDER_ID_RE.test(orderId)) {
    return {
      success: false,
      errorCode: "INVALID_REQUEST",
      error: "orderId inválido",
    };
  }

  // Verificar se Admin SDK está configurado
  const adminDb = getAdminDb();
  if (!adminDb) {
    return {
      success: false,
      errorCode: "PAYMENT_CONFIGURATION_ERROR",
      error: "Admin SDK não configurado",
    };
  }

  const expirationMinutes = resolvePixExpirationMinutes(process.env.PIX_EXPIRATION_MINUTES);
  const now = new Date();
  const orderRef = adminDb.collection("orders").doc(orderId);

  // A validação e a reserva da tentativa acontecem na mesma transação: dois
  // cliques simultâneos são serializados e produzem uma única cobrança.
  const reservation = await adminDb.runTransaction<AttemptReservation>(async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    if (!orderSnapshot.exists) return fail("ORDER_NOT_FOUND", "Pedido não encontrado");

    const order = orderSnapshot.data()!;

    const amount = Number(order.total);
    if (!Number.isFinite(amount) || amount <= 0) {
      return fail("INVALID_ORDER_TOTAL", "O pedido possui um valor inválido");
    }
    if (order.userId !== userId) {
      return fail("FORBIDDEN", "Usuário não tem permissão para pagar este pedido");
    }
    if (order.status === "PAID" || order.paymentStatus === "APPROVED") {
      return fail("ORDER_ALREADY_PAID", "Pedido já foi pago");
    }
    if (order.status === "CANCELED") {
      return fail("ORDER_CANCELED", "Pedido foi cancelado");
    }

    const attemptRef = order.paymentAttemptId
      ? adminDb.collection("paymentAttempts").doc(order.paymentAttemptId)
      : null;
    const attemptSnapshot = attemptRef ? await transaction.get(attemptRef) : null;
    const stored = attemptSnapshot?.exists ? attemptSnapshot.data()! : null;

    const currentAttempt: StoredPaymentAttempt | null = stored
      ? {
          attemptNumber: Number(stored.attemptNumber ?? order.paymentAttemptNumber ?? 1),
          status: stored.status,
          // `expirationDate` cobre tentativas criadas antes desta política.
          expiresAt: toDate(stored.expiresAt ?? stored.expirationDate),
          paymentId: stored.paymentId,
          pixCode: stored.pixCode,
        }
      : null;

    const decision = decidePaymentAttempt({ orderId, currentAttempt, now, expirationMinutes });

    // Reutiliza a cobrança vigente. Isso evita criar vários Pix quando a pessoa
    // clica novamente, atualiza a página ou sofre uma falha temporária de rede.
    if (decision.action === "reuse_stored") {
      // `reuse_stored` só é decidido a partir de uma tentativa já gravada.
      const previous = stored as FirebaseFirestore.DocumentData;
      return {
        ok: true,
        action: "reuse_stored",
        payment: {
          success: true,
          paymentId: previous.paymentId,
          status: previous.paymentProviderStatus,
          statusDetail: previous.paymentStatusDetail,
          qrCodeBase64: previous.qrCodeBase64,
          qrCodeUrl: previous.qrCodeUrl,
          pixCode: previous.pixCode,
          expiresAt: currentAttempt?.expiresAt?.toISOString(),
          attemptNumber: decision.attemptNumber,
        },
      };
    }

    if (decision.action === "create") {
      // A reserva grava a tentativa antes da chamada externa; se a criação
      // falhar, a próxima requisição retoma esta mesma chave em vez de abrir
      // uma cobrança paralela.
      transaction.set(
        adminDb.collection("paymentAttempts").doc(decision.attemptId),
        omitUndefined({
          id: decision.attemptId,
          orderId,
          attemptNumber: decision.attemptNumber,
          paymentProvider: "mercadopago",
          idempotencyKey: decision.idempotencyKey,
          status: "PROCESSING",
          amount,
          currency: "BRL",
          expiresAt: decision.expiresAt,
          createdAt: now,
          updatedAt: now,
        }),
      );
      transaction.update(orderRef, {
        paymentProvider: "mercadopago",
        paymentStatus: "PROCESSING",
        paymentAttemptId: decision.attemptId,
        paymentAttemptNumber: decision.attemptNumber,
        idempotencyKey: decision.idempotencyKey,
        paymentExpiresAt: decision.expiresAt,
        paymentUpdatedAt: now,
      });
    }

    return {
      ok: true,
      action: decision.action,
      decision,
      amount,
      // Pedidos legados podem conter um e-mail que veio do cliente. O provedor
      // recebe somente a identidade verificada na requisição atual.
      payerEmail: verifiedPayerEmail,
    };
  });

  if (!reservation.ok) {
    return { success: false, errorCode: reservation.errorCode, error: reservation.error };
  }
  if (reservation.action === "reuse_stored") {
    return reservation.payment;
  }

  const { decision, amount, payerEmail } = reservation;

  try {
    // Criar pagamento no Mercado Pago
    const result = await createPayment({
      orderId,
      amount,
      currency: "BRL",
      description: `Pedido #${orderId.slice(0, 8).toUpperCase()}`,
      paymentMethod,
      idempotencyKey: decision.idempotencyKey,
      expiresAt: decision.expiresAt,
      email: payerEmail,
      context: request.context,
    });

    const paymentStatus = mapMercadoPagoStatus(result.status);
    const mappedPaymentMethod = mapMercadoPagoPaymentMethod(
      result.paymentMethodId || paymentMethod,
    );
    // O provedor confirma o vencimento; se ele omitir, vale o que enviamos.
    const expiresAt = result.expiresAt ? new Date(result.expiresAt) : decision.expiresAt;
    const attemptRef = adminDb.collection("paymentAttempts").doc(decision.attemptId);

    // Persiste em transação para nunca sobrescrever um `APPROVED` já gravado
    // por um webhook que chegou antes do retorno desta chamada HTTP.
    await adminDb.runTransaction(async (transaction) => {
      const [liveOrderSnap, liveAttemptSnap] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(attemptRef),
      ]);
      const liveAttemptStatus = (liveAttemptSnap.data()?.status as PaymentStatus) ?? "NOT_STARTED";
      const attemptTransition = resolvePaymentTransition(liveAttemptStatus, paymentStatus);

      transaction.set(
        attemptRef,
        omitUndefined({
          id: decision.attemptId,
          orderId,
          attemptNumber: decision.attemptNumber,
          paymentId: result.paymentId,
          paymentProvider: "mercadopago",
          paymentProviderStatus: attemptTransition.accepted
            ? result.status
            : liveAttemptSnap.data()?.paymentProviderStatus,
          paymentStatusDetail: attemptTransition.accepted
            ? result.statusDetail
            : liveAttemptSnap.data()?.paymentStatusDetail,
          paymentMethod: mappedPaymentMethod,
          idempotencyKey: decision.idempotencyKey,
          status: attemptTransition.accepted ? paymentStatus : liveAttemptStatus,
          amount,
          currency: "BRL",
          createdAt: now,
          updatedAt: new Date(),
          qrCodeBase64: result.qrCodeBase64,
          qrCodeUrl: result.qrCodeUrl,
          pixCode: result.pixCode,
          expiresAt,
        }),
        { merge: true },
      );

      if (liveOrderSnap.exists) {
        const liveOrder = liveOrderSnap.data()!;
        const liveOrderStatus = (liveOrder.paymentStatus as PaymentStatus) ?? "NOT_STARTED";
        const orderTransition = resolvePaymentTransition(liveOrderStatus, paymentStatus);
        if (orderTransition.accepted || liveOrder.paymentAttemptId === decision.attemptId) {
          transaction.update(
            orderRef,
            omitUndefined({
              ...(orderTransition.accepted
                ? {
                    paymentStatus,
                    paymentProviderStatus: result.status,
                    paymentProviderStatusDetail: result.statusDetail,
                    paymentId: result.paymentId,
                    paymentMethod: mappedPaymentMethod,
                  }
                : {}),
              paymentProvider: "mercadopago",
              paymentAttemptId: decision.attemptId,
              paymentAttemptNumber: decision.attemptNumber,
              idempotencyKey: decision.idempotencyKey,
              paymentExpiresAt: expiresAt,
              paymentUpdatedAt: new Date(),
            }),
          );
        }
      }
    });

    return {
      success: true,
      paymentId: result.paymentId,
      status: result.status,
      statusDetail: result.statusDetail,
      qrCodeBase64: result.qrCodeBase64,
      qrCodeUrl: result.qrCodeUrl,
      pixCode: result.pixCode,
      expiresAt: expiresAt.toISOString(),
      attemptNumber: decision.attemptNumber,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao processar pagamento";
    const isPermanentClientError =
      error instanceof MercadoPagoApiError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 429;
    if (isPermanentClientError) {
      // Libera o pedido de `PROCESSING` em erro 4xx não-retentável para não
      // travar o cliente por 30 minutos reutilizando uma tentativa inválida.
      const attemptRef = adminDb.collection("paymentAttempts").doc(decision.attemptId);
      const failedAt = new Date();
      try {
        await adminDb.runTransaction(async (transaction) => {
          const liveOrderSnap = await transaction.get(orderRef);
          transaction.set(
            attemptRef,
            {
              status: "REJECTED",
              lastError: message.slice(0, 300),
              updatedAt: failedAt,
            },
            { merge: true },
          );
          const liveOrder = liveOrderSnap.data();
          if (
            liveOrder &&
            liveOrder.paymentAttemptId === decision.attemptId &&
            liveOrder.paymentStatus === "PROCESSING"
          ) {
            transaction.update(orderRef, {
              paymentStatus: "REJECTED",
              paymentUpdatedAt: failedAt,
            });
          }
        });
      } catch {
        /* mantém resposta de erro original */
      }
    }
    const errorCode: ErrorCode =
      error instanceof MercadoPagoApiError ? "PAYMENT_PROVIDER_ERROR" : "PAYMENT_PROCESSING_FAILED";
    return {
      success: false,
      errorCode,
      error: message,
      errorDetails: {
        providerStatus: error instanceof MercadoPagoApiError ? error.status : undefined,
      },
    };
  }
}

// Verificar idempotência (verificar se pagamento já existe)
// Consultar status do pagamento
export async function getPaymentStatusById(
  paymentId: string,
  context?: RequestContext,
): Promise<{
  id: string;
  status: string;
  statusDetail: string;
  transactionAmount: number;
  currencyId: string;
  paymentMethodId: string;
  dateCreated: string;
  dateApproved?: string;
  externalReference?: string;
}> {
  return getPaymentStatus(paymentId, context);
}
