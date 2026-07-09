"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { getUserById, submitDistributorApplication } from "@/lib/firebase/user";
import { uploadFileToImageKit } from "@/lib/imagekit/upload";
import type { DistributorDocument, User } from "@/types/user";
import "@/styles/profile.css";
import "@/styles/distributor.css";

interface FormState {
  businessName: string;
  businessType: string;
  businessAddress: string;
  tin: string;
  phone: string;
  notes: string;
}

const BUSINESS_TYPES = ["Retailer", "Reseller", "Wholesaler", "Other"];

const EMPTY_FORM: FormState = {
  businessName: "",
  businessType: BUSINESS_TYPES[0],
  businessAddress: "",
  tin: "",
  phone: "",
  notes: "",
};

export default function DistributorApplicationPage() {
  const { user, loading: authLoading } = useAuth();

  // NOTE: intentionally re-fetched via getUserById() rather than read
  // from useAuth().user.distributorApplication -- useAuth spreads the
  // raw Firestore doc without converting Timestamps to Dates, but
  // this page renders submittedAt/reviewedAt, so it needs the
  // properly-mapped version from lib/firebase/user.ts.
  const [profile, setProfile] = useState<User | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    (async () => {
      setLoadingProfile(true);

      try {
        const fetched = await getUserById(user.uid);
        if (!cancelled) setProfile(fetched);
      } catch (err) {
        console.error("Failed to load distributor profile:", err);
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!user) return;

    if (
      !form.businessName.trim() ||
      !form.businessAddress.trim() ||
      !form.tin.trim() ||
      !form.phone.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!idFile || !licenseFile) {
      setError("Please upload both your ID and your business license.");
      return;
    }

    setSubmitting(true);

    try {
      const folder = `/distributor-verification/${user.uid}`;

      const [idAsset, licenseAsset] = await Promise.all([
        uploadFileToImageKit(idFile, folder),
        uploadFileToImageKit(licenseFile, folder),
      ]);

      const idDocument: DistributorDocument = {
        url: idAsset.url,
        fileId: idAsset.fileId,
        originalFileName: idAsset.originalFileName,
        mimeType: idAsset.mimeType,
        uploadedAt: idAsset.uploadedAt,
      };

      const businessLicenseDocument: DistributorDocument = {
        url: licenseAsset.url,
        fileId: licenseAsset.fileId,
        originalFileName: licenseAsset.originalFileName,
        mimeType: licenseAsset.mimeType,
        uploadedAt: licenseAsset.uploadedAt,
      };

      await submitDistributorApplication(user.uid, {
        businessName: form.businessName.trim(),
        businessType: form.businessType,
        businessAddress: form.businessAddress.trim(),
        tin: form.tin.trim(),
        phone: form.phone.trim(),
        idDocument,
        businessLicenseDocument,
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      });

      const refreshed = await getUserById(user.uid);
      setProfile(refreshed);
      setForm(EMPTY_FORM);
      setIdFile(null);
      setLicenseFile(null);
    } catch (err) {
      console.error("Failed to submit distributor application:", err);
      setError(
        "Something went wrong submitting your application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || loadingProfile) {
    return (
      <ProtectedRoute>
        <div className="container section">
          <h1 className="page-title">Certified Distributor Program</h1>
          <p>Loading...</p>
        </div>
      </ProtectedRoute>
    );
  }

  const status = profile?.distributorStatus ?? "none";
  const application = profile?.distributorApplication;
  const canApply = status === "none" || status === "rejected";

  return (
    <ProtectedRoute>
      <div className="container section">
        <h1 className="page-title">Certified Distributor Program</h1>

        <p className="distributor-intro">
          Certified distributors unlock bulk/wholesale pricing on eligible
          products once your order quantity meets a product&apos;s pricing
          tier. Approval requires a one-time business verification.
        </p>

        {status === "approved" && (
          <div className="distributor-status distributor-status-approved">
            <h2>You&apos;re a certified distributor</h2>
            <p>
              Bulk pricing is applied automatically on eligible products when
              your order quantity qualifies -- no code or coupon needed.
            </p>
          </div>
        )}

        {status === "pending" && (
          <div className="distributor-status distributor-status-pending">
            <h2>Application under review</h2>
            <p>
              We&apos;re verifying your business details. This usually takes
              1-2 business days.
            </p>
          </div>
        )}

        {status === "rejected" && (
          <div className="distributor-status distributor-status-rejected">
            <h2>Application not approved</h2>
            {application?.rejectionReason && (
              <p>Reason: {application.rejectionReason}</p>
            )}
            <p>You can update your details and resubmit below.</p>
          </div>
        )}

        {canApply && (
          <form onSubmit={handleSubmit} className="distributor-form">
            <p className="distributor-confidentiality-notice">
              The business information and documents below are confidential
              between you and Arosa. They&apos;re used only to verify your
              business and prevent fraud/theft -- never shared or displayed
              publicly.
            </p>

            {error && <p className="distributor-error">{error}</p>}

            <label className="profile-field">
              Business Name *
              <input
                name="businessName"
                value={form.businessName}
                onChange={handleChange}
                required
              />
            </label>

            <label className="profile-field">
              Business Type *
              <select
                name="businessType"
                value={form.businessType}
                onChange={handleChange}
              >
                {BUSINESS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="profile-field">
              Business Address *
              <textarea
                name="businessAddress"
                value={form.businessAddress}
                onChange={handleChange}
                rows={2}
                required
              />
            </label>

            <label className="profile-field">
              Tax Identification Number (TIN) *
              <input
                name="tin"
                value={form.tin}
                onChange={handleChange}
                required
              />
            </label>

            <label className="profile-field">
              Phone Number *
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                required
              />
            </label>

            <label className="profile-field">
              National ID / Passport / ID Card *
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setIdFile(e.target.files?.[0] ?? null)}
                required
              />
            </label>

            <label className="profile-field">
              Business License / Work Permit *
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setLicenseFile(e.target.files?.[0] ?? null)}
                required
              />
            </label>

            <label className="profile-field">
              Additional Notes (optional)
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={3}
                placeholder="Anything else that helps us verify your business"
              />
            </label>

            <button
              type="submit"
              className="profile-button"
              disabled={submitting}
            >
              {submitting
                ? "Submitting..."
                : status === "rejected"
                ? "Resubmit Application"
                : "Submit Application"}
            </button>
          </form>
        )}
      </div>
    </ProtectedRoute>
  );
}
