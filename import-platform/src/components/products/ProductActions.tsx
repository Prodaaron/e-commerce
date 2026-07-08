"use client";

import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase/config";
import { addToCart } from "@/lib/cart/cart";
import AddToCartButton from "@/components/cart/AddToCartButton";
import { Product, ProductVariant } from "@/types/product";
import { getVariantLabel } from "@/utils/variantLabel";

interface Props {
  product: Product;
  selectedVariant?: ProductVariant | null;
  disabled?: boolean;
}

export default function ProductActions({
  product,
  selectedVariant,
  disabled,
}: Props) {
  const router = useRouter();
  const hasVariants = !!product.variants && product.variants.length > 0;

  // Stock ceiling for this line: the selected variant's stock if this
  // is a variant product, otherwise the simple product's own stock
  // (undefined if untracked, meaning no client-side cap is applied).
  const effectiveStock = hasVariants ? selectedVariant?.stock : product.stock;

  const handleOrderNow = async () => {
    const user = auth.currentUser;

    if (!user) {
      alert("Please log in first");
      router.push("/auth/login");
      return;
    }

    if (hasVariants && !selectedVariant) {
      alert("Please select all options first");
      return;
    }

    addToCart({
      productId: product.id,
      title: product.title,
      slug: product.slug,
      image: selectedVariant?.image || product.images[0] || "",
      price: product.price,
      discount: product.discount,
      quantity: 1,
      userId: user.uid,

      variantId: selectedVariant?.id,
      variantSku: selectedVariant?.sku,
      variantLabel: getVariantLabel(product, selectedVariant),
      variantAttributes: selectedVariant?.attributes,
      stock: effectiveStock,
      bulkPricingTiers: product.bulkPricingTiers,
    });

    router.push("/cart");
  };

  return (
    <div>
      <button
        onClick={handleOrderNow}
        className="buy-button"
        disabled={disabled}
      >
        Order Now
      </button>

      <AddToCartButton
        product={product}
        selectedVariant={selectedVariant}
        disabled={disabled}
      />
    </div>
  );
}