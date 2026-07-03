"use client";

import { useMemo, useState } from "react";
import { Product, ProductVariant } from "@/types/product";
import VariantSelector from "./VariantSelector";
import ProductActions from "./ProductActions";

interface Props {
  product: Product;
}

function findMatchingVariant(
  variants: ProductVariant[],
  selection: Record<string, string>
): ProductVariant | undefined {
  return variants.find((variant) =>
    Object.entries(selection).every(
      ([key, value]) => variant.attributes[key] === value
    )
  );
}

export default function ProductPurchasePanel({ product }: Props) {
  const hasVariants = !!product.variants && product.variants.length > 0;
  const attributes = product.attributes ?? [];

  const [selection, setSelection] = useState<Record<string, string>>({});

  const isSelectionComplete =
    !hasVariants || attributes.every((attr) => Boolean(selection[attr.key]));

  const selectedVariant = useMemo(() => {
    if (!hasVariants || !isSelectionComplete) return undefined;
    return findMatchingVariant(product.variants!, selection);
  }, [hasVariants, isSelectionComplete, product.variants, selection]);

  const isOutOfStock =
    hasVariants &&
    isSelectionComplete &&
    (!selectedVariant || !selectedVariant.active || selectedVariant.stock <= 0);

  const actionsDisabled = hasVariants && (!isSelectionComplete || isOutOfStock);

  return (
    <div className="product-purchase-panel">
      {hasVariants && (
        <VariantSelector
          product={product}
          selection={selection}
          onSelectionChange={setSelection}
        />
      )}

      {hasVariants && (
        <p
          className={
            isOutOfStock
              ? "variant-stock-status variant-stock-status-out"
              : "variant-stock-status"
          }
        >
          {!isSelectionComplete
            ? "Select all options to continue"
            : !selectedVariant
            ? "This combination is not available"
            : !selectedVariant.active
            ? "This option is currently unavailable"
            : selectedVariant.stock <= 0
            ? "Out of stock"
            : selectedVariant.stock <= 5
            ? `Only ${selectedVariant.stock} left in stock`
            : "In stock"}
        </p>
      )}

      <ProductActions
        product={product}
        selectedVariant={hasVariants ? selectedVariant ?? null : null}
        disabled={actionsDisabled}
      />
    </div>
  );
}
