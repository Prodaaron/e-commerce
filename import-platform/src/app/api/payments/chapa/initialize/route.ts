import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { initializeChapaTransaction } from "@/lib/chapa/client";

export const runtime = "nodejs";

interface InitializeRequestBody {
  orderId: string;
  amount: number;
  customerEmail: string;
  customerFirstName: string;
  customerLastName: string;
  customerPhone?: string;
}

export async function POST(req: NextRequest) {
  let body: InitializeRequestBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
  }

  const { orderId, amount, customerEmail, customerFirstName, customerLastName, customerPhone } =
    body;

  if (!orderId || !amount || amount <= 0 || !customerEmail) {
    return NextResponse.json(
      { message: "orderId, amount, and customerEmail are required" },
      { status: 400 }
    );
  }

  // Unique per attempt (not just per order) so a customer can retry
  // after a failed/abandoned Chapa session without a tx_ref collision.
  const txRef = `arosa-${orderId}-${randomUUID()}`;

  const origin = req.nextUrl.origin;
  // Chapa redirects the browser here after payment either way
  // (success or failure) -- the order page reads chapa_tx_ref from
  // the query string and calls the verify route itself. There's no
  // separate webhook receiver in this v1; callback_url is pointed at
  // the same page as a harmless no-op if Chapa also tries to hit it
  // server-side (a page route just returns 405 for that, which we
  // don't depend on).
  const returnUrl = `${origin}/orders/${orderId}?chapa_tx_ref=${txRef}`;

  try {
    const { checkoutUrl } = await initializeChapaTransaction({
      amount,
      email: customerEmail,
      firstName: customerFirstName || "Customer",
      lastName: customerLastName || "Arosa",
      phoneNumber: customerPhone,
      txRef,
      callbackUrl: returnUrl,
      returnUrl,
    });

    return NextResponse.json({ checkoutUrl, txRef });
  } catch (err) {
    console.error("Chapa initialize failed:", err);
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to start Chapa payment" },
      { status: 502 }
    );
  }
}
