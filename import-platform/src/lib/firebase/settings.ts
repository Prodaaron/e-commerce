import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { PaymentSettings } from "@/types/settings";
import { PaymentMethod } from "@/types/payment";

// Single, fixed-id document -- there's only ever one active payment
// method for the whole storefront, not one per admin/session.
const SETTINGS_REF = doc(db, "settings", "payment");

export async function getPaymentSettings(): Promise<PaymentSettings> {
  const snap = await getDoc(SETTINGS_REF);

  if (!snap.exists()) {
    // No settings doc yet == screenshot, matching every order placed
    // before this feature existed. Nothing to migrate.
    return { activeMethod: "screenshot", updatedAt: new Date() };
  }

  const data = snap.data();

  return {
    activeMethod: (data.activeMethod as PaymentMethod) || "screenshot",
    updatedAt: data.updatedAt?.toDate?.() ?? new Date(),
    updatedBy: data.updatedBy || undefined,
  };
}

export async function setActivePaymentMethod(
  method: PaymentMethod,
  adminUid: string
) {
  await setDoc(SETTINGS_REF, {
    activeMethod: method,
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  });
}
