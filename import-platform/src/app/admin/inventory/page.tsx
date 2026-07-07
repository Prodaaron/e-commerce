import "@/styles/admin.css";
import AdminRoute from "@/components/common/AdminRoute";
import { getAdminProducts } from "@/lib/firebase/products";
import InventoryTable from "@/components/admin/InventoryTable";

export default async function AdminInventoryPage() {
  const products = await getAdminProducts();

  return (
    <AdminRoute>
      <>
        <div className="admin-page-header">
          <h1>Inventory</h1>
        </div>

        <InventoryTable products={products} />
      </>
    </AdminRoute>
  );
}
