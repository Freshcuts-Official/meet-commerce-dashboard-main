import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { BasicsStep } from "@/components/products/product-form/BasicsStep"
import { DetailsStep } from "@/components/products/product-form/DetailsStep"
import { ReviewStep } from "@/components/products/product-form/ReviewStep"
import { ShopsStep } from "@/components/products/product-form/ShopsStep"
import { PriceText } from "@/components/products/PriceText"
import { useShopScope } from "@/context/ShopScopeContext"
import { useAdminCategories } from "@/hooks/useCategoriesAdmin"
import { ownProductError, useOwnProducts, useSharedCategories } from "@/hooks/useOwnProducts"
import { applyShopChange, useProductShopListings } from "@/hooks/useProductShopListings"
import { useAdminProduct, useCreateProduct, useUpdateProduct } from "@/hooks/useProductsAdmin"
import { resolvePrice, toPrice } from "@/lib/pricing"
import {
  buildProductForm,
  toProductPayload,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormState,
} from "@/lib/productForm"
import { buildShopRow, shopRowChange, shopRowError, type ShopRow } from "@/lib/productShops"
import { cn } from "@/lib/utils"
import type { AdminProduct } from "@/types/product.types"
import type { ShopProduct } from "@/types/shopProduct.types"

interface ProductFormDialogProps {
  open: boolean
  onClose: () => void
  product?: AdminProduct | null
  /** Pre-seed a new product as an option of this family (from the family detail page's "Add Option" flow). */
  initialFamilyId?: string | null
  initialOptionLabel?: string
  /** Create a product that only this store sells. Editing one is recognised from the product. */
  ownShop?: { id: string; name: string } | null
}

const SHARED_STEPS = ["Basics", "Details", "Shops", "Review"]
const OWN_STEPS = ["Basics", "Details", "Review"]

const BASICS_FIELDS = new Set<keyof ProductFormState>(["name", "categoryId", "price", "salePrice", "netQuantity", "images"])
/** Fields on the Details step that sit outside "More options". */
const OPEN_DETAILS_FIELDS = new Set<keyof ProductFormState>([
  "description", "cutType", "pieceCount", "shelfLife", "storageInstructions", "productFamilyId", "optionLabel",
])

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong")

