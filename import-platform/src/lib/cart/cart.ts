import { CartItem } from "@/types/cart";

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
  if (item.variantStock !== undefined && item.variantStock <= 0) {
    return;
  }

  const cart = getCart(item.userId);

  const existingItem = cart.find((cartItem) => isSameLine(cartItem, item));

  if (existingItem) {
    const nextQuantity = existingItem.quantity + item.quantity;

    existingItem.quantity =
      existingItem.variantStock !== undefined
        ? Math.min(nextQuantity, existingItem.variantStock)
        : nextQuantity;
  } else {
    cart.push(
      item.variantStock !== undefined
        ? { ...item, quantity: Math.min(item.quantity, item.variantStock) }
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
    item.variantStock !== undefined ? Math.min(next, item.variantStock) : next;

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
 * DISCOUNT CALCULATION
 */
export function getDiscountedPrice(
  price: number,
  discount?: {
    type: "percent" | "fixed";
    value: number;
  }
) {
  if (!discount) return price;

  if (discount.type === "percent") {
    return price - (price * discount.value) / 100;
  }

  return Math.max(0, price - discount.value);
}

/**
 * CART TOTAL
 */
export function getCartTotal(userId?: string) {
  const cart = getCart(userId);

  return cart.reduce((total, item) => {
    const discountedPrice = getDiscountedPrice(
      item.price,
      item.discount
    );

    return total + discountedPrice * item.quantity;
  }, 0);
}

/**
 * FINAL PRICE (single product)
 */
export function getFinalPrice(
  price: number,
  discount?: {
    type: "percent" | "fixed";
    value: number;
  }
) {
  if (!discount) return price;

  if (discount.type === "percent") {
    return price - (price * discount.value) / 100;
  }

  return Math.max(0, price - discount.value);
}