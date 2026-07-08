import { CartItem } from "@/types/cart";
import { getDiscountedPrice, getUnitPrice } from "@/utils/pricing";

// Re-exported for existing callers; the actual implementation now
// lives in utils/pricing.ts as the single source of truth (this used
// to be duplicated here as getDiscountedPrice AND getFinalPrice with
// identical bodies, plus a third copy inline in ProductCard).
export { getDiscountedPrice };

const CART_EVENT = "cart_updated";

/**
 * Emit event so UI (cart icon, pages) updates instantly
 */
export function emitCartUpdate() {
  window.dispatchEvent(new Event(CART_EVENT));
}

/**
 * USER-SAFE CART KEY
 * - Each user has their own cart
 * - Falls back to guest cart if no user
 */
function getCartKey(userId?: string) {
  return userId ? `arosa-cart_${userId}` : "arosa-cart";
}

/**
 * GET CART
 */
export function getCart(userId?: string): CartItem[] {
  if (typeof window === "undefined") return [];

  const cart = localStorage.getItem(getCartKey(userId));

  if (!cart) return [];

  return JSON.parse(cart);
}

/**
 * SAVE CART
 */
export function saveCart(cart: CartItem[], userId?: string) {
  localStorage.setItem(getCartKey(userId), JSON.stringify(cart));
}

/**
 * Two cart lines are the same line only if they're the same product
 * AND the same variant (or both have no variant). This is what keeps
 * a Black/40 and a White/42 of the same product as two separate
 * lines instead of merging their quantities together.
 */
function isSameLine(
  a: Pick<CartItem, "productId" | "variantId">,
  b: Pick<CartItem, "productId" | "variantId">
) {
  return a.productId === b.productId && (a.variantId ?? null) === (b.variantId ?? null);
}

/**
 * ADD TO CART
 */
export function addToCart(item: CartItem & { userId?: string }) {
  // Defensive guard: the UI should already disable adding an
  // out-of-stock variant, but never silently add a 0-stock line.
  if (item.stock !== undefined && item.stock <= 0) {
    return;
  }

  const cart = getCart(item.userId);

  const existingItem = cart.find((cartItem) => isSameLine(cartItem, item));

  if (existingItem) {
    const nextQuantity = existingItem.quantity + item.quantity;

    existingItem.quantity =
      existingItem.stock !== undefined
        ? Math.min(nextQuantity, existingItem.stock)
        : nextQuantity;
  } else {
    cart.push(
      item.stock !== undefined
        ? { ...item, quantity: Math.min(item.quantity, item.stock) }
        : item
    );
  }

  saveCart(cart, item.userId);
  emitCartUpdate();
}

/**
 * REMOVE ITEM
 */
export function removeFromCart(
  productId: string,
  variantId?: string,
  userId?: string
) {
  const updatedCart = getCart(userId).filter(
    (item) => !isSameLine(item, { productId, variantId })
  );

  saveCart(updatedCart, userId);
  emitCartUpdate();
}

/**
 * INCREASE QUANTITY
 */
export function increaseQuantity(
  productId: string,
  variantId?: string,
  userId?: string
) {
  const cart = getCart(userId);

  const item = cart.find((item) => isSameLine(item, { productId, variantId }));

  if (!item) return;

  const next = item.quantity + 1;
  item.quantity =
    item.stock !== undefined ? Math.min(next, item.stock) : next;

  saveCart(cart, userId);
  emitCartUpdate();
}

/**
 * DECREASE QUANTITY
 */
export function decreaseQuantity(
  productId: string,
  variantId?: string,
  userId?: string
) {
  const cart = getCart(userId);

  const item = cart.find((item) => isSameLine(item, { productId, variantId }));

  if (!item) return;

  item.quantity -= 1;

  if (item.quantity <= 0) {
    const updated = cart.filter((i) => !isSameLine(i, { productId, variantId }));
    saveCart(updated, userId);
    emitCartUpdate();
    return;
  }

  saveCart(cart, userId);
  emitCartUpdate();
}

/**
 * CLEAR CART
 */
export function clearCart(userId?: string) {
  saveCart([], userId);
  emitCartUpdate();
}

/**
 * PRICED CART
 *
 * Resolves the actual per-line unit price for each cart item,
 * including bulk distributor pricing where eligible. Bulk tier
 * eligibility is based on the TOTAL quantity of a product across all
 * its cart lines (e.g. all variants combined), not just one line --
 * a distributor ordering 6 Black + 5 White of the same product still
 * qualifies for a 10+ tier.
 *
 * `isDistributor` is for DISPLAY only here -- it only affects what
 * the customer sees in their own cart. The order transaction never
 * trusts this; it independently re-verifies distributorStatus from
 * Firestore and recomputes price from scratch. See
 * lib/orders/createOrderFromCart.ts.
 */
export interface PricedCartLine {
  item: CartItem;
  unitPrice: number;
  lineTotal: number;
}

export function getPricedCart(
  userId?: string,
  isDistributor = false
): PricedCartLine[] {
  const cart = getCart(userId);

  const quantityByProduct = new Map<string, number>();
  for (const item of cart) {
    quantityByProduct.set(
      item.productId,
      (quantityByProduct.get(item.productId) ?? 0) + item.quantity
    );
  }

  return cart.map((item) => {
    const productQuantity = quantityByProduct.get(item.productId) ?? item.quantity;

    const unitPrice = getUnitPrice(
      {
        price: item.price,
        discount: item.discount,
        bulkPricingTiers: item.bulkPricingTiers,
      },
      productQuantity,
      isDistributor
    );

    return { item, unitPrice, lineTotal: unitPrice * item.quantity };
  });
}

/**
 * CART TOTAL
 */
export function getCartTotal(userId?: string, isDistributor = false): number {
  return getPricedCart(userId, isDistributor).reduce(
    (sum, line) => sum + line.lineTotal,
    0
  );
}