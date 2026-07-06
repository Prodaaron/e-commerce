import { db, auth } from "@/lib/firebase/config";
import {
  runTransaction,
  doc,
  collection,
  serverTimestamp,
  DocumentSnapshot,
} from "firebase/firestore";
import { getCart, clearCart } from "@/lib/cart/cart";
import { OrderDeliveryInfo, OrderItem } from "@/types/order";
import { Product, ProductVariant } from "@/types/product";
import { CartItem } from "@/types/cart";

function computeTotal(items: OrderItem[]) {
  return items.reduce((sum, item) => {
    const finalPrice = item.discount
      ? item.discount.type === "percent"
        ? item.price - (item.price * item.discount.value) / 100
        : item.price - item.discount.value
      : item.price;

    return sum + finalPrice * item.quantity;
  }, 0);
}

function describeCartItem(item: CartItem) {
  return item.variantLabel ? `${item.title} (${item.variantLabel})` : item.title;
}

/**
 * Places an order from the current cart as a single atomic Firestore
 * transaction: every affected product doc is read, each ordered
 * variant's stock is validated and decremented, and the order is
 * created -- all in the same transaction, so it either fully commits
 * or fully fails together. This is what actually prevents two
 * concurrent checkouts from both taking the last unit of the same
 * variant; without a transaction, two reads could both see stock=1
 * and both proceed.
 *
 * Simple (non-variant) products have no stock field yet, so they're
 * skipped here -- see roadmap item 8 for general inventory tracking.
 */
export async function createOrderFromCart(
  deliveryInfo?: OrderDeliveryInfo
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("User not authenticated");
  }

  const cart = getCart(user.uid);

  if (cart.length === 0) {
    throw new Error("Cart is empty");
  }

  const orderRef = doc(collection(db, "orders"));

  const orderId = await runTransaction(db, async (transaction) => {
    // ---- READ PHASE ----
    // Firestore transactions require all reads before any writes, and
    // several cart lines (different variants) can share one product
    // doc, so read each distinct product exactly once.
    const productIds = Array.from(new Set(cart.map((item) => item.productId)));
    const productRefs = new Map(
      productIds.map((id) => [id, doc(db, "products", id)] as const)
    );
    const productSnaps = new Map<string, DocumentSnapshot>();

    for (const [productId, ref] of productRefs) {
      const snap = await transaction.get(ref);

      if (!snap.exists()) {
        const item = cart.find((i) => i.productId === productId);
        throw new Error(
          `"${item ? describeCartItem(item) : productId}" is no longer available.`
        );
      }

      productSnaps.set(productId, snap);
    }

    // ---- VALIDATE + DECREMENT PHASE ----
    // Working copies of each affected product's variants array, so
    // multiple cart lines against the same product accumulate their
    // decrements before a single write per product.
    const pendingVariants = new Map<string, ProductVariant[]>();

    for (const item of cart) {
      if (!item.variantId) continue; // simple product: no stock to check

      const data = productSnaps.get(item.productId)!.data() as Product;
      const variants =
        pendingVariants.get(item.productId) ??
        (Array.isArray(data.variants) ? [...data.variants] : []);

      const variantIndex = variants.findIndex((v) => v.id === item.variantId);

      if (variantIndex === -1) {
        throw new Error(`"${describeCartItem(item)}" is no longer available.`);
      }

      const variant = variants[variantIndex];

      if (!variant.active) {
        throw new Error(`"${describeCartItem(item)}" is no longer available.`);
      }

      if (variant.stock < item.quantity) {
        throw new Error(
          variant.stock <= 0
            ? `"${describeCartItem(item)}" just sold out.`
            : `Only ${variant.stock} left of "${describeCartItem(item)}" -- please lower the quantity.`
        );
      }

      variants[variantIndex] = {
        ...variant,
        stock: variant.stock - item.quantity,
      };
      pendingVariants.set(item.productId, variants);
    }

    // ---- WRITE PHASE ----
    for (const [productId, variants] of pendingVariants) {
      transaction.update(productRefs.get(productId)!, {
        variants,
        updatedAt: serverTimestamp(),
      });
    }

    const items: OrderItem[] = cart.map((item) => ({
      productId: item.productId,
      title: item.title,
      price: item.price,
      quantity: item.quantity,
      ...(item.discount ? { discount: item.discount } : {}),
      ...(item.variantId ? { variantId: item.variantId } : {}),
      ...(item.variantSku ? { variantSku: item.variantSku } : {}),
      ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
      ...(item.variantAttributes
        ? { variantAttributes: item.variantAttributes }
        : {}),
    }));

    transaction.set(orderRef, {
      customerId: user.uid,
      items,
      totalAmount: computeTotal(items),
      status: "pending_payment",
      ...(deliveryInfo ? { deliveryInfo } : {}),
      timeline: [
        {
          status: "pending_payment",
          // serverTimestamp() isn't allowed inside array elements,
          // only on top-level/nested map fields -- matches the
          // pre-existing pattern this replaced.
          createdAt: new Date(),
          updatedBy: user.uid,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return orderRef.id;
  });

  clearCart(user.uid);

  return orderId;
}