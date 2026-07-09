"use client";

import { useMemo, useState } from "react";
import { Product, ProductVariant } from "@/types/product";
import VariantSelector from "./VariantSelector";
import ProductActions from "./ProductActions";
import { useAuth } from "@/hooks/useAuth";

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
  const { user } = useAuth();
  const isDistributor = user?.distributorStatus === "approved";
  const hasBulkTiers = !!product.bulkPricingTiers && product.bulkPricingTiers.length > 0;

  const hasVariants = !!product.variants && product.variants.length > 0;
  const attributes = product.attributes ?? [];

  const [selection, setSelection] = useState<Record<string, string>>({});

  const isSelectionComplete =
    !hasVariants || attributes.every((attr) => Boolean(selection[attr.key]));

  const selectedVariant = useMemo(() => {
    if (!hasVariants || !isSelectionComplete) return undefined;
    return findMatchingVariant(product.variants!, selection);
  }, [hasVariants, isSelectionComplete, product.variants, selection]);

  const isVariantOutOfStock =
    hasVariants &&
    isSelectionComplete &&
    (!selectedVariant || !selectedVariant.active || selectedVariant.stock <= 0);

  // Simple products only have a stock ceiling to check if it's
  // actually tracked (product.stock is undefined on legacy/untracked
  // products, which stay unrestricted like before this feature).
  const isSimpleOutOfStock =
    !hasVariants && product.stock !== undefined && product.stock <= 0;

  const actionsDisabled =
    (hasVariants && (!isSelectionComplete || isVariantOutOfStock)) ||
    isSimpleOutOfStock;

  const showSimpleStockStatus = !hasVariants && product.stock !== undefined;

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
            isVariantOutOfStock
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

      {showSimpleStockStatus && (
        <p
          className={
            isSimpleOutOfStock
              ? "variant-stock-status variant-stock-status-out"
              : "variant-stock-status"
          }
        >
          {isSimpleOutOfStock
            ? "Out of stock"
            : product.stock! <= 5
            ? `Only ${product.stock} left in stock`
            : "In stock"}
        </p>
      )}

      {hasBulkTiers && isDistributor && (
        <div className="bulk-pricing-panel">
          <h4>Your Distributor Pricing</h4>
          <table className="bulk-pricing-table">
            <tbody>
              {product.bulkPricingTiers!
                .slice()
                .sort((a, b) => a.minQuantity - b.minQuantity)
                .map((tier) => (
                  <tr key={tier.minQuantity}>
                    <td>{tier.minQuantity}+ units</td>
                    <td>{tier.price.toLocaleString()} ETB each</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {hasBulkTiers && !isDistributor && (
        <p className="bulk-pricing-teaser">
          Certified distributors get bulk pricing on this product.{" "}
          <a href="/account/distributor">Apply now</a>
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
