import { Product, ProductVariant } from "@/types/product";

/**
 * Renders a variant's selected attribute values as a human-readable
 * label using the product's own attribute order/labels, e.g.
 * "Black / 42" for { color: "Black", size: "42" }.
 *
 * Single source of truth for this so the cart, order pages, and
 * product actions all display variants identically instead of each
 * formatting it slightly differently.
 */
export function getVariantLabel(
  product: Pick<Product, "attributes">,
  variant?: ProductVariant | null
): string | undefined {
  if (!variant) return undefined;

  const values = (product.attributes ?? [])
    .map((attr) => variant.attributes[attr.key])
    .filter(Boolean);

  return values.length > 0 ? values.join(" / ") : undefined;
}
