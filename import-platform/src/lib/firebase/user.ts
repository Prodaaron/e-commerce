import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase/config";
import { DistributorApplication, User } from "@/types/user";

function fromFirestore(docSnap: any): User {
  const data = docSnap.data();

  return {
    id: docSnap.id,
    fullName: data.fullName || "",
    email: data.email || "",
    phone: data.phone || "",
    role: data.role || "customer",
    createdAt: data.createdAt?.toDate?.() ?? new Date(),
    updatedAt: data.updatedAt?.toDate?.() ?? new Date(),

    distributorStatus: data.distributorStatus || undefined,
    distributorApplication: data.distributorApplication
      ? {
          ...data.distributorApplication,
          submittedAt:
            data.distributorApplication.submittedAt?.toDate?.() ??
            new Date(),
          reviewedAt:
            data.distributorApplication.reviewedAt?.toDate?.() ?? undefined,
          idDocument: {
            ...data.distributorApplication.idDocument,
            uploadedAt:
              data.distributorApplication.idDocument?.uploadedAt?.toDate?.() ??
              new Date(),
          },
          businessLicenseDocument: {
            ...data.distributorApplication.businessLicenseDocument,
            uploadedAt:
              data.distributorApplication.businessLicenseDocument?.uploadedAt?.toDate?.() ??
              new Date(),
          },
        }
      : undefined,
  };
}

export async function getAllUsers(): Promise<User[]> {
  const q = query(
    collection(db, "users"),
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map(fromFirestore);
}

export async function getUserById(userId: string): Promise<User | null> {
  const snap = await getDoc(doc(db, "users", userId));

  if (!snap.exists()) return null;

  return fromFirestore(snap);
}

export async function updateUserProfile(
  userId: string,
  data: Pick<User, "fullName" | "phone">
) {
  const ref = doc(db, "users", userId);

  await updateDoc(ref, {
    fullName: data.fullName,
    phone: data.phone || "",
    updatedAt: serverTimestamp(),
  });
}

/* -----------------------------
   CERTIFIED DISTRIBUTOR PROGRAM
------------------------------ */

/**
 * Submits (or resubmits, after a rejection) a distributor
 * application. Always resets status to "pending" -- a resubmission
 * after rejection goes back through full review, it doesn't
 * auto-approve.
 */
export async function submitDistributorApplication(
  userId: string,
  application: Omit<
    DistributorApplication,
    "submittedAt" | "reviewedAt" | "reviewedBy" | "rejectionReason"
  >
) {
  const ref = doc(db, "users", userId);

  await updateDoc(ref, {
    distributorStatus: "pending",
    distributorApplication: {
      ...application,
      submittedAt: serverTimestamp(),
      // Explicitly clear any previous review decision on resubmit.
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
    },
    updatedAt: serverTimestamp(),
  });
}

export async function approveDistributor(userId: string, adminUid: string) {
  const ref = doc(db, "users", userId);

  await updateDoc(ref, {
    distributorStatus: "approved",
    "distributorApplication.reviewedAt": serverTimestamp(),
    "distributorApplication.reviewedBy": adminUid,
    "distributorApplication.rejectionReason": null,
    updatedAt: serverTimestamp(),
  });
}

export async function rejectDistributor(
  userId: string,
  adminUid: string,
  reason: string
) {
  const ref = doc(db, "users", userId);

  await updateDoc(ref, {
    distributorStatus: "rejected",
    "distributorApplication.reviewedAt": serverTimestamp(),
    "distributorApplication.reviewedBy": adminUid,
    "distributorApplication.rejectionReason": reason,
    updatedAt: serverTimestamp(),
  });
}
