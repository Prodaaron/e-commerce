export type OrderStatus =
  | "pending_payment"
  | "payment_verified"
  | "sourcing"
  | "order_filled"
  | "in_transit"
  | "arrived_ethiopia"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;

  discount?: {
    type: "percent" | "fixed";
    value: number;
  };

  // ---- Variant system (optional, backwards compatible) ----
  // Carried through from the cart line so a fulfilled order still
  // records which variant was ordered. Absent for simple products
  // and for orders placed before this refactor.
  variantId?: string;
  variantSku?: string;
  variantLabel?: string;
  variantAttributes?: Record<string, string>;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  createdAt: Date;
  updatedBy: string;
}

export interface OrderDeliveryInfo {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
}

export interface Order {
  id: string;

  customerId: string;

  items: OrderItem[];

  totalAmount: number;

  status: OrderStatus;

  paymentId?: string;

  deliveryInfo?: OrderDeliveryInfo;

  estimatedDelivery?: string;

  timeline: OrderTimelineEvent[];

  createdAt: Date;

  updatedAt: Date;
}