// src/utils/generateVariants.ts
//
// Generates every ProductVariant combination (Cartesian product) from
// a product's selected attribute values.
//
// Example:
//   attributes = [
//     { key: "color", label: "Color", values: ["Black", "White"] },
//     { key: "size",  label: "Size",  values: ["40", "41"] },
//   ]
//
//   -> 4 variants: (Black,40) (Black,41) (White,40) (White,41)

import type { ProductAttribute, ProductVariant } from "@/types/product";

function slugifyValue(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

function cartesianProduct(
  attributes: ProductAttribute[]
): Record<string, string>[] {
  return attributes.reduce<Record<string, string>[]>(
    (combinations, attribute) => {
      const values = attribute.values.map((v) => v.trim()).filter(Boolean);

      if (values.length === 0) return combinations;

      const next: Record<string, string>[] = [];

      for (const combo of combinations) {
        for (const value of values) {
          next.push({ ...combo, [attribute.key]: value });
        }
      }

      return next;
    },
    [{}]
  );
}

export interface GenerateVariantsOptions {
  // Prefixed onto every generated SKU, e.g. product slug or short code.
  baseSku?: string;
  // Default stock for newly generated variants. Defaults to 0.
  defaultStock?: number;
}

/**
 * Generates every variant combination from a product's attribute
 * values. Attributes with no values are ignored. Existing variants
 * are NOT preserved by this function — callers that need to merge
 * with previously-edited stock/SKU/active data should do so
 * themselves (e.g. by matching on `attributes`).
 */
export function generateVariants(
  attributes: ProductAttribute[],
  options: GenerateVariantsOptions = {}
): ProductVariant[] {
  const usableAttributes = attributes.filter(
    (attr) => attr.values.filter((v) => v.trim()).length > 0
  );

  if (usableAttributes.length === 0) return [];

  const combinations = cartesianProduct(usableAttributes);
  const { baseSku = "SKU", defaultStock = 0 } = options;

  return combinations.map((attrs) => {
    const suffix = usableAttributes
      .map((attr) => slugifyValue(attrs[attr.key]))
      .join("-");

    return {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sku: `${baseSku}-${suffix}`,
      attributes: attrs,
      stock: defaultStock,
      active: true,
    };
  });
}

/**
 * Merges freshly generated variants with a previous variant list so
 * that admin-edited fields (stock, sku, active, image) survive
 * regenerating combinations (e.g. after adding a new attribute
 * value). Matching is done by attribute combination, not by id.
 */
export function mergeVariants(
  previous: ProductVariant[],
  regenerated: ProductVariant[]
): ProductVariant[] {
  const key = (attrs: Record<string, string>) =>
    Object.entries(attrs)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join("|");

  const previousByKey = new Map(
    previous.map((variant) => [key(variant.attributes), variant])
  );

  return regenerated.map((variant) => {
    const existing = previousByKey.get(key(variant.attributes));
    return existing ? { ...variant, ...existing, id: existing.id } : variant;
  });
}
