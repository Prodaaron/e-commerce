"use client";

import type { ChangeEvent } from "react";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  getDoc,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { uploadImageToImageKit } from "@/lib/imagekit/upload";
import VariantStockEditor from "@/components/admin/VariantStockEditor";
import BulkPricingTierEditor from "@/components/admin/BulkPricingTierEditor";
import type { BulkPricingTier, ProductAttribute, ProductVariant } from "@/types/product";

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState<any>({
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

  // Existing attribute definitions (read-only here -- adding/removing
  // attributes or regenerating combinations stays the create page's
  // job) and the editable variant list, if this product has any.
  const [attributes, setAttributes] = useState<ProductAttribute[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const hasVariants = variants.length > 0;

  const [bulkPricingTiers, setBulkPricingTiers] = useState<BulkPricingTier[]>(
    []
  );

  // LOAD PRODUCT
  useEffect(() => {
    async function fetchProduct() {
      const ref = doc(db, "products", id);
      const snap = await getDoc(ref);

      if (!snap.exists()) return;

      const data = snap.data();

      setForm({
        title: data.title || "",
        slug: data.slug || "",
        description: data.description || "",
        price: data.price || 0,
        stock: typeof data.stock === "number" ? data.stock : 0,
        images: (data.images || []).join(", "),
        category: data.category || "",
        featured: data.featured || false,
        status: data.status || "active",

        discountType: data.discount?.type || "none",
        discountValue: data.discount?.value || 0,
      });

      setAttributes(Array.isArray(data.attributes) ? data.attributes : []);
      setVariants(Array.isArray(data.variants) ? data.variants : []);
      setBulkPricingTiers(
        Array.isArray(data.bulkPricingTiers) ? data.bulkPricingTiers : []
      );
    }

    fetchProduct();
  }, [id]);

  function handleChange(e: any) {
    const { name, value, type, checked } = e.target;

    setForm((prev: any) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function addImageUrl(url: string) {
    setForm((prev: any) => ({
      ...prev,
      images: prev.images ? `${prev.images}, ${url}` : url,
    }));
  }

  async function handleImageUpload(
    e: ChangeEvent<HTMLInputElement>
  ) {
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

  async function handleUpdate(e: any) {
    e.preventDefault();
    setLoading(true);

    try {
      const ref = doc(db, "products", id);
      const images = form.images
        .split(",")
        .map((i: string) => i.trim())
        .filter(Boolean);

      await updateDoc(ref, {
        title: form.title,
        slug: form.slug,
        description: form.description,
        price: Number(form.price),
        images,
        category: form.category,
        featured: form.featured,
        status: form.status,

        discount:
          form.discountType === "none"
            ? null
            : {
                type: form.discountType,
                value: Number(form.discountValue),
              },

        ...(hasVariants
          ? { variants }
          : { stock: Number(form.stock) || 0 }),

        bulkPricingTiers,
      });

      router.push("/admin/products");
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  }

  return (
    <form onSubmit={handleUpdate} className="admin-form">
      <h1>Edit Product</h1>

      <input name="title" value={form.title} onChange={handleChange} />

      <input name="slug" value={form.slug} onChange={handleChange} />

      <textarea
        name="description"
        value={form.description}
        onChange={handleChange}
      />

      <input
        name="price"
        type="number"
        value={form.price}
        onChange={handleChange}
      />

      {hasVariants ? (
        <div className="variant-builder">
          <h3>Variants</h3>
          <p className="variant-builder-hint">
            Adjust stock, SKU, or active status for existing combinations.
            To add new attribute values or combinations, use the create page
            workflow instead.
          </p>

          <VariantStockEditor
            attributes={attributes}
            variants={variants}
            onChange={setVariants}
          />
        </div>
      ) : (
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

      <input
        name="category"
        value={form.category}
        onChange={handleChange}
      />

      {/* DISCOUNT */}
      <select
        name="discountType"
        value={form.discountType}
        onChange={handleChange}
      >
        <option value="none">No Discount</option>
        <option value="percent">Percent %</option>
        <option value="fixed">Fixed</option>
      </select>

      {form.discountType !== "none" && (
        <input
          name="discountValue"
          type="number"
          value={form.discountValue}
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
        <input
          type="checkbox"
          name="featured"
          checked={form.featured}
          onChange={handleChange}
        />
        Featured
      </label>

      <button disabled={loading}>
        {loading ? "Updating..." : "Update Product"}
      </button>
    </form>
  );
}