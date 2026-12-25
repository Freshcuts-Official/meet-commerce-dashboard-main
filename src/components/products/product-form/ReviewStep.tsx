import type { ReactNode } from "react"
import { PriceText } from "@/components/products/PriceText"
import { resolvePrice } from "@/lib/pricing"
import type { ProductFormState } from "@/lib/productForm"
import type { ShopRow } from "@/lib/productShops"
import { StepHeading } from "./fields"

const SKIN = { SKINLESS: "Skinless", SKIN_ON: "Skin-on", NONE: "" }

interface ReviewStepProps {
  form: ProductFormState
  rows: ShopRow[]
  categoryName: string
  isEdit: boolean
  hasFamily: boolean
  onEdit: (step: number) => void
  /** The one store that sells it, for a store's own product. */
  ownShopName?: string
}

export function ReviewStep({ form, rows, categoryName, isEdit, hasFamily, onEdit, ownShopName }: ReviewStepProps) {
  const selling = rows.filter((r) => r.on)
  const missing = <span className="text-status-danger">Missing</span>
  const none = <span className="font-normal text-muted-foreground">Not set</span>
  const details = [form.cutType, SKIN[form.skinType], form.pieceCount, form.shelfLife, form.storageInstructions].filter(Boolean)
  const lines: { label: string; value: ReactNode; step: number }[] = [
    { label: "Photos", value: form.images.length || none, step: 0 },
    { label: "Name", value: form.name.trim() || missing, step: 0 },
    { label: "Category", value: categoryName || missing, step: 0 },
    { label: "Pack size", value: form.netQuantity || none, step: 0 },
    { label: "Price", value: <PriceText {...resolvePrice({ catalogPrice: form.price, catalogSalePrice: form.salePrice })} />, step: 0 },
    { label: "Description", value: form.description ? <span className="line-clamp-2">{form.description}</span> : none, step: 1 },
    { label: "Details", value: details.join(", ") || none, step: 1 },
    ...(ownShopName
      ? [
          { label: "Stock", value: `${form.stock.trim() || 0} packs`, step: 0 },
          { label: "Sold in", value: `Only ${ownShopName}`, step: 0 },
        ]
      : [{ label: "Pack sizes", value: hasFamily ? `Grouped, this one is ${form.optionLabel || "not named"}` : "Only this one", step: 1 }]),
    ...(ownShopName ? [] : selling).map((r) => ({
      label: r.shopName,
      value: (
        <>
          <PriceText
            {...resolvePrice({ shopPrice: r.price, shopSalePrice: r.sale, catalogPrice: form.price, catalogSalePrice: form.salePrice })}
          />
          , {r.stock.trim() || 0} in stock
        </>
      ),
      step: 2,
    })),
  ]
  return (
    <>
      <StepHeading title={isEdit ? "Check and save" : "Check and publish"} />
      {!ownShopName && selling.length === 0 && (
        <p role="status" className="text-sm font-medium text-status-warning">
          No shop is switched on, so customers will not see this product.
        </p>
      )}
      {!form.isActive && (
        <p role="status" className="text-sm font-medium text-status-warning">
          This product is not active, so customers will not see it.
        </p>
      )}
      <dl className="divide-y divide-border border-y border-border">
        {lines.map((line) => (
          <div key={`${line.step}-${line.label}`} className="flex items-center gap-4 py-2 text-sm">
            <dt className="w-28 shrink-0 text-muted-foreground">{line.label}</dt>
            <dd className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{line.value}</dd>
            <button
              type="button"
              aria-label={`Edit ${line.label}`}
              onClick={() => onEdit(line.step)}
              className="min-h-11 shrink-0 font-bold underline underline-offset-4"
            >
              Edit
            </button>
          </div>
        ))}
      </dl>
    </>
  )
}
