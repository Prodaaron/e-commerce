import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import {
  ChapaPaymentReference,
  Payment,
  PaymentProofStorageRef,
  PaymentStatus,
} from "@/types/payment";

interface CreatePaymentInput {
  orderId: string;
  customerId: string;
  amount: number;
  proof: PaymentProofStorageRef;
}

function buildPaymentProof(proof: PaymentProofStorageRef) {
  return {
    provider: proof.provider,
    uploadedAt: proof.uploadedAt,
    ...(proof.url ? { url: proof.url } : {}),
    ...(proof.fileId ? { fileId: proof.fileId } : {}),
    ...(proof.path ? { path: proof.path } : {}),
    ...(proof.bucket ? { bucket: proof.bucket } : {}),
    ...(proof.originalFileName
      ? { originalFileName: proof.originalFileName }
      : {}),
    ...(proof.mimeType ? { mimeType: proof.mimeType } : {}),
    ...(typeof proof.size === "number" ? { size: proof.size } : {}),
    ...(typeof proof.archived === "boolean"
      ? { archived: proof.archived }
      : {}),
    ...(proof.archivedAt ? { archivedAt: proof.archivedAt } : {}),
  };
}

export async function createPaymentProof({
  orderId,
  customerId,
  amount,
  proof,
}: CreatePaymentInput) {
  const paymentProof = buildPaymentProof(proof);

  const docRef = await addDoc(collection(db, "payments"), {
    orderId,
    customerId,
    amount,
    method: "screenshot",
    proof: paymentProof,
    ...(paymentProof.url ? { proofImageUrl: paymentProof.url } : {}),
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

interface CreateChapaPaymentInput {
  orderId: string;
  customerId: string;
  amount: number;
  gatewayRef: ChapaPaymentReference;
}

/**
 * Records a Chapa payment after a successful verify-on-return check
 * (see app/api/payments/chapa/verify + app/orders/[id]/page.tsx).
 * Still lands as status "pending" -- Chapa's own confirmation is
 * attached as gatewayRef for the admin to see, but the actual
 * Firestore write goes through the same client-authenticated path as
 * the screenshot flow, so it gets the same final admin review rather
 * than being treated as self-authoritative. See the comment on
 * ChapaPaymentReference in types/payment.ts for why.
 */
export async function createChapaPayment({
  orderId,
  customerId,
  amount,
  gatewayRef,
}: CreateChapaPaymentInput) {
  const docRef = await addDoc(collection(db, "payments"), {
    orderId,
    customerId,
    amount,
    method: "chapa",
    gatewayRef: {
      txRef: gatewayRef.txRef,
      status: gatewayRef.status,
      verifiedAt: gatewayRef.verifiedAt,
      ...(gatewayRef.chapaTransactionId
        ? { chapaTransactionId: gatewayRef.chapaTransactionId }
        : {}),
    },
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

function mapPaymentDoc(id: string, data: any): Payment {
  return {
    id,
    ...data,
    // Legacy docs (created before the method field existed) were
    // always screenshot-based -- default rather than leaving
    // undefined so every consumer can rely on it being set.
    method: data.method || "screenshot",
    proof:
      data.proof ||
      (data.proofImageUrl
        ? {
            provider: "external",
            url: data.proofImageUrl,
            uploadedAt: data.createdAt?.toDate?.() ?? new Date(),
          }
        : undefined),
    gatewayRef: data.gatewayRef
      ? {
          ...data.gatewayRef,
          verifiedAt: data.gatewayRef.verifiedAt?.toDate?.() ?? new Date(),
        }
      : undefined,
  } as Payment;
}

export async function getPaymentByOrderId(
  orderId: string,
  customerId?: string
): Promise<Payment | null> {
  const filters = [
    where("orderId", "==", orderId),
    ...(customerId ? [where("customerId", "==", customerId)] : []),
  ];

  const q = query(
    collection(db, "payments"),
    ...filters
  );

  const snapshot = await getDocs(q);

  if (snapshot.empty) return null;

  const doc = snapshot.docs[0];
  return mapPaymentDoc(doc.id, doc.data());
}

export async function getAllPayments(): Promise<Payment[]> {
  const q = query(
    collection(db, "payments"),
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => mapPaymentDoc(doc.id, doc.data()));
}

export async function updatePaymentStatus(
  paymentId: string,
  status: PaymentStatus,
  verifiedBy?: string
) {
  const ref = doc(db, "payments", paymentId);

  await updateDoc(ref, {
    status,
    ...(verifiedBy ? { verifiedBy } : {}),
    updatedAt: serverTimestamp(),
  });
}

export function getPaymentProofUrl(payment: Payment) {
  return payment.proof?.url || payment.proofImageUrl || "";
}

export function getPaymentProofProviderLabel(payment: Payment) {
  return payment.proof?.provider?.replaceAll("_", " ") || "external";
}