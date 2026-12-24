import { useQuery } from "@tanstack/react-query"
import {
  adjustShopProductStock,
  createShopProduct,
  listShopProducts,
  updateShopProduct,
} from "@/services/shopProductsAdminService"
import type { ShopProduct } from "@/types/shopProduct.types"
import type { ShopChange } from "@/lib/productShops"

export interface ShopListing {
  shopId: string
  saved: ShopProduct | null
  failed: boolean
}

/** What each shop has saved for one product. Always read fresh: it seeds an edit form. */
export function useProductShopListings(product: { id: string; name: string } | null, shopIds: string[]) {
  return useQuery({
    queryKey: ["product-shop-listings", product?.id, shopIds],
    enabled: !!product,
    staleTime: 0,
    gcTime: 0,
    queryFn: () =>
      Promise.all(
        shopIds.map(async (shopId): Promise<ShopListing> => {
          try {
            const { items } = await listShopProducts(shopId, { search: product!.name, limit: 100 })
            return { shopId, saved: items.find((i) => i.product_id === product!.id) ?? null, failed: false }
          } catch {
            return { shopId, saved: null, failed: true }
          }
        })
      ),
  })
}

/** Applies one shop's change and returns the listing as it now stands. */
export async function applyShopChange(
  shopId: string,
  productId: string,
  saved: ShopProduct | null,
  change: ShopChange,
  onSaved: (listing: ShopProduct) => void
): Promise<void> {
  if (change.create) {
    onSaved(await createShopProduct(shopId, { product_id: productId, ...change.create }))
    return
  }
  if (!saved) return
  let current = saved
  // Reported after each call, so a retry never repeats a stock change.
  if (change.stockDelta) {
    current = {
      ...current,
      ...(await adjustShopProductStock(shopId, saved.id, {
        quantity_delta: change.stockDelta,
        type: "MANUAL_ADJUSTMENT",
        reason: "Stock changed in the product form",
      })),
    }
    onSaved(current)
  }
  if (change.update) {
    current = { ...current, ...(await updateShopProduct(shopId, saved.id, change.update)) }
    onSaved(current)
  }
}
