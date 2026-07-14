"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import "@/styles/auth.css";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { updateUserProfile } from "@/lib/firebase/user";

export default function CompleteProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const next = searchParams.get("next") || "/";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Pre-fill from whatever's already on the profile -- covers the
  // Google case (fullName already set at signup) and covers a
  // returning user who partially filled this in before and is being
  // routed back here by the cart-page guard.
  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.fullName || "");
    setPhone((prev) => prev || user.phone || "");
    setCity((prev) => prev || user.city || "");
    setAddress((prev) => prev || user.address || "");
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!user) return;

    if (!fullName.trim() || !phone.trim() || !city.trim() || !address.trim()) {
      setError("Please fill in every field.");
      return;
    }

    setSaving(true);

    try {
      await updateUserProfile(user.uid, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
      });

      router.push(next);
    } catch (err) {
      console.error("Failed to save profile:", err);
      setError("Something went wrong saving your details. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return (
      <ProtectedRoute>
        <div className="auth-page">
          <p>Loading...</p>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="auth-page">
        <div className="auth-card">
          <h1 className="auth-title">Just a Few More Details</h1>

          <p className="auth-subtitle">
            We&apos;ll save this to your profile so you never have to type it
            again at checkout.
          </p>

          {error && (
            <p style={{ color: "red", fontSize: "14px" }}>{error}</p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-group">
              <label>Full Name</label>
              <input
                type="text"
                className="auth-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="auth-group">
              <label>Phone Number</label>
              <input
                type="tel"
                className="auth-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251..."
                required
              />
            </div>

            <div className="auth-group">
              <label>City</label>
              <input
                type="text"
                className="auth-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Addis Ababa"
                required
              />
            </div>

            <div className="auth-group">
              <label>Delivery Address</label>
              <textarea
                className="auth-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Area, building, street, or pickup details"
                rows={3}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-button"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save and Continue"}
            </button>
          </form>
        </div>
      </div>
    </ProtectedRoute>
  );
}
