"use client";

import type { ChangeEvent } from "react";
import { useMemo, useState } from "react";
import { createProduct } from "@/lib/firebase/products";
import { useRouter } from "next/navigation";
import { generateSlug } from "@/utils/generateSlug";
import { uploadImageToImageKit } from "@/lib/imagekit/upload";
import {
  PRODUCT_CATEGORY_LIST,
  getCategoryDefinition,
} from "@/constants/productCategories";
import { generateVariants, mergeVariants } from "@/utils/generateVariants";
import BulkPricingTierEditor from "@/components/admin/BulkPricingTierEditor";
import type {
  BulkPricingTier,
  ProductAttribute,
  ProductCategory,
  ProductVariant,
} from "@/types/product";

interface ProductFormState {
  title: string;
  slug: string;
  description: string;
  price: number;
  stock: number;
  images: string;
  category: ProductCategory | "";
  featured: boolean;
  status: "active" | "draft";
  discountType: "none" | "percent" | "fixed";
  discountValue: number;
}

export default function CreateProductPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState<ProductFormState>({
    title: "",
    slug: "",
    description: "",
    price: 0,
    stock: 0,
    images: "",
    category: "",
    featured: false,
    status: "active",
    discountType: "none",
    discountValue: 0,
  });

  // Raw, unparsed text the admin is typing per attribute key, e.g.
  // { color: "Black, White" }. Kept separate from the parsed
  // `attributes` below so the input reflects exactly what was typed
  // (including a trailing comma while mid-typing the next value) —
  // parsing/collapsing this on every keystroke was overwriting the
  // field's own value and made it impossible to enter more than one.
  const [attributeInputs, setAttributeInputs] = useState<
    Record<string, string>
  >({});

  // Parsed attribute definitions + values, committed only when the
  // admin clicks "Generate Variants". This is what actually gets
  // submitted and drives the variant table headers.
  const [attributes, setAttributes] = useState<ProductAttribute[]>([]);

  // Generated variant combinations, editable by the admin
  // (stock / sku / active) before submit.
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  // Distributor-only bulk pricing tiers. Independent of variants --
  // applies to the base product price regardless of variant.
  const [bulkPricingTiers, setBulkPricingTiers] = useState<BulkPricingTier[]>(
    []
  );

  const categoryDefinition = useMemo(
    () => (form.category ? getCategoryDefinition(form.category) : undefined),
    [form.category]
  );

  function handleChange(e: any) {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handleCategoryChange(e: ChangeEvent<HTMLSelectElement>) {
    const key = e.target.value as ProductCategory | "";

    setForm((prev) => ({ ...prev, category: key }));

    // Reset attributes/variants to match the newly selected
    // category's attribute definitions. Existing variants are
    // discarded since a category change invalidates the old
    // attribute set.
    setAttributeInputs({});
    setAttributes([]);
    setVariants([]);
  }

  // Purely stores whatever was typed, unmodified. Parsing into a
  // values array happens only in handleGenerateVariants, so a
  // trailing "," while typing the next value is never stripped out
  // from under the admin.
  function handleAttributeInputChange(attrKey: string, raw: string) {
    setAttributeInputs((prev) => ({ ...prev, [attrKey]: raw }));
  }

  function handleGenerateVariants() {
    if (!categoryDefinition) return;

    const parsedAttributes: ProductAttribute[] = categoryDefinition.attributes.map(
      (def) => ({
        key: def.key,
        label: def.label,
        values: (attributeInputs[def.key] ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      })
    );

    setAttributes(parsedAttributes);

    const fresh = generateVariants(parsedAttributes, {
      baseSku: form.slug || generateSlug(form.title) || "SKU",
    });

    // Preserve any stock/sku/active edits the admin already made
    // for combinations that still exist after regenerating.
    setVariants((prev) => mergeVariants(prev, fresh));
  }

  function handleVariantFieldChange(
    id: string,
    field: "sku" | "stock" | "active",
    value: string | number | boolean
  ) {
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: value } : v))
    );
  }

  function addImageUrl(url: string) {
    setForm((prev) => ({
      ...prev,
      images: prev.images ? `${prev.images}, ${url}` : url,
    }));
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);

    if (files.length === 0) return;

    setUploading(true);

    try {
      const urls = await Promise.all(
        files.map((file) => uploadImageToImageKit(file))
      );

      urls.forEach(addImageUrl);
    } catch (err) {
      console.error(err);
      alert("Failed to upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: any) {
    e.preventDefault();
    setLoading(true);

    try {
      const images = form.images
        .split(",")
        .map((img) => img.trim())
        .filter(Boolean);

      // Only include attributes that have at least one value entered,
      // and only include variants/attributes at all if the admin
      // actually generated variants. This keeps simple (non-variant)
      // product creation identical to the legacy behavior.
      const usedAttributes = attributes.filter((a) => a.values.length > 0);

      await createProduct({
        sellerId: "admin",
        title: form.title,
        slug: form.slug || generateSlug(form.title),
        description: form.description,
        price: Number(form.price),
        images,
        category: form.category,
        featured: form.featured,
        status: form.status,
        ...(form.discountType !== "none"
          ? {
              discount: {
                type: form.discountType,
                value: Number(form.discountValue),
              },
            }
          : {}),
        ...(usedAttributes.length > 0 ? { attributes: usedAttributes } : {}),
        ...(variants.length > 0
          ? { variants }
          : { stock: Number(form.stock) || 0 }),
        ...(bulkPricingTiers.length > 0 ? { bulkPricingTiers } : {}),
      });

      router.push("/admin/products");
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="admin-form">
      <h1>Create Product</h1>

      <input name="title" placeholder="Title" onChange={handleChange} />

      <input name="slug" placeholder="Slug" onChange={handleChange} />

      <textarea
        name="description"
        placeholder="Description"
        onChange={handleChange}
      />

      <input
        name="price"
        type="number"
        placeholder="Price"
        onChange={handleChange}
      />

      {variants.length === 0 && (
        <input
          name="stock"
          type="number"
          placeholder="Stock"
          value={form.stock}
          onChange={handleChange}
        />
      )}

      <input
        name="images"
        value={form.images}
        placeholder="Image URLs (comma separated)"
        onChange={handleChange}
      />

      <label className="admin-upload-field">
        Upload Product Images
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageUpload}
          disabled={uploading}
        />
      </label>

      {uploading && <p>Uploading images...</p>}

      <select
        name="category"
        value={form.category}
        onChange={handleCategoryChange}
      >
        <option value="">Select a category</option>
        {PRODUCT_CATEGORY_LIST.map((cat) => (
          <option key={cat.key} value={cat.key}>
            {cat.label}
          </option>
        ))}
      </select>

      {/* VARIANT BUILDER */}
      {categoryDefinition && categoryDefinition.attributes.length > 0 && (
        <div className="variant-builder">
          <h3>Variants</h3>
          <p className="variant-builder-hint">
            Enter comma-separated values for each attribute, then generate
            every combination. Leave all attributes empty to create a simple
            (single-SKU) product instead.
          </p>

          {categoryDefinition.attributes.map((attr) => (
            <div className="variant-attribute-row" key={attr.key}>
              <label htmlFor={`attr-${attr.key}`}>{attr.label}</label>
              <input
                id={`attr-${attr.key}`}
                type="text"
                placeholder={`e.g. ${
                  attr.key === "color"
                    ? "Black, White, Red"
                    : attr.key === "size"
                    ? "40, 41, 42"
                    : "value1, value2"
                }`}
                value={attributeInputs[attr.key] ?? ""}
                onChange={(e) =>
                  handleAttributeInputChange(attr.key, e.target.value)
                }
              />
            </div>
          ))}

          <button
            type="button"
            className="variant-generate-btn"
            onClick={handleGenerateVariants}
            disabled={Object.values(attributeInputs).every(
              (v) => !v.trim()
            )}
          >
            Generate Variants
          </button>

          {variants.length > 0 && (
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
                  {variants.map((variant) => (
                    <tr key={variant.id}>
                      {attributes.map((attr) => (
                        <td key={attr.key}>
                          {variant.attributes[attr.key] ?? "—"}
                        </td>
                      ))}
                      <td>
                        <input
                          type="text"
                          value={variant.sku}
                          onChange={(e) =>
                            handleVariantFieldChange(
                              variant.id,
                              "sku",
                              e.target.value
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={variant.stock}
                          onChange={(e) =>
                            handleVariantFieldChange(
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
                            handleVariantFieldChange(
                              variant.id,
                              "active",
                              e.target.checked
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DISCOUNT SYSTEM */}
      <select name="discountType" onChange={handleChange}>
        <option value="none">No Discount</option>
        <option value="percent">Percent %</option>
        <option value="fixed">Fixed Amount</option>
      </select>

      {form.discountType !== "none" && (
        <input
          name="discountValue"
          type="number"
          placeholder="Discount Value"
          onChange={handleChange}
        />
      )}

      {/* BULK / DISTRIBUTOR PRICING */}
      <div className="variant-builder">
        <h3>Bulk Pricing (Certified Distributors Only)</h3>
        <p className="variant-builder-hint">
          Quantity price breaks that only apply to approved certified
          distributors -- regular customers never see or get these prices.
        </p>

        <BulkPricingTierEditor
          tiers={bulkPricingTiers}
          onChange={setBulkPricingTiers}
        />
      </div>

      <label>
        <input type="checkbox" name="featured" onChange={handleChange} />
        Featured
      </label>

      <button disabled={loading}>
        {loading ? "Creating..." : "Create Product"}
      </button>
    </form>
  );
}
