// SERVER-ONLY. Do not import this from a "use client" component --
// it reads CHAPA_SECRET_KEY, which must never reach the browser
// bundle. It's only ever called from src/app/api/payments/chapa/*
// route handlers, which run server-side.

const CHAPA_BASE_URL = "https://api.chapa.co/v1";

export function getChapaSecretKey(): string {
  const key = process.env.CHAPA_SECRET_KEY;

  if (!key) {
    throw new Error(
      "Chapa is not configured: CHAPA_SECRET_KEY is not set. Get this from your Chapa dashboard (Settings > API) and add it as a server-side environment variable -- never NEXT_PUBLIC_-prefixed."
    );
  }

  return key;
}

export function isChapaConfigured(): boolean {
  return Boolean(process.env.CHAPA_SECRET_KEY);
}

interface InitializeParams {
  amount: number;
  currency?: string; // defaults to ETB
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string; // must be 09xxxxxxxx or 07xxxxxxxx if provided
  txRef: string;
  callbackUrl: string;
  returnUrl: string;
}

interface ChapaInitializeResponse {
  message: string;
  status: string; // "success" | "failed"
  data?: {
    checkout_url: string;
  };
}

export async function initializeChapaTransaction(
  params: InitializeParams
): Promise<{ checkoutUrl: string }> {
  const secretKey = getChapaSecretKey();

  const response = await fetch(`${CHAPA_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amount,
      currency: params.currency || "ETB",
      email: params.email,
      first_name: params.firstName,
      last_name: params.lastName,
      ...(params.phoneNumber ? { phone_number: params.phoneNumber } : {}),
      tx_ref: params.txRef,
      callback_url: params.callbackUrl,
      return_url: params.returnUrl,
      customization: {
        title: "Arosa",
        description: "Order payment",
      },
    }),
  });

  const json: ChapaInitializeResponse = await response.json();

  if (!response.ok || json.status !== "success" || !json.data?.checkout_url) {
    throw new Error(json.message || "Failed to initialize Chapa transaction");
  }

  return { checkoutUrl: json.data.checkout_url };
}

interface ChapaVerifyResponseData {
  status: string; // "success" | "failed" | "pending" etc.
  tx_ref: string;
  amount: string | number;
  currency: string;
  reference?: string; // Chapa's own transaction id
}

interface ChapaVerifyResponse {
  message: string;
  status: string;
  data?: ChapaVerifyResponseData;
}

export interface ChapaVerifyResult {
  success: boolean;
  status: string;
  txRef: string;
  amount: number;
  currency: string;
  chapaTransactionId?: string;
}

export async function verifyChapaTransaction(
  txRef: string
): Promise<ChapaVerifyResult> {
  const secretKey = getChapaSecretKey();

  const response = await fetch(
    `${CHAPA_BASE_URL}/transaction/verify/${encodeURIComponent(txRef)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const json: ChapaVerifyResponse = await response.json();

  if (!response.ok || !json.data) {
    throw new Error(json.message || "Failed to verify Chapa transaction");
  }

  return {
    success: json.data.status === "success",
    status: json.data.status,
    txRef: json.data.tx_ref,
    amount: Number(json.data.amount),
    currency: json.data.currency,
    chapaTransactionId: json.data.reference,
  };
}
