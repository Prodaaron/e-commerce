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
}