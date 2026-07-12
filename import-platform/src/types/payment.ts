export type PaymentStatus =
  | "pending"
  | "verified"
  | "rejected";

// The two ways a customer can pay. "chapa" covers Telebirr, CBE Birr,
// cards, and other wallets too -- they're all selectable inside
// Chapa's own hosted checkout, so this app only integrates with
// Chapa directly rather than each wallet/bank separately.
export type PaymentMethod = "screenshot" | "chapa";

export type PaymentProofProvider =
  | "imagekit"
  | "google_drive"
  | "cloudflare_r2"
  | "firebase_storage"
  | "local_archive"
  | "external";

export interface PaymentProofStorageRef {
  provider: PaymentProofProvider;

  url?: string;

  fileId?: string;
  path?: string;
  bucket?: string;

  originalFileName?: string;
  mimeType?: string;
  size?: number;

  archived?: boolean;
  archivedAt?: Date;

  uploadedAt: Date;
}

// Chapa's own record of the transaction, captured after a
// verify-on-return check (see lib/chapa/client.ts). This is
// DISPLAY/AUDIT metadata for the admin reviewing the payment -- it is
// NOT treated as authoritative proof of payment on its own, since the
// Firestore write that carries it still goes through the normal
// client-authenticated path and could in principle be spoofed by a
// sufficiently malicious client. An admin still does the final verify
// action (now much faster, since Chapa's own confirmation is right
// there), same trust model as the screenshot flow. Closing that gap
// completely needs a server-verified webhook write (Admin SDK), which
// is a deliberate v2 step, not done here.
export interface ChapaPaymentReference {
  txRef: string;
  chapaTransactionId?: string;
  status: string; // Chapa's raw status string from the verify response
  verifiedAt: Date;
}

export interface Payment {
  id: string;

  orderId: string;

  customerId: string;

  amount: number;

  method: PaymentMethod;

  // Present when method is "screenshot".
  proof?: PaymentProofStorageRef;
  proofImageUrl?: string;

  // Present when method is "chapa".
  gatewayRef?: ChapaPaymentReference;

  status: PaymentStatus;

  verifiedBy?: string;

  createdAt: Date;
  updatedAt: Date;
}