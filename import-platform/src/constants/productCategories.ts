// src/constants/productCategories.ts
//
// Single source of truth describing every product category and the
// attributes admins can configure for it (e.g. Shoes -> Color + Size).
//
// This only defines WHICH attributes apply to a category. The actual
// values (e.g. which colors, which sizes) are entered per-product by
// the admin in the create/edit form — see ProductAttribute in
// src/types/product.ts.

export interface CategoryAttributeDefinition {
  key: string; // stable id, used as the key in ProductVariant.attributes
  label: string; // display label shown to the admin
}

export interface ProductCategoryDefinition {
  key: string;
  label: string;
  attributes: CategoryAttributeDefinition[];
}

const COLOR: CategoryAttributeDefinition = { key: "color", label: "Color" };
const SIZE: CategoryAttributeDefinition = { key: "size", label: "Size" };
const VOLUME: CategoryAttributeDefinition = { key: "volume", label: "Volume" };
const STORAGE: CategoryAttributeDefinition = { key: "storage", label: "Storage" };

export const PRODUCT_CATEGORIES = {
  shoes: {
    key: "shoes",
    label: "Shoes",
    attributes: [COLOR, SIZE],
  },
  clothing: {
    key: "clothing",
    label: "Clothing",
    attributes: [COLOR, SIZE],
  },
  bags: {
    key: "bags",
    label: "Bags",
    attributes: [COLOR],
  },
  perfume: {
    key: "perfume",
    label: "Perfume",
    attributes: [VOLUME],
  },
  electronics: {
    key: "electronics",
    label: "Electronics",
    attributes: [COLOR, STORAGE],
  },
} as const satisfies Record<string, ProductCategoryDefinition>;

export type ProductCategoryKey = keyof typeof PRODUCT_CATEGORIES;

// Convenience array for rendering <select> options etc.
export const PRODUCT_CATEGORY_LIST: ProductCategoryDefinition[] =
  Object.values(PRODUCT_CATEGORIES);

export function getCategoryDefinition(
  key: string
): ProductCategoryDefinition | undefined {
  return (PRODUCT_CATEGORIES as Record<string, ProductCategoryDefinition>)[
    key
  ];
}
