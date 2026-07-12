import { NextRequest, NextResponse } from "next/server";
import { verifyChapaTransaction } from "@/lib/chapa/client";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const txRef = req.nextUrl.searchParams.get("tx_ref");

  if (!txRef) {
    return NextResponse.json({ message: "tx_ref is required" }, { status: 400 });
  }

  try {
    const result = await verifyChapaTransaction(txRef);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Chapa verify failed:", err);
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to verify Chapa transaction" },
      { status: 502 }
    );
  }
}
