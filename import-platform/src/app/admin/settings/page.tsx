"use client";

import { useEffect, useState } from "react";
import AdminRoute from "@/components/common/AdminRoute";
import { useAuth } from "@/hooks/useAuth";
import { getPaymentSettings, setActivePaymentMethod } from "@/lib/firebase/settings";
import { PaymentMethod } from "@/types/payment";
import "@/styles/admin.css";

export default function AdminSettingsPage() {
  const { user: adminUser } = useAuth();

  const [activeMethod, setActiveMethod] = useState<PaymentMethod>("screenshot");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const settings = await getPaymentSettings();
        setActiveMethod(settings.activeMethod);
      } catch (err) {
        console.error("Failed to load payment settings:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleChange(method: PaymentMethod) {
    if (!adminUser || method === activeMethod) return;

    setSaving(true);

    try {
      await setActivePaymentMethod(method, adminUser.uid);
      setActiveMethod(method);
    } catch (err) {
      console.error("Failed to update payment method:", err);
      alert("Failed to update. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminRoute>
      <>
        <div className="admin-page-header">
          <h1>Admin Settings</h1>
        </div>

        <div className="admin-card settings-card">
          <h3>Payment Method</h3>
          <p>
            Choose how customers pay at checkout. Only one method is active
            storefront-wide at a time.
          </p>

          {loading ? (
            <p>Loading...</p>
          ) : (
            <div className="settings-payment-options">
              <label
                className={
                  activeMethod === "screenshot"
                    ? "settings-payment-option settings-payment-option-active"
                    : "settings-payment-option"
                }
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={activeMethod === "screenshot"}
                  disabled={saving}
                  onChange={() => handleChange("screenshot")}
                />
                <div>
                  <strong>Screenshot (manual)</strong>
                  <p>
                    Customer pays via bank transfer / mobile money and
                    uploads a screenshot. An admin manually reviews and
                    verifies each payment.
                  </p>
                </div>
              </label>

              <label
                className={
                  activeMethod === "chapa"
                    ? "settings-payment-option settings-payment-option-active"
                    : "settings-payment-option"
                }
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={activeMethod === "chapa"}
                  disabled={saving}
                  onChange={() => handleChange("chapa")}
                />
                <div>
                  <strong>Chapa (Telebirr, CBE Birr, cards & more)</strong>
                  <p>
                    Customer pays through Chapa&apos;s hosted checkout, which
                    itself offers Telebirr, CBE Birr, cards, and other
                    wallets. Requires CHAPA_SECRET_KEY to be configured on
                    the server -- if it isn&apos;t, checkout will show an
                    error until it is.
                  </p>
                </div>
              </label>
            </div>
          )}
        </div>
      </>
    </AdminRoute>
  );
}
