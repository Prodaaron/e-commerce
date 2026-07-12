"use client";

import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

import OrderTimeline from "@/components/orders/OrderTimeline";
import "@/styles/orders.css";
import ProtectedRoute from "@/components/common/ProtectedRoute";

import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/hooks/useAuth";
import { getOrderById } from "@/lib/firebase/getOrderById";
import {
  createChapaPayment,
  createPaymentProof,
  getPaymentByOrderId,
  getPaymentProofProviderLabel,
  getPaymentProofUrl,
} from "@/lib/firebase/payments";
import { getPaymentSettings } from "@/lib/firebase/settings";
import { uploadFileToImageKit } from "@/lib/imagekit/upload";
import { Order } from "@/types/order";
import { Payment, PaymentMethod } from "@/types/payment";

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [activeMethod, setActiveMethod] = useState<PaymentMethod>("screenshot");
  const [loading, setLoading] = useState(true);

  const [uploadingPayment, setUploadingPayment] = useState(false);
  const [startingChapa, setStartingChapa] = useState(false);
  const [verifyingChapa, setVerifyingChapa] = useState(false);
  const [chapaError, setChapaError] = useState("");

  // Guards against double-running the verify-on-return effect (e.g.
  // React strict mode double-invoke in dev, or the effect re-running
  // if order/searchParams identity changes before the URL is cleaned).
  const verifiedTxRef = useRef<string | null>(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const [data, paymentData, settings] = await Promise.all([
          getOrderById(id),
          getPaymentByOrderId(id),
          getPaymentSettings(),
        ]);

        setOrder(data);
        setPayment(paymentData);
        setActiveMethod(settings.activeMethod);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [id]);

  // Verify-on-return: Chapa redirects here with ?chapa_tx_ref=... after
  // the customer completes (or abandons) payment on its hosted page.
  useEffect(() => {
    const txRef = searchParams.get("chapa_tx_ref");
    const currentUser = auth.currentUser;

    if (!txRef || !order || !currentUser || payment) return;
    if (verifiedTxRef.current === txRef) return;

    verifiedTxRef.current = txRef;
    setVerifyingChapa(true);
    setChapaError("");

    (async () => {
      try {
        const res = await fetch(
          `/api/payments/chapa/verify?tx_ref=${encodeURIComponent(txRef)}`
        );
        const result = await res.json();

        if (!res.ok) {
          throw new Error(result.message || "Could not verify payment");
        }

        if (!result.success) {
          setChapaError(
            `Payment was not completed (status: ${result.status}). You can try again below.`
          );
          return;
        }

        const paymentId = await createChapaPayment({
          orderId: order.id,
          customerId: currentUser.uid,
          amount: result.amount,
          gatewayRef: {
            txRef: result.txRef,
            status: result.status,
            chapaTransactionId: result.chapaTransactionId,
            verifiedAt: new Date(),
          },
        });

        setPayment({
          id: paymentId,
          orderId: order.id,
          customerId: currentUser.uid,
          amount: result.amount,
          method: "chapa",
          gatewayRef: {
            txRef: result.txRef,
            status: result.status,
            chapaTransactionId: result.chapaTransactionId,
            verifiedAt: new Date(),
          },
          status: "pending",
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      } catch (err) {
        console.error("Chapa verify-on-return failed:", err);
        setChapaError(
          err instanceof Error ? err.message : "Could not verify payment"
        );
      } finally {
        setVerifyingChapa(false);
        // Drop the query param so a refresh doesn't re-trigger this.
        router.replace(`/orders/${id}`);
      }
    })();
  }, [searchParams, order, payment, id, router]);

  const handlePaymentUpload = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    const currentUser = auth.currentUser;

    if (!file || !order || !currentUser) return;

    setUploadingPayment(true);

    try {
      const proof = await uploadFileToImageKit(
        file,
        "/payments"
      );

      const paymentId = await createPaymentProof({
        orderId: order.id,
        customerId: currentUser.uid,
        amount: order.totalAmount,
        proof,
      });

      setPayment({
        id: paymentId,
        orderId: order.id,
        customerId: currentUser.uid,
        amount: order.totalAmount,
        method: "screenshot",
        proof,
        proofImageUrl: proof.url,
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      alert("Payment proof uploaded successfully");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Failed to upload payment proof");
    } finally {
      setUploadingPayment(false);
      e.target.value = "";
    }
  };

  const handlePayWithChapa = async () => {
    if (!order || !user) return;

    setStartingChapa(true);
    setChapaError("");

    try {
      const [firstName, ...rest] = (user.fullName || "Customer").split(" ");

      const res = await fetch("/api/payments/chapa/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          amount: order.totalAmount,
          customerEmail: user.email || "customer@example.com",
          customerFirstName: firstName || "Customer",
          customerLastName: rest.join(" ") || "Arosa",
          customerPhone: user.phone,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || "Failed to start Chapa payment");
      }

      window.location.href = result.checkoutUrl;
    } catch (err) {
      console.error("Failed to start Chapa payment:", err);
      setChapaError(
        err instanceof Error ? err.message : "Failed to start Chapa payment"
      );
      setStartingChapa(false);
    }
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="container section">
          <h1>Loading...</h1>
        </div>
      </ProtectedRoute>
    );
  }

  if (!order) {
    return (
      <ProtectedRoute>
        <div className="container section">
          <h1>Order not found</h1>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="container section">
        <h1>Order #{order.id}</h1>

        <div style={{ marginBottom: "20px" }}>
          {order.items?.map((item) => (
            <div key={`${item.productId}-${item.variantId ?? "base"}`}>
              <p>
                {item.title}
                {item.variantLabel ? ` (${item.variantLabel})` : ""} ×{" "}
                {item.quantity}
              </p>
            </div>
          ))}
        </div>

        <p>
          Estimated Delivery: {order.estimatedDelivery || "TBD"}
        </p>

        {order.deliveryInfo && (
          <div className="order-details-card">
            <h3>Delivery Details</h3>

            <p>Name: {order.deliveryInfo.fullName}</p>
            <p>Phone: {order.deliveryInfo.phone}</p>
            <p>City: {order.deliveryInfo.city}</p>
            <p>Address: {order.deliveryInfo.address}</p>

            {order.deliveryInfo.notes && (
              <p>Notes: {order.deliveryInfo.notes}</p>
            )}
          </div>
        )}

        <p>
          Total: {order.totalAmount.toLocaleString()} ETB
        </p>

        <div className="order-details-card">
          <h3>Payment</h3>

          {verifyingChapa ? (
            <p>Verifying your payment...</p>
          ) : payment ? (
            <>
              <p>Status: {payment.status}</p>

              {payment.method === "chapa" ? (
                <>
                  <p>Paid via Chapa</p>
                  {payment.gatewayRef && (
                    <p>Reference: {payment.gatewayRef.txRef}</p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Stored With: {getPaymentProofProviderLabel(payment)}
                  </p>

                  {getPaymentProofUrl(payment) ? (
                    <a
                      href={getPaymentProofUrl(payment)}
                      target="_blank"
                      rel="noreferrer"
                      className="order-link"
                    >
                      View uploaded proof
                    </a>
                  ) : (
                    <p>
                      Proof is recorded, but no public viewing link is
                      available.
                    </p>
                  )}
                </>
              )}
            </>
          ) : order.status === "pending_payment" ? (
            <>
              {chapaError && <p className="payment-error">{chapaError}</p>}

              {activeMethod === "chapa" ? (
                <>
                  <p>Pay securely with Chapa -- Telebirr, CBE Birr, cards, and more.</p>

                  <button
                    type="button"
                    className="buy-button"
                    onClick={handlePayWithChapa}
                    disabled={startingChapa}
                  >
                    {startingChapa ? "Redirecting..." : "Pay with Chapa"}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Upload your payment screenshot so the admin can verify
                    your order.
                  </p>

                  <label className="payment-upload-field">
                    Upload Payment Proof
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePaymentUpload}
                      disabled={uploadingPayment}
                    />
                  </label>

                  {uploadingPayment && <p>Uploading payment proof...</p>}
                </>
              )}
            </>
          ) : (
            <p>No payment has been recorded for this order.</p>
          )}
        </div>

        <OrderTimeline currentStatus={order.status} />
      </div>
    </ProtectedRoute>
  );
}
