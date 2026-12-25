import { useState } from "react"
import { Link } from "react-router-dom"
import { Eye, EyeOff, MoreHorizontal, Pencil, Plus, Search, Store, Trash2, FileUp } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EmptyState } from "@/components/shared/EmptyState"
import { Confirm } from "@/components/stores/StoreDialogs"
import { useOwnProducts } from "@/hooks/useOwnProducts"
import type { AdminProduct } from "@/types/product.types"
import { ProductFormDialog } from "./ProductFormDialog"
import { ShopProductFormDialog } from "./ShopProductFormDialog"
import { useShopScope } from "@/context/ShopScopeContext"
import { useAuth } from "@/context/AuthContext"
import { useStoreAccess } from "@/hooks/useStoreAccess"
import { useShopProducts, useDeleteShopProduct } from "@/hooks/useShopProductsAdmin"
import { useDebounce } from "@/hooks/useDebounce"
import { PriceText } from "@/components/products/PriceText"
import { resolvePrice } from "@/lib/pricing"
import type { ShopProduct } from "@/types/shopProduct.types"

interface ShopProductsTabProps {
  /** Override the globally-active shop (Shop Switcher) — used when this tab
   * is embedded in a specific store's detail page, where the admin should
   * manage that store's products regardless of what's active in the header. */
  shopId?: string
  shopName?: string
}

const PAGE_SIZE = 50

