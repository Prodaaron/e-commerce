"use client";

import { ProductAttribute, ProductVariant } from "@/types/product";

interface Props {
  attributes: ProductAttribute[];
  variants: ProductVariant[];
  onChange: (next: ProductVariant[]) => void;
  lowStockThreshold?: number;
}

/**
 * Editable stock/SKU/active table for a product's existing variants.
 * Deliberately does NOT support adding/removing combinations -- that
 * stays the create page's job (generate from attributes). This is
 * only for adjusting what already exists: restocking, deactivating a
 * sold-out combination, fixing a SKU typo.
 */
export default function VariantStockEditor({
  attributes,
  variants,
  onChange,
  lowStockThreshold = 5,
}: Props) {
  function handleFieldChange(
    id: string,
    field: "sku" | "stock" | "active",
    value: string | number | boolean
  ) {
    onChange(
      variants.map((v) => (v.id === id ? { ...v, [field]: value } : v))
    );
  }

  if (variants.length === 0) {
    return <p className="variant-builder-hint">No variants yet.</p>;
  }

  return (
    <div className="variant-table-wrap">
      <table className="variant-table">
        <thead>
          <tr>
            {attributes.map((attr) => (
              <th key={attr.key}>{attr.label}</th>
            ))}
            <th>SKU</th>
            <th>Stock</th>
            <th>Active</th>
          </tr>
        </thead>
        <tbody>
          {variants.map((variant) => {
            const isLow = variant.stock > 0 && variant.stock <= lowStockThreshold;
            const isOut = variant.stock <= 0;

            return (
              <tr
                key={variant.id}
                className={
                  isOut
                    ? "inventory-row-out"
                    : isLow
                    ? "inventory-row-low"
                    : undefined
                }
              >
                {attributes.map((attr) => (
                  <td key={attr.key}>{variant.attributes[attr.key] ?? "—"}</td>
                ))}
                <td>
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) =>
                      handleFieldChange(variant.id, "sku", e.target.value)
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={variant.stock}
                    onChange={(e) =>
                      handleFieldChange(
                        variant.id,
                        "stock",
                        Number(e.target.value)
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={variant.active}
                    onChange={(e) =>
                      handleFieldChange(variant.id, "active", e.target.checked)
                    }
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
