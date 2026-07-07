export interface CartItem {
  productId: string;

  title: string;
  slug: string;

  image: string;

  price: number;

  discount?: {
    type: "percent" | "fixed";
    value: number;
  };

  quantity: number;

  // ---- Variant system (optional, backwards compatible) ----
  // Absent on simple (non-variant) products and on any cart line
  // saved before this refactor, which continue to behave as a single
  // implicit line per product.
  variantId?: string;
  variantSku?: string;
  variantLabel?: string; // human-readable, e.g. "Black / 42"
  variantAttributes?: Record<string, string>;

  // Stock at the moment this line was added/updated -- either a
  // variant's stock or a simple product's own stock. Used client-side
  // to stop quantity increases past what was actually available;
  // authoritative stock is still whatever's in Firestore at order
  // time (enforced there by the order transaction). Undefined means
  // stock isn't tracked for this line (legacy behavior: unlimited).
  stock?: number;
}
