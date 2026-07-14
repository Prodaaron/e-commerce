"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import "@/styles/auth.css";

import { registerUser, loginWithGoogle } from "@/lib/firebase/auth";
import { db } from "@/lib/firebase/config";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    try {
      setLoading(true);

      // 1. Create auth user
      const userCredential = await registerUser(email, password);
      const user = userCredential.user;

      // 2. Save user in Firestore. fullName/phone/city/address are
      // collected next on the complete-profile step rather than
      // here, so checkout never has to ask for them again.
      await setDoc(doc(db, "users", user.uid), {
        fullName: "",
        email,
        phone: "",
        city: "",
        address: "",
        role: "customer", // FORCE ROLE
        createdAt: serverTimestamp(),
      });

      router.push("/account/complete-profile");

    } catch (err: any) {
      setError(err.message);
    }

    setLoading(false);
  };

  const handleGoogle = async () => {
    try {
      const result = await loginWithGoogle();
      const user = result.user;

      await setDoc(doc(db, "users", user.uid), {
        // Google already gives us a display name -- pre-fill it so
        // the complete-profile step only really needs to ask for
        // phone/city/address, not re-type their name.
        fullName: user.displayName || "",
        email: user.email,
        phone: "",
        city: "",
        address: "",
        role: "customer",
        createdAt: serverTimestamp(),
      }, { merge: true });

      router.push("/account/complete-profile");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <h1 className="auth-title">Create Account</h1>

        <p className="auth-subtitle">
          Start shopping with confidence.
        </p>

        {error && (
          <p style={{ color: "red", fontSize: "14px" }}>
            {error}
          </p>
        )}

        <form className="auth-form" onSubmit={handleRegister}>

          <div className="auth-group">
            <label>Email</label>
            <input
              type="email"
              className="auth-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-group">
            <label>Password</label>
            <input
              type="password"
              className="auth-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="auth-group">
            <label>Confirm Password</label>
            <input
              type="password"
              className="auth-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? "Creating..." : "Create Account"}
          </button>
        </form>

        <div className="auth-divider">OR</div>

        <button
          className="auth-google"
          onClick={handleGoogle}
          type="button"
        >
          Continue with Google
        </button>

        <p className="auth-footer">
          Already have an account?{" "}
          <Link href="/auth/login" className="auth-link">
            Login
          </Link>
        </p>

      </div>
    </div>
  );
}
