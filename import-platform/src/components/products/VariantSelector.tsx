"use client";

import { Product } from "@/types/product";

interface Props {
  product: Pick<Product, "attributes">;
  selection: Record<string, string>;
  onSelectionChange: (next: Record<string, string>) => void;
}

export default function VariantSelector({
  product,
  selection,
  onSelectionChange,
}: Props) {
  const attributes = product.attributes ?? [];

  if (attributes.length === 0) return null;

  return (
    <div className="variant-selector">
      {attributes.map((attr) => (
        <div className="variant-selector-row" key={attr.key}>
          <label htmlFor={`variant-${attr.key}`}>{attr.label}</label>

          <select
            id={`variant-${attr.key}`}
            value={selection[attr.key] ?? ""}
            onChange={(e) =>
              onSelectionChange({ ...selection, [attr.key]: e.target.value })
            }
          >
            <option value="">Select {attr.label}</option>
            {attr.values.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
