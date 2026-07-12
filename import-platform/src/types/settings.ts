import { PaymentMethod } from "@/types/payment";

export interface PaymentSettings {
  activeMethod: PaymentMethod;

  updatedAt: Date;
  updatedBy?: string;
}
