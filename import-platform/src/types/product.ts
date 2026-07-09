import type { ProductCategoryKey } from "@/constants/productCategories";

/* -----------------------------
   Category
   ------------------------------
   ProductCategory mirrors the keys defined in
   src/constants/productCategories.ts (the single source of truth
   for which categories exist and which attributes each one has).

   NOTE: `Product.category` below is intentionally kept as `string`
   (not `ProductCategory`) for backwards compatibility with existing
   Firestore documents that may hold free-text/legacy category values.
   New admin UI should constrain input to ProductCategory.
------------------------------ */
export type ProductCategory = ProductCategoryKey;

/* -----------------------------
   Status
------------------------------ */
export type ProductStatus = "active" | "draft" | "archived";

/* -----------------------------
   Attributes
   ------------------------------
   A ProductAttribute is the per-product instance of a category
   attribute (e.g. "Color") together with the concrete values the
   admin has entered for THIS product (e.g. ["Black", "White"]).
   These values are the input to generateVariants().
------------------------------ */
export interface ProductAttribute {
  key: string; // stable id, matches a CategoryAttributeDefinition key, e.g. "color"
  label: string; // display label, e.g. "Color"
  values: string[]; // admin-entered values for this product, e.g. ["Black", "White"]
}

/* -----------------------------
   Variants
   ------------------------------
   A ProductVariant is one combination produced by the Cartesian
   product of a product's ProductAttribute values (e.g.
   { color: "Black", size: "42" }).
------------------------------ */
export interface ProductVariant {
  id: string;
  sku: string;
  attributes: Record<string, string>; // e.g. { color: "Black", size: "42" }
  stock: number;
  active: boolean;
  image?: string; // planned: per-variant image support
}

/* -----------------------------
   Bulk / wholesale pricing
   ------------------------------
   Distributor-only quantity price breaks, e.g. "10+ units: 450 ETB
   each". Absolute unit price per tier, not a percent-off -- clearer
   for a business buyer and avoids ambiguity about stacking with the
   standalone `discount` field below (they don't stack: an approved
   distributor who meets a tier gets the tier price instead of the
   regular discounted price -- see utils/pricing.ts).

   Applies at the product level (uniform across all of a product's
   variants, if it has any) rather than per-variant in this pass.
------------------------------ */
export interface BulkPricingTier {
  minQuantity: number;
  price: number; // absolute unit price at/above minQuantity
}

export interface Product {
  id: string;

  sellerId: string;

  title: string;
  slug: string;

  description: string;

  price: number;

  images: string[];

  category: string;

  status: ProductStatus;

  featured: boolean;

  createdAt: Date;
  updatedAt: Date;

  discount?: {
    type: "percent" | "fixed";
    value: number;
  };

  // ---- Variant system (additive, backwards compatible) ----
  // Attribute definitions + entered values for this product.
  // Absent/undefined on legacy products, which have no variants.
  attributes?: ProductAttribute[];

  // Generated variant combinations. Absent/undefined means the
  // product is sold as a single SKU (legacy/simple product).
  variants?: ProductVariant[];

  // Stock for a simple (non-variant) product. Only meaningful when
  // `variants` is absent/empty -- a variant product tracks stock per
  // variant instead. Absent/undefined means stock isn't tracked for
  // this product (legacy behavior: unlimited / not enforced).
  stock?: number;

  // Distributor-only bulk pricing. Absent/undefined means this
  // product has no wholesale tiers -- approved distributors just pay
  // the regular (possibly discounted) price like anyone else.
  bulkPricingTiers?: BulkPricingTier[];
}