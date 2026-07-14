export type UserRole =
  | "customer"
  | "seller"
  | "admin"
  | "super_admin";

/* -----------------------------
   Certified Distributor Program
   ------------------------------
   A customer applies once; an admin reviews the application and
   approves or rejects it. Only "approved" unlocks bulk/wholesale
   pricing on products that define it -- see ProductBulkPricingTier
   in types/product.ts and utils/pricing.ts for how that's enforced.
------------------------------ */
export type DistributorStatus = "none" | "pending" | "approved" | "rejected";

// Metadata for an uploaded verification document (ID, business
// license). The file itself lives in ImageKit; this is just the
// reference + audit trail, matching the pattern already used for
// product images (see lib/imagekit/upload.ts).
export interface DistributorDocument {
  url: string;
  fileId: string;
  originalFileName: string;
  mimeType: string;
  uploadedAt: Date;
}

export interface DistributorApplication {
  businessName: string;
  businessType: string; // e.g. "Retailer", "Reseller", "Wholesaler"
  businessAddress: string;
  tin: string; // Tax Identification Number
  phone: string;

  idDocument: DistributorDocument; // National ID / Passport / ID card
  businessLicenseDocument: DistributorDocument; // business license / work permit

  notes?: string; // applicant's optional context for the reviewer

  submittedAt: Date;

  reviewedAt?: Date;
  reviewedBy?: string; // admin uid
  rejectionReason?: string;
}

export interface User {
  id: string;

  fullName: string;
  email: string;
  phone?: string;

  // Collected once via the post-signup complete-profile step rather
  // than re-entered at every checkout. A profile is considered
  // "complete enough to order" when phone, city, and address are all
  // set -- see requiresCompleteProfile() usages at checkout.
  city?: string;
  address?: string;

  role: UserRole;

  createdAt: Date;
  updatedAt: Date;

  // ---- Certified Distributor Program (optional, backwards compatible) ----
  // Absent/undefined means the user has never applied -- treat the
  // same as "none".
  distributorStatus?: DistributorStatus;
  distributorApplication?: DistributorApplication;
}