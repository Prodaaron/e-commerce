"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "@/styles/admin.css";

import AdminRoute from "@/components/common/AdminRoute";
import { useAuth } from "@/hooks/useAuth";
import {
  getAllPayments,
  getPaymentProofProviderLabel,
  getPaymentProofUrl,
  updatePaymentStatus,
} from "@/lib/firebase/payments";
import { getAllOrders, updateOrderStatus } from "@/lib/firebase/adminOrder";
import { Payment } from "@/types/payment";
import { Order } from "@/types/order";

export default function AdminPaymentsPage() {
  const { user: adminUser } = useAuth();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [ordersById, setOrdersById] = useState<Record<string, Order>>({});
  const [loading, setLoading] = useState(true);
  const [actioningId, setActioningId] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    try {
      const [paymentsData, ordersData] = await Promise.all([
        getAllPayments(),
        getAllOrders(),
      ]);

      setPayments(paymentsData);
      setOrdersById(
        Object.fromEntries(ordersData.map((order) => [order.id, order]))
      );
    } catch (err) {
      console.error("Failed to load payments:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleVerify(payment: Payment) {
    if (!adminUser) return;

    setActioningId(payment.id);
    try {
      await updatePaymentStatus(payment.id, "verified", adminUser.uid);
      // Advance the order in the same action, so the admin doesn't
      // have to separately go set it via the orders page dropdown.
      await updateOrderStatus(payment.orderId, "payment_verified", adminUser.uid);
      await loadData();
    } catch (err) {
      console.error("Failed to verify payment:", err);
      alert("Failed to verify. Please try again.");
    } finally {
      setActioningId(null);
    }
  }

  async function handleReject(payment: Payment) {
    if (!adminUser) return;

    setActioningId(payment.id);
    try {
      await updatePaymentStatus(payment.id, "rejected", adminUser.uid);
      await loadData();
    } catch (err) {
      console.error("Failed to reject payment:", err);
      alert("Failed to reject. Please try again.");
    } finally {
      setActioningId(null);
    }
  }

  if (loading) {
    return (
      <AdminRoute>
        <div className="container section">
          <h1>Loading payments...</h1>
        </div>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <>
        <div className="admin-page-header">
          <h1>Payments</h1>
        </div>

        {payments.length === 0 ? (
          <div className="admin-card">
            <p>No payments yet.</p>
          </div>
        ) : (
          <div className="admin-table">
            <div className="admin-table-head admin-payments-grid">
              <span>Order</span>
              <span>Customer</span>
              <span>Amount</span>
              <span>Method</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            {payments.map((payment) => {
              const proofUrl = getPaymentProofUrl(payment);
              const order = ordersById[payment.orderId];
              const amountMismatch =
                order && Math.round(order.totalAmount) !== Math.round(payment.amount);
              const isActioning = actioningId === payment.id;

              return (
                <div
                  key={payment.id}
                  className="admin-table-row admin-payments-grid"
                >
                  <span>#{payment.orderId}</span>
                  <span>{payment.customerId}</span>
                  <span>
                    {payment.amount.toLocaleString()} ETB
                    {amountMismatch && (
                      <span className="payment-amount-mismatch">
                        {" "}
                        (order total: {order.totalAmount.toLocaleString()} ETB)
                      </span>
                    )}
                  </span>
                  <span>
                    {payment.method === "chapa" ? (
                      <>
                        Chapa
                        {payment.gatewayRef && (
                          <span className="payment-gateway-status">
                            {" "}
                            ({payment.gatewayRef.status})
                          </span>
                        )}
                      </>
                    ) : (
                      getPaymentProofProviderLabel(payment)
                    )}
                  </span>
                  <span>
                    <span className="status-badge">
                      {payment.status}
                    </span>
                  </span>
                  <div className="status-actions">
                    {proofUrl && (
                      <a
                        href={proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-secondary-button"
                      >
                        Proof
                      </a>
                    )}

                    <Link
                      href={`/admin/orders/${payment.orderId}`}
                      className="admin-secondary-button"
                    >
                      Order
                    </Link>

                    {payment.status === "pending" && (
                      <>
                        <button
                          type="button"
                          className="admin-primary-button"
                          onClick={() => handleVerify(payment)}
                          disabled={isActioning}
                        >
                          {isActioning ? "Working..." : "Verify"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleReject(payment)}
                          disabled={isActioning}
                        >
                          {isActioning ? "Working..." : "Reject"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    </AdminRoute>
  );
}
