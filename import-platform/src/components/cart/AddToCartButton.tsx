"use client";

import { addToCart } from "@/lib/cart/cart";
import { Product, ProductVariant } from "@/types/product";
import { auth } from "@/lib/firebase/config";
import { useRouter } from "next/navigation";
import { getVariantLabel } from "@/utils/variantLabel";

interface AddToCartButtonProps {
  product: Product;
  selectedVariant?: ProductVariant | null;
  disabled?: boolean;
}

export default function AddToCartButton({
  product,
  selectedVariant,
  disabled,
}: AddToCartButtonProps) {
  const router = useRouter();
  const hasVariants = !!product.variants && product.variants.length > 0;

  const effectiveStock = hasVariants ? selectedVariant?.stock : product.stock;

  const handleAddToCart = () => {
    const user = auth.currentUser;

    if (!user) {
      alert("Please log in to add items to cart");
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

      // ✅ THIS is the correct field now
      userId: user.uid,

      variantId: selectedVariant?.id,
      variantSku: selectedVariant?.sku,
      variantLabel: getVariantLabel(product, selectedVariant),
      variantAttributes: selectedVariant?.attributes,
      stock: effectiveStock,
      bulkPricingTiers: product.bulkPricingTiers,
    });

    alert("Added to cart");
  };

  return (
    <button
      onClick={handleAddToCart}
      className="btn-primary"
      disabled={disabled}
    >
      Add To Cart
    </button>
  );
}