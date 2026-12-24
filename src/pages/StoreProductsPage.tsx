import { ShopProductsTab } from "@/components/products/ShopProductsTab"
import { useAuth } from "@/context/AuthContext"

/** A store login's own products, prices and stock. Never the master catalogue. */
export function StoreProductsPage() {
  const { myShopId, myShopName } = useAuth()
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Products</h1>
      {myShopId && <ShopProductsTab shopId={myShopId} shopName={myShopName ?? undefined} />}
    </div>
  )
}
