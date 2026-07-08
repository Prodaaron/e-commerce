export interface Discount {
  type: "percent" | "fixed";
  value: number;
}

export interface BulkTier {
  minQuantity: number;
  price: number;
}

/**
 * Applies a standard percent/fixed discount to a price. This was
 * previously duplicated as getDiscountedPrice AND getFinalPrice in
 * lib/cart/cart.ts (identical implementations) plus a third inline
 * copy in ProductCard -- all three now call this instead.
 */
export function getDiscountedPrice(price: number, discount?: Discount): number {
  if (!discount) return price;

  if (discount.type === "percent") {
    return price - (price * discount.value) / 100;
  }

  return Math.max(0, price - discount.value);
}

/**
 * Finds the best-matching bulk tier for a given quantity: the
 * highest minQuantity that the quantity still meets or exceeds.
 * Returns undefined if no tier applies (quantity too low, or no
 * tiers defined).
 */
export function getMatchingBulkTier(
  quantity: number,
  tiers?: BulkTier[]
): BulkTier | undefined {
  if (!tiers || tiers.length === 0) return undefined;

  return [...tiers]
    .filter((tier) => quantity >= tier.minQuantity)
    .sort((a, b) => b.minQuantity - a.minQuantity)[0];
}

/**
 * The actual per-unit price a buyer pays, accounting for bulk
 * distributor pricing when eligible.
 *
 * Bulk tier price and the standard discount do NOT stack -- if the
 * buyer is an approved distributor and quantity meets a tier, the
 * tier price is used as-is (it already represents the special
 * price); otherwise the regular (possibly discounted) price applies.
 *
 * `isDistributor` must come from a source the caller trusts. Product
 * display code can use the client's own auth state for this (fine,
 * it only affects what's *shown*), but the order transaction MUST
 * independently re-verify distributorStatus from Firestore before
 * calling this with isDistributor: true -- see
 * lib/orders/createOrderFromCart.ts.
 */
export function getUnitPrice(
  product: { price: number; discount?: Discount; bulkPricingTiers?: BulkTier[] },
  quantity: number,
  isDistributor: boolean
): number {
  if (isDistributor) {
    const tier = getMatchingBulkTier(quantity, product.bulkPricingTiers);
    if (tier) return tier.price;
  }

  return getDiscountedPrice(product.price, product.discount);
}