export function ShopProductsTab({ shopId: shopIdOverride, shopName: shopNameOverride }: ShopProductsTabProps = {}) {
  const { activeShopId: contextShopId, activeShop } = useShopScope()
  const { role } = useAuth()
  const { isStore, can } = useStoreAccess()
  const activeShopId = shopIdOverride ?? contextShopId
  const activeShopName = shopNameOverride ?? activeShop?.name
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebounce(search, 300)
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingShopProduct, setEditingShopProduct] = useState<ShopProduct | null>(null)

  const { data, isLoading } = useShopProducts(activeShopId, { search: debouncedSearch || undefined, page, limit: PAGE_SIZE })
  const deleteShopProduct = useDeleteShopProduct(activeShopId)
  const own = useOwnProducts(activeShopId)
  /** "new", or the store's own product being edited. */
  const [ownForm, setOwnForm] = useState<"new" | AdminProduct | null>(null)
  const [deletingOwn, setDeletingOwn] = useState<ShopProduct | null>(null)

  if (!activeShopId) {
    return (
      <div className="rounded-lg border border-dashed py-16">
        <EmptyState
          icon={<Store className="h-6 w-6 text-muted-foreground" />}
          title="No shop selected"
          description="Pick a shop from the Shop Switcher in the top bar to manage its price, stock, and availability overrides."
        />
      </div>
    )
  }

  const items = data?.items ?? []
  const excludeProductIds = new Set(items.map((sp) => sp.product_id))

  const openCreate = () => {
    setEditingShopProduct(null)
    setDialogOpen(true)
  }

  const openEdit = (sp: ShopProduct) => {
    setEditingShopProduct(sp)
    setDialogOpen(true)
  }

  /** Enough for the form to open; it loads the full product itself. */
  const asOwnProduct = (sp: ShopProduct) =>
    ({ id: sp.product_id, name: sp.product.name ?? "", owner_shop_id: sp.product.owner_shop_id, owner_shop_name: activeShopName }) as AdminProduct

  const setShown = (sp: ShopProduct, isActive: boolean) =>
    own.save.mutate({ id: sp.product_id, payload: { isActive } }, {
      onSuccess: () => toast.success(isActive ? "Customers can see it" : "Hidden from customers"),
      onError: () => toast.error("That did not work. Please try again."),
    })

  const handleDelete = (sp: ShopProduct) => {
    if (confirm(`Remove "${sp.product.name}" from ${activeShopName ?? "this shop"}?`)) {
      deleteShopProduct.mutate(sp.id)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search this shop's products…"
            className="pl-8"
          />
        </div>
        {role === 'HQ Admin' && <Link to={`/products/bulk-import?shop=${encodeURIComponent(activeShopId)}`}><Button variant="outline" size="sm"><FileUp className="h-4 w-4 mr-1.5" /> Bulk Import</Button></Link>}
        {can("products.addRemove") && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={openCreate} variant="outline" size="sm">Choose from catalogue</Button>
            <Button onClick={() => setOwnForm("new")} size="sm">
              <Plus className="h-4 w-4 mr-1.5" /> {isStore ? "Create my own product" : "Create for this store only"}
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Customer pays</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Available</TableHead>
              <TableHead>Featured</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}>
                      <div className="h-4 w-20 bg-muted animate-pulse rounded" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={<Store className="h-6 w-6 text-muted-foreground" />}
                    title="No products in this shop yet"
                    description="Choose one from the catalogue, or create your own."
                  />
                </TableCell>
              </TableRow>
            ) : (
              items.map((sp) => (
                <TableRow key={sp.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {sp.product.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sp.product.image_url}
                          alt=""
                          className="h-9 w-9 rounded-md object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-md bg-muted shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{sp.product.name ?? "Unknown"}</p>
                        {sp.product.sku && (
                          <p className="text-xs text-muted-foreground truncate">SKU: {sp.product.sku}</p>
                        )}
                        {sp.product.owner_shop_id && (
                          <p className="text-xs font-semibold text-status-info">{isStore ? "Your own product" : "Only in this store"}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {sp.product.category_name ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    <PriceText
                      {...resolvePrice({
                        shopPrice: sp.price,
                        shopSalePrice: sp.sale_price,
                        catalogPrice: sp.product.price,
                        catalogSalePrice: sp.product.sale_price,
                      })}
                    />
                    {sp.price == null && !sp.product.owner_shop_id && (
                      <span className="block text-xs text-muted-foreground">Catalogue price</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {sp.stock_quantity}
                    {sp.stock_quantity <= sp.low_stock_threshold && (
                      <Badge variant="outline" className="ml-1.5 text-[10px]">
                        Low
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={sp.is_available && sp.product.is_active !== false ? "default" : "outline"}>
                      {sp.product.is_active === false ? "Hidden" : sp.is_available ? "Available" : "Unavailable"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {sp.is_featured ? <Badge variant="secondary">Featured</Badge> : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    {can("products.edit") && <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {sp.product.owner_shop_id && can("products.addRemove") ? (
                          <>
                            <DropdownMenuItem onClick={() => setOwnForm(asOwnProduct(sp))}>
                              <Pencil className="h-3.5 w-3.5 mr-2" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setShown(sp, sp.product.is_active === false)}>
                              {sp.product.is_active === false ? <Eye className="h-3.5 w-3.5 mr-2" /> : <EyeOff className="h-3.5 w-3.5 mr-2" />}
                              {sp.product.is_active === false ? "Show to customers" : "Hide from customers"}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => setDeletingOwn(sp)}>
                              <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                            </DropdownMenuItem>
                          </>
                        ) : (
                          <DropdownMenuItem onClick={() => openEdit(sp)}>
                            <Pencil className="h-3.5 w-3.5 mr-2" /> {can("products.addRemove") ? "Edit" : "Price and stock"}
                          </DropdownMenuItem>
                        )}
                        {!sp.product.owner_shop_id && can("products.addRemove") && (
                          <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(sp)}>
                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Remove from Shop
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {(data?.total ?? 0) > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-muted-foreground">
            {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, data?.total ?? 0)} of {data?.total}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * PAGE_SIZE >= (data?.total ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}

      {activeShopId && (
        <ShopProductFormDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          shopId={activeShopId}
          shopProduct={editingShopProduct}
          excludeProductIds={excludeProductIds}
        />
      )}

      <ProductFormDialog
        open={!!ownForm}
        onClose={() => setOwnForm(null)}
        product={ownForm === "new" ? null : ownForm}
        ownShop={{ id: activeShopId, name: activeShopName ?? "this store" }}
      />

      {deletingOwn && (
        <Confirm
          title={`Delete ${deletingOwn.product.name}?`}
          action="Delete"
          danger
          busy={own.remove.isPending}
          onClose={() => setDeletingOwn(null)}
          onConfirm={() => own.remove.mutate(deletingOwn.product_id, { onSuccess: () => setDeletingOwn(null) })}
        >
          <p className="text-sm">Customers will not see it any more. Past orders keep it. This cannot be undone.</p>
        </Confirm>
      )}
    </div>
  )
}
