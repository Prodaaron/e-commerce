"use client";

import { useEffect, useState } from "react";
import { Product, ProductVariant } from "@/types/product";
import { updateProduct } from "@/lib/firebase/products";
import VariantStockEditor from "./VariantStockEditor";

interface Props {
  products: Product[];
}

const THRESHOLD_STORAGE_KEY = "arosa-admin-low-stock-threshold";

export default function InventoryTable({ products }: Props) {
  const [items, setItems] = useState<Product[]>(products);
  const [threshold, setThreshold] = useState(5);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  // Threshold is a per-admin display preference, not shop data, so
  // it's kept in localStorage rather than Firestore -- simplest thing
  // that persists across reloads for this browser.
  useEffect(() => {
    const stored = window.localStorage.getItem(THRESHOLD_STORAGE_KEY);
    const parsed = stored ? Number(stored) : NaN;

    if (!Number.isNaN(parsed) && parsed > 0) {
      setThreshold(parsed);
    }
  }, []);

  function handleThresholdChange(value: number) {
    const next = value > 0 ? value : 1;
    setThreshold(next);
    window.localStorage.setItem(THRESHOLD_STORAGE_KEY, String(next));
  }

  function updateLocalVariants(productId: string, variants: ProductVariant[]) {
    setItems((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, variants } : p))
    );
  }

  function updateLocalStock(productId: string, stock: number) {
    setItems((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, stock } : p))
    );
  }

  async function handleSave(
    product: Product,
    data: Partial<Product>
  ) {
    setSavingId(product.id);
    setSavedId(null);

    try {
      await updateProduct(product.id, data);
      setSavedId(product.id);
    } catch (err) {
      console.error(err);
      alert("Failed to save. Please try again.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="inventory-list">
      <div className="inventory-threshold">
        <label htmlFor="threshold">Low stock threshold:</label>
        <input
          id="threshold"
          type="number"
          min={1}
          value={threshold}
          onChange={(e) => handleThresholdChange(Number(e.target.value))}
        />
      </div>

      {items.map((product) => {
        const hasVariants = !!product.variants && product.variants.length > 0;
        const isSaving = savingId === product.id;

        return (
          <div key={product.id} className="inventory-product">
            <div className="inventory-product-header">
              <h3>{product.title}</h3>
              <a href={`/admin/products/edit/${product.id}`}>Edit product</a>
            </div>

            {hasVariants ? (
              <>
                <VariantStockEditor
                  attributes={product.attributes ?? []}
                  variants={product.variants!}
                  lowStockThreshold={threshold}
                  onChange={(next) => updateLocalVariants(product.id, next)}
                />
                <button
                  type="button"
                  className="admin-primary-button"
                  onClick={() =>
                    handleSave(product, { variants: product.variants ?? [] })
                  }
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save"}
                </button>
              </>
            ) : product.stock === undefined ? (
              <p className="variant-builder-hint">
                Stock not tracked for this product.
              </p>
            ) : (
              <div
                className={
                  product.stock <= 0
                    ? "inventory-simple-row inventory-row-out"
                    : product.stock <= threshold
                    ? "inventory-simple-row inventory-row-low"
                    : "inventory-simple-row"
                }
              >
                <label>
                  Stock:
                  <input
                    type="number"
                    value={product.stock}
                    onChange={(e) =>
                      updateLocalStock(product.id, Number(e.target.value))
                    }
                  />
                </label>

                <button
                  type="button"
                  className="admin-primary-button"
                  onClick={() =>
                    handleSave(product, { stock: product.stock ?? 0 })
                  }
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save"}
                </button>
              </div>
            )}

            {savedId === product.id && (
              <span className="inventory-saved">Saved ✓</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
