import { PriceText } from "@/components/products/PriceText"
import { resolvePrice } from "@/lib/pricing"
import type { ProductFormState } from "@/lib/productForm"
import type { ShopRow } from "@/lib/productShops"
import { ErrorText, Field, StepHeading } from "./fields"

interface ShopsStepProps {
  form: ProductFormState
  rows: ShopRow[]
  errors: Record<string, string>
  onChange: (shopId: string, next: Partial<ShopRow>) => void
}

export function ShopsStep({ form, rows, errors, onChange }: ShopsStepProps) {
  const main = resolvePrice({ catalogPrice: form.price, catalogSalePrice: form.salePrice })
  return (
    <>
      <StepHeading title="Where will you sell it?" hint="Customers only see it in the shops you switch on." />
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No active shops yet.</p>}
      <div className="divide-y divide-border border-y border-border">
        {rows.map((row) => {
          const resolved = resolvePrice({
            shopPrice: row.price,
            shopSalePrice: row.sale,
            catalogPrice: form.price,
            catalogSalePrice: form.salePrice,
          })
          const ownPrice = row.price.trim() !== ""
          return (
            <div key={row.shopId} className="space-y-4 py-5">
              <label className="flex min-h-8 cursor-pointer items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  checked={row.on}
                  disabled={row.loadFailed}
                  onChange={(e) => onChange(row.shopId, { on: e.target.checked })}
                  className="h-5 w-5 accent-brand-raspberry"
                />
                {row.shopName}
              </label>
              {row.loadFailed && (
                <p className="pl-8 text-sm text-status-danger">Could not load this shop. It will not be changed.</p>
              )}
              {row.on && !row.loadFailed && (
                <div className="space-y-3 pl-8">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Stock" kind="whole" value={row.stock} onChange={(stock) => onChange(row.shopId, { stock })} placeholder="0" />
                    <Field label="Price here (₹)" kind="money" value={row.price} onChange={(price) => onChange(row.shopId, { price })} placeholder={form.price} />
                    <Field
                      label="Sale here (₹)"
                      kind="money"
                      value={row.sale}
                      onChange={(sale) => onChange(row.shopId, { sale })}
                      placeholder={!ownPrice && main.sale !== null ? String(main.sale) : "No sale"}
                    />
                  </div>
                  {errors[row.shopId] ? (
                    <ErrorText>{errors[row.shopId]}</ErrorText>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Customer pays <strong className="text-foreground"><PriceText {...resolved} /></strong>
                      {!ownPrice && row.sale.trim() === "" && " (same as main price)"}
                    </p>
                  )}
                </div>
              )}
              {!row.on && errors[row.shopId] && <ErrorText>{errors[row.shopId]}</ErrorText>}
            </div>
          )
        })}
      </div>
    </>
  )
}
