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
import { getUnitPrice } from "@/utils/pricing";

function describeCartItem(item: CartItem) {
  return item.variantLabel ? `${item.title} (${item.variantLabel})` : item.title;
}

/**
 * Places an order from the current cart as a single atomic Firestore
 * transaction: every affected product doc (and the buyer's own user
 * doc) is read, each ordered variant's stock (or a simple product's
 * own stock) is validated and decremented, price is independently
 * recomputed from the product doc, and the order is created -- all
 * in the same transaction, so it either fully commits or fully fails
 * together.
 *
 * PRICE IS NEVER TRUSTED FROM THE CART. `CartItem.price` and
 * `CartItem.bulkPricingTiers` are display-only snapshots for the
 * customer's own browser; this function ignores them entirely and
 * recomputes the real price from the product doc read inside this
 * transaction, using the buyer's distributorStatus as read from
 * their own user doc (also inside this transaction, not from
 * whatever the client claims). This closes two things at once: a
 * customer editing localStorage to check out at a fabricated price,
 * and a non-distributor faking distributor status to get bulk
 * pricing -- neither is possible here regardless of what the client
 * sends, because the client doesn't send a price at all anymore.
 *
 * A product with no stock field at all (legacy, created before
 * inventory tracking existed) is treated as untracked/unlimited, same
 * as before this feature.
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

  // Safety net behind the cart page's own guard (which pulls this
  // from the customer's profile and shouldn't let them get here
  // without it) -- never place an order with missing delivery info.
  if (
    !deliveryInfo?.fullName?.trim() ||
    !deliveryInfo?.phone?.trim() ||
    !deliveryInfo?.city?.trim() ||
    !deliveryInfo?.address?.trim()
  ) {
    throw new Error(
      "Please add your delivery details to your profile before ordering."
    );
  }

  const orderRef = doc(collection(db, "orders"));
  const buyerRef = doc(db, "users", user.uid);

  const orderId = await runTransaction(db, async (transaction) => {
    // ---- READ PHASE ----
    // Firestore transactions require all reads before any writes.
    // Read the buyer's own profile for their VERIFIED distributor
    // status (never trust anything the client sends for this), plus
    // each distinct product doc referenced by the cart (once per
    // product, even if multiple variants of it are in the cart).
    const buyerSnap = await transaction.get(buyerRef);
    const isDistributor =
      buyerSnap.exists() &&
      buyerSnap.data().distributorStatus === "approved";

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

    // Total quantity per product across all its cart lines (e.g. all
    // variants combined) -- bulk tier eligibility is based on this,
    // not on a single line's quantity, matching what the cart itself
    // shows the customer via getPricedCart.
    const quantityByProduct = new Map<string, number>();
    for (const item of cart) {
      quantityByProduct.set(
        item.productId,
        (quantityByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }

    // ---- VALIDATE + DECREMENT PHASE ----
    // Per-product pending write, accumulating decrements from every
    // cart line against that product before a single write per
    // product. A product only ever has one of `variants` (decremented
    // per matching variant id) or a top-level `stock` (decremented
    // directly) in play at once, driven by whether the cart line
    // carries a variantId.
    const pendingUpdates = new Map<
      string,
      { variants?: ProductVariant[]; stock?: number }
    >();

    // Recomputed order items, built alongside validation -- price
    // here always comes from the product doc, never from the cart.
    const orderItems: OrderItem[] = [];

    for (const item of cart) {
      const data = productSnaps.get(item.productId)!.data() as Product;

      const unitPrice = getUnitPrice(
        {
          price: data.price,
          discount: data.discount,
          bulkPricingTiers: data.bulkPricingTiers,
        },
        quantityByProduct.get(item.productId) ?? item.quantity,
        isDistributor
      );

      if (item.variantId) {
        const pending = pendingUpdates.get(item.productId) ?? {};
        const variants =
          pending.variants ??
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
        pendingUpdates.set(item.productId, { ...pending, variants });
      } else {
        // Simple product. Untracked (no stock field at all) means
        // unlimited, same as before this feature -- skip the check.
        if (typeof data.stock === "number") {
          const pending = pendingUpdates.get(item.productId) ?? {};
          const currentStock = pending.stock ?? data.stock;

          if (currentStock < item.quantity) {
            throw new Error(
              currentStock <= 0
                ? `"${describeCartItem(item)}" just sold out.`
                : `Only ${currentStock} left of "${describeCartItem(item)}" -- please lower the quantity.`
            );
          }

          pendingUpdates.set(item.productId, {
            ...pending,
            stock: currentStock - item.quantity,
          });
        }
      }

      orderItems.push({
        productId: item.productId,
        title: item.title,
        price: unitPrice,
        quantity: item.quantity,
        ...(data.discount ? { discount: data.discount } : {}),
        ...(item.variantId ? { variantId: item.variantId } : {}),
        ...(item.variantSku ? { variantSku: item.variantSku } : {}),
        ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
        ...(item.variantAttributes
          ? { variantAttributes: item.variantAttributes }
          : {}),
      });
    }

    // ---- WRITE PHASE ----
    for (const [productId, update] of pendingUpdates) {
      transaction.update(productRefs.get(productId)!, {
        ...update,
        updatedAt: serverTimestamp(),
      });
    }

    const totalAmount = orderItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    transaction.set(orderRef, {
      customerId: user.uid,
      items: orderItems,
      totalAmount,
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