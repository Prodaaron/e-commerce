"use client";

import { useEffect, useState } from "react";

import "@/styles/cart.css";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";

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

  const [lines, setLines] = useState<PricedCartLine[]>([]);
  const [subtotal, setSubtotal] = useState(0);

  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState({
    fullName: "",
    phone: "",
    city: "",
    address: "",
    notes: "",
  });

  const handleDeliveryChange = (
    field: keyof typeof deliveryInfo,
    value: string
  ) => {
    setDeliveryInfo((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleRequestOrder = async () => {
    try {
      setLoading(true);

      const fullName = deliveryInfo.fullName.trim();
      const phone = deliveryInfo.phone.trim();
      const city = deliveryInfo.city.trim();
      const address = deliveryInfo.address.trim();
      const notes = deliveryInfo.notes.trim();

      if (!fullName || !phone || !city || !address) {
        alert("Please fill in your delivery details");
        return;
      }

      const orderId = await createOrderFromCart({
        fullName,
        phone,
        city,
        address,
        ...(notes ? { notes } : {}),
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

              <label>
                Full Name
                <input
                  type="text"
                  value={deliveryInfo.fullName}
                  onChange={(e) =>
                    handleDeliveryChange("fullName", e.target.value)
                  }
                  placeholder="Your full name"
                />
              </label>

              <label>
                Phone Number
                <input
                  type="tel"
                  value={deliveryInfo.phone}
                  onChange={(e) =>
                    handleDeliveryChange("phone", e.target.value)
                  }
                  placeholder="+251..."
                />
              </label>

              <label>
                City
                <input
                  type="text"
                  value={deliveryInfo.city}
                  onChange={(e) =>
                    handleDeliveryChange("city", e.target.value)
                  }
                  placeholder="Addis Ababa"
                />
              </label>

              <label>
                Delivery Address
                <textarea
                  value={deliveryInfo.address}
                  onChange={(e) =>
                    handleDeliveryChange("address", e.target.value)
                  }
                  placeholder="Area, building, street, or pickup details"
                  rows={3}
                />
              </label>

              <label>
                Notes
                <textarea
                  value={deliveryInfo.notes}
                  onChange={(e) =>
                    handleDeliveryChange("notes", e.target.value)
                  }
                  placeholder="Optional delivery instructions"
                  rows={3}
                />
              </label>
            </div>

            <button
              className="buy-button"
              onClick={handleRequestOrder}
              disabled={loading}
            >
              {loading ? "Processing..." : "Request Order"}
            </button>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}