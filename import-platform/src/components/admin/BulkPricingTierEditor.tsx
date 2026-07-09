"use client";

import { BulkPricingTier } from "@/types/product";

interface Props {
  tiers: BulkPricingTier[];
  onChange: (next: BulkPricingTier[]) => void;
}

export default function BulkPricingTierEditor({ tiers, onChange }: Props) {
  function updateTier(
    index: number,
    field: "minQuantity" | "price",
    value: number
  ) {
    onChange(tiers.map((t, i) => (i === index ? { ...t, [field]: value } : t)));
  }

  function addTier() {
    const lastQty = tiers.length > 0 ? tiers[tiers.length - 1].minQuantity : 0;
    onChange([...tiers, { minQuantity: lastQty + 10, price: 0 }]);
  }

  function removeTier(index: number) {
    onChange(tiers.filter((_, i) => i !== index));
  }

  return (
    <div className="bulk-tier-editor">
      {tiers.length === 0 && (
        <p className="variant-builder-hint">
          No bulk pricing tiers yet. Only approved distributors ever see or
          get bulk pricing -- regular customers always pay the standard
          price.
        </p>
      )}

      {tiers.map((tier, index) => (
        <div className="bulk-tier-row" key={index}>
          <label>
            Min quantity
            <input
              type="number"
              min={1}
              value={tier.minQuantity}
              onChange={(e) =>
                updateTier(index, "minQuantity", Number(e.target.value))
              }
            />
          </label>

          <label>
            Unit price (ETB)
            <input
              type="number"
              min={0}
              value={tier.price}
              onChange={(e) =>
                updateTier(index, "price", Number(e.target.value))
              }
            />
          </label>

          <button
            type="button"
            className="bulk-tier-remove-btn"
            onClick={() => removeTier(index)}
          >
            Remove
          </button>
        </div>
      ))}

      <button
        type="button"
        className="variant-generate-btn"
        onClick={addTier}
      >
        Add pricing tier
      </button>
    </div>
  );
}