export function ProductFormDialog({ open, onClose, product, initialFamilyId, initialOptionLabel, ownShop }: ProductFormDialogProps) {
  const ownerId = product ? product.owner_shop_id ?? null : ownShop?.id ?? null
  const ownerName = (product ? product.owner_shop_name : null) ?? ownShop?.name ?? "this store"
  const isOwn = !!ownerId
  const STEPS = isOwn ? OWN_STEPS : SHARED_STEPS
  const REVIEW_STEP = STEPS.length - 1
  const SHOPS_STEP = isOwn ? -1 : 2
  const queryClient = useQueryClient()
  const { shops: allShops, isLoading: shopsLoading, activeShopId } = useShopScope()
  const { data: hqCategories } = useAdminCategories(open && !isOwn)
  const { data: sharedCategories } = useSharedCategories(open && isOwn)
  const ownProducts = useOwnProducts(ownerId)
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()

  // Paused stores too: a new one is stocked before it opens.
  const shops = useMemo<{ id: string; name: string }[]>(
    () => (ownerId ? [{ id: ownerId, name: ownerName }] : allShops.map((s) => (s.is_active ? s : { ...s, name: `${s.name} (paused)` }))),
    [allShops, ownerId, ownerName]
  )
  const categories = isOwn ? sharedCategories ?? [] : (hqCategories ?? []).filter((c) => c.category_type !== "BUNDLE")

  // The product passed in is usually a list row without description, photos,
  // vendor… Always edit the full record, or saving would blank those fields.
  const productId = open && product ? product.id : null
  const { data: fullProduct, isFetching, isError } = useAdminProduct(productId)
  const listings = useProductShopListings(
    productId && fullProduct?.id === productId && !shopsLoading ? { id: productId, name: fullProduct.name } : null,
    shops.map((s) => s.id)
  )

  const [form, setForm] = useState<ProductFormState>(() => buildProductForm())
  const [rows, setRows] = useState<ShopRow[]>([])
  const [hasFamily, setHasFamily] = useState(false)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<ProductFormErrors>({})
  const [shopErrors, setShopErrors] = useState<Record<string, string>>({})
  const [moreOpen, setMoreOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [readyFor, setReadyFor] = useState<string | null>(null)
  /** Set once the product itself is saved, so a retry never creates it twice. */
  const [savedId, setSavedId] = useState<string | null>(null)

  // Fill the form once per opening; a later refetch must not undo typing.
  useEffect(() => {
    if (!open) {
      setReadyFor(null)
      return
    }
    const key = productId ?? "new"
    if (readyFor === key || shopsLoading) return
    if (productId && (isFetching || fullProduct?.id !== productId || !listings.data || listings.isFetching)) return

    const next = buildProductForm(productId ? fullProduct : null, initialFamilyId, initialOptionLabel)
    if (isOwn) {
      // One store, so one price and one stock: what its customers see now.
      const saved = listings.data?.[0]?.saved
      next.stock = saved ? String(saved.stock_quantity) : ""
      if (saved && toPrice(saved.price) !== null) {
        next.price = String(toPrice(saved.price))
        next.salePrice = String(toPrice(saved.sale_price) ?? "")
      }
    }
    setForm(next)
    setHasFamily(!!next.productFamilyId)
    setRows(
      shops.map((shop) => {
        const listing = listings.data?.find((l) => l.shopId === shop.id)
        const onByDefault = !productId && (shop.id === activeShopId || shops.length === 1)
        return { ...buildShopRow(shop, listing?.saved ?? null, onByDefault), loadFailed: listing?.failed }
      })
    )
    setStep(0)
    setErrors({})
    setShopErrors({})
    setMoreOpen(false)
    setDirty(false)
    setSavedId(productId)
    setReadyFor(key)
  }, [
    open, productId, fullProduct, isFetching, readyFor, initialFamilyId, initialOptionLabel,
    shops, shopsLoading, activeShopId, listings.data, listings.isFetching, isOwn,
  ])

  const isEdit = !!product
  const isReady = readyFor === (productId ?? "new")

  const patch = (next: Partial<ProductFormState>) => {
    setForm((prev) => ({ ...prev, ...next }))
    setErrors((prev) => {
      const left = { ...prev }
      for (const key of Object.keys(next) as (keyof ProductFormState)[]) delete left[key]
      if ("price" in next) delete left.salePrice
      return left
    })
    setDirty(true)
  }

  const patchRow = (shopId: string, next: Partial<ShopRow>) => {
    setRows((prev) => prev.map((r) => (r.shopId === shopId ? { ...r, ...next } : r)))
    setShopErrors(({ [shopId]: _cleared, ...rest }) => rest)
    setDirty(true)
  }

  const changeHasFamily = (value: boolean) => {
    setHasFamily(value)
    // The app shows the option label in place of the pack size, so a product
    // that leaves its group must not keep one.
    patch(
      value
        ? { optionLabel: form.optionLabel || form.netQuantity }
        : { productFamilyId: null, optionLabel: "", isDefaultOption: false }
    )
  }

  const close = () => {
    if (saving) return
    if (dirty && !window.confirm("Close without saving?")) return
    onClose()
  }

  const findErrors = () => {
    const found = validateProductForm(form)
    if (hasFamily && !form.productFamilyId) found.productFamilyId = "Choose or create a group"
    if (isOwn && !/^\d+$/.test(form.stock.trim())) found.stock = "Enter how many packs you have"
    const foundShops: Record<string, string> = {}
    for (const row of isOwn ? [] : rows) {
      const problem = shopRowError(row, form.price)
      if (problem) foundShops[row.shopId] = problem
    }
    return { found, foundShops }
  }

  const stepOf = (key: keyof ProductFormState) => (BASICS_FIELDS.has(key) || (isOwn && key === "stock") ? 0 : 1)

  /** Shows what is wrong up to and including `lastStep`; true when nothing is. */
  const check = (lastStep: number) => {
    const { found, foundShops } = findErrors()
    const keys = (Object.keys(found) as (keyof ProductFormState)[]).filter((k) => stepOf(k) <= lastStep)
    const shopIds = !isOwn && lastStep >= SHOPS_STEP ? Object.keys(foundShops) : []
    if (keys.length === 0 && shopIds.length === 0) return true

    setErrors(Object.fromEntries(keys.map((k) => [k, found[k]])))
    setShopErrors(shopIds.length ? foundShops : {})
    if (keys.some((k) => stepOf(k) === 1 && !OPEN_DETAILS_FIELDS.has(k))) setMoreOpen(true)
    setStep(keys.length ? Math.min(...keys.map(stepOf)) : SHOPS_STEP)
    return false
  }

  const saveOwn = async () => {
    setSaving(true)
    try {
      const id = await ownProducts.save.mutateAsync({ id: productId, payload: toProductPayload(form) })
      const row = rows[0]
      const stockDelta = row?.saved ? parseInt(form.stock, 10) - row.saved.stock_quantity : 0
      if (productId && row && stockDelta !== 0) {
        await applyShopChange(row.shopId, id, row.saved, { stockDelta }, (saved: ShopProduct) =>
          setRows([{ ...row, saved }])
        )
        await ownProducts.refresh()
      }
      toast.success(productId ? "Product saved" : "Product published")
      onClose()
    } catch (error) {
      toast.error(ownProductError(error, "The product was not saved. Please try again."))
    } finally {
      setSaving(false)
    }
  }

  const save = async () => {
    if (isOwn) return saveOwn()
    setSaving(true)
    try {
      const payload = toProductPayload(form)
      let id = savedId
      if (id) {
        await updateProduct.mutateAsync({ id, payload })
      } else {
        const { thumbnailUrl, ...rest } = payload
        id = (await createProduct.mutateAsync(thumbnailUrl ? payload : rest)).id
        setSavedId(id)
      }

      const failed: Record<string, string> = {}
      for (const row of rows) {
        const change = shopRowChange(row)
        if (!change) continue
        try {
          await applyShopChange(row.shopId, id, row.saved, change, (saved: ShopProduct) =>
            setRows((prev) => prev.map((r) => (r.shopId === row.shopId ? { ...r, saved } : r)))
          )
        } catch (error) {
          failed[row.shopId] = messageOf(error)
        }
      }
      queryClient.invalidateQueries({ queryKey: ["shop-products"] })

      if (Object.keys(failed).length > 0) {
        setShopErrors(failed)
        setStep(SHOPS_STEP)
        toast.error("The product is saved, but some shops were not updated. Check them and try again.")
        return
      }
      onClose()
    } catch {
      // The product hooks already show the server's message.
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!check(step === REVIEW_STEP ? REVIEW_STEP : step)) return
    if (step < REVIEW_STEP) setStep(step + 1)
    else void save()
  }

  const price = resolvePrice({ catalogPrice: form.price, catalogSalePrice: form.salePrice })
  const discount = price.sale !== null && price.list !== null ? Math.round((1 - price.sale / price.list) * 100) : 0
  const stepProps = { form, patch, errors }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        className="left-0 top-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 border-0 p-0 data-[state=closed]:animate-none data-[state=open]:animate-none sm:rounded-none"
      >
        <header className="flex flex-wrap items-center gap-x-10 gap-y-1 border-b border-border py-2 pl-5 pr-14 sm:pl-8">
          <DialogTitle className="text-lg font-extrabold">{isEdit ? "Edit product" : isOwn ? "Create product" : "Add product"}</DialogTitle>
          <nav aria-label="Steps" className="flex gap-5">
            {STEPS.map((label, index) => (
              <button
                key={label}
                type="button"
                disabled={!isReady || saving}
                aria-current={index === step ? "step" : undefined}
                onClick={() => setStep(index)}
                className={cn(
                  "min-h-11 border-b-2 text-sm font-bold",
                  index === step ? "border-brand-raspberry text-brand-raspberry" : "border-transparent text-muted-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        {!isReady ? (
          <p className="flex-1 py-24 text-center text-sm text-muted-foreground">
            {isError ? "Could not load this product. Close and try again." : "Loading…"}
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div key={step} className="min-h-0 flex-1 overflow-y-auto">
              <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-12 px-5 py-8 sm:px-8">
                <div className="min-w-0 flex-[999_1_460px] space-y-6">
                  {step === 0 && <BasicsStep {...stepProps} categories={categories} withStock={isOwn} />}
                  {step === 1 && (
                    <DetailsStep
                      {...stepProps}
                      hasFamily={hasFamily}
                      onHasFamilyChange={changeHasFamily}
                      moreOpen={moreOpen}
                      onMoreOpenChange={setMoreOpen}
                      own={isOwn}
                    />
                  )}
                  {step === SHOPS_STEP && <ShopsStep form={form} rows={rows} errors={shopErrors} onChange={patchRow} />}
                  {step === REVIEW_STEP && (
                    <ReviewStep
                      form={form}
                      rows={rows}
                      categoryName={categories.find((c) => c.id === form.categoryId)?.name ?? ""}
                      isEdit={isEdit}
                      hasFamily={hasFamily}
                      onEdit={setStep}
                      ownShopName={isOwn ? ownerName : undefined}
                    />
                  )}
                </div>
                <aside aria-label="Customer preview" className="min-w-0 max-w-[280px] flex-[1_1_240px] space-y-3">
                  <p className="text-sm text-muted-foreground">What customers see</p>
                  <div className="overflow-hidden rounded-xl border border-border">
                    {form.images[0] ? (
                      <img src={form.images[0]} alt="" className="aspect-[4/3] w-full object-cover" />
                    ) : (
                      <div className="grid aspect-[4/3] place-items-center bg-secondary text-sm text-muted-foreground">No photo yet</div>
                    )}
                    <div className="space-y-1 p-4">
                      <p className="font-bold [overflow-wrap:anywhere]">{form.name.trim() || "Product name"}</p>
                      <p className="text-sm text-muted-foreground">
                        {(hasFamily && form.optionLabel) || form.netQuantity || form.unit}
                      </p>
                      <p className="pt-1 text-lg font-extrabold">
                        <PriceText {...price} />
                        {discount > 0 && <span className="ml-2 text-xs font-bold text-status-success">{discount}% off</span>}
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
            <footer className="flex justify-between gap-3 border-t border-border px-5 py-3 sm:px-8">
              <Button
                type="button"
                variant="outline"
                className={cn("h-11 px-5", step === 0 && "invisible")}
                disabled={saving}
                onClick={() => setStep(step - 1)}
              >
                Back
              </Button>
              <Button type="submit" className="h-11 min-w-36" disabled={saving}>
                {saving && <Loader2 className="animate-spin" />}
                {step < REVIEW_STEP ? "Next" : isEdit ? "Save" : "Publish"}
              </Button>
            </footer>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
