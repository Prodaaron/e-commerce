"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import "@/styles/cart.css";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { hasCompleteProfile } from "@/lib/firebase/user";

import {
  getPricedCart,
  increaseQuantity,
  decreaseQuantity,
  removeFromCart,
  PricedCartLine,
} from "@/lib/cart/cart";

import { getDiscountedPrice } from "@/utils/pricing";

import { createOrderFromCart } from "@/lib/orders/createOrderFromCart";
import { useRouter } from "next/navigation";

export default function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const isDistributor = user?.distributorStatus === "approved";
  const profileComplete = hasCompleteProfile(user);

  const [lines, setLines] = useState<PricedCartLine[]>([]);
  const [subtotal, setSubtotal] = useState(0);

  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState("");

  const handleRequestOrder = async () => {
    if (!user || !profileComplete) return;

    try {
      setLoading(true);

      const orderId = await createOrderFromCart({
        fullName: user.fullName || "",
        phone: user.phone || "",
        city: user.city || "",
        address: user.address || "",
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });

      alert("Order created successfully!");

      router.push(`/orders/${orderId}`);
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Failed to create order");
    } finally {
      setLoading(false);
    }
  };

  const loadCart = () => {
    if (!user) {
      setLines([]);
      setSubtotal(0);
      return;
    }

    const priced = getPricedCart(user.uid, isDistributor);
    setLines(priced);
    setSubtotal(priced.reduce((sum, line) => sum + line.lineTotal, 0));
  };

  useEffect(() => {
    if (authLoading) return;
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.uid, isDistributor]);

  if (authLoading) {
    return (
      <ProtectedRoute>
        <div className="container section">
          <h1 className="page-title">Shopping Cart</h1>
          <p>Loading...</p>
        </div>
      </ProtectedRoute>
    );
  }

  if (lines.length === 0) {
    return (
      <ProtectedRoute>
        <div className="container section">
          <h1 className="page-title">
            Shopping Cart
          </h1>

          <p>Your cart is empty.</p>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="container section">
        <h1 className="page-title">
          Shopping Cart
        </h1>

        <div className="cart-layout">
          {/* CART ITEMS */}
          <div className="cart-items">
            {lines.map(({ item, unitPrice }) => {
              const regularPrice = getDiscountedPrice(item.price, item.discount);
              const bulkPriceApplied =
                isDistributor && unitPrice !== regularPrice;

              return (
              <div
                key={`${item.productId}-${item.variantId ?? "base"}`}
                className="cart-item"
              >
                <div>
                  <h3>{item.title}</h3>

                  {item.variantLabel && (
                    <p className="cart-item-variant">{item.variantLabel}</p>
                  )}

                  <p>
                    Quantity: {item.quantity}
                  </p>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={() => {
                        increaseQuantity(
                        item.productId,
                        item.variantId,
                        user?.uid
                      );
                        loadCart();
                      }}
                    >
                      +
                    </button>

                    <button
                      onClick={() => {
                        decreaseQuantity(
                        item.productId,
                        item.variantId,
                        user?.uid
                      );
                        loadCart();
                      }}
                    >
                      -
                    </button>

                    <button
                      onClick={() => {
                        removeFromCart(
                        item.productId,
                        item.variantId,
                        user?.uid
                      );
                        loadCart();
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="cart-price">
                  {bulkPriceApplied ? (
                    <>
                      <p style={{ textDecoration: "line-through", opacity: 0.6 }}>
                        {regularPrice.toLocaleString()} ETB
                      </p>

                      <p style={{ fontWeight: "bold" }}>
                        {unitPrice.toLocaleString()} ETB
                      </p>

                      <p className="cart-item-variant">Bulk pricing applied</p>
                    </>
                  ) : item.discount ? (
                    <>
                      <p style={{ textDecoration: "line-through", opacity: 0.6 }}>
                        {item.price.toLocaleString()} ETB
                      </p>

                      <p style={{ fontWeight: "bold" }}>
                        {unitPrice.toLocaleString()} ETB
                      </p>
                    </>
                  ) : (
                    <p>{unitPrice.toLocaleString()} ETB</p>
                  )}
                </div>
              </div>
              );
            })}
          </div>

          {/* SUMMARY */}
          <div className="cart-summary">
            <h2>Order Summary</h2>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>
                {subtotal.toLocaleString()} ETB
              </span>
            </div>

            <div className="checkout-form">
              <h3>Delivery Details</h3>

              {profileComplete ? (
                <>
                  <div className="delivery-summary">
                    <p>{user!.fullName}</p>
                    <p>{user!.phone}</p>
                    <p>{user!.city}</p>
                    <p>{user!.address}</p>

                    <Link
                      href="/account/complete-profile?next=/cart"
                      className="delivery-edit-link"
                    >
                      Edit delivery details
                    </Link>
                  </div>

                  <label>
                    Notes
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional delivery instructions"
                      rows={3}
                    />
                  </label>
                </>
              ) : (
                <div className="delivery-incomplete">
                  <p>
                    Add your delivery details once and we&apos;ll remember
                    them for every future order.
                  </p>

                  <Link
                    href="/account/complete-profile?next=/cart"
                    className="buy-button"
                    style={{ display: "inline-block", textAlign: "center" }}
                  >
                    Add Delivery Details
                  </Link>
                </div>
              )}
            </div>

            <button
              className="buy-button"
              onClick={handleRequestOrder}
              disabled={loading || !profileComplete}
            >
              {loading ? "Processing..." : "Request Order"}
            </button>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}