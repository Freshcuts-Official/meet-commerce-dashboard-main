import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ApiError, apiClient } from "@/services/apiClient"
import type { ProductPayload } from "@/types/product.types"

/** Products that belong to one store. The server checks that every id does. */
const path = (shopId: string, id = "") => `/api/v1/shops/${shopId}/products/own${id && `/${id}`}`
const scope = (shopId: string) => ({ "X-Shop-Id": shopId })

const OWN_WORDS = new Set(["OWN_PRODUCT_EXISTS", "SALE_PRICE_INVALID"])
export const ownProductError = (error: unknown, fallback: string) =>
  error instanceof ApiError && (error.isNetworkError || OWN_WORDS.has(error.code ?? "")) ? error.message : fallback

/** Categories a store may file its products under. HQ's own list is HQ only. */
export function useSharedCategories(enabled: boolean) {
  return useQuery({
    queryKey: ["categories-shared"],
    queryFn: async () => (await apiClient.get<{ id: string; name: string }[]>("/api/v1/categories")).data,
    enabled,
    staleTime: 60_000,
  })
}

export function useOwnProducts(shopId: string | null) {
  const qc = useQueryClient()
  const refresh = () =>
    Promise.all([["shop-products"], ["products-admin"], ["product-shop-listings"], ["shops"]].map((queryKey) => qc.invalidateQueries({ queryKey })))
  const save = useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: Partial<ProductPayload> }) => {
      const res = id
        ? await apiClient.put<{ id: string }>(path(shopId!, id), payload, scope(shopId!))
        : await apiClient.post<{ id: string }>(path(shopId!), payload, scope(shopId!))
      return res.data.id
    },
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(path(shopId!, id), scope(shopId!)),
    onSuccess: () => {
      toast.success("Product deleted")
      return refresh()
    },
    onError: () => toast.error("The product was not deleted. Please try again."),
  })
  return { save, remove, refresh }
}
