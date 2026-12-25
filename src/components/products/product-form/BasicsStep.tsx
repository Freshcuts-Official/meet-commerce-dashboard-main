import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ProductImageGalleryUploader } from "@/components/products/ProductImageGalleryUploader"
import { Choice, ErrorText, Field, StepHeading } from "./fields"
import type { StepProps } from "./types"

/** Past this many, buttons stop being quicker than a list. */
const MAX_CATEGORY_BUTTONS = 12

interface BasicsStepProps extends StepProps {
  categories: { id: string; name: string }[]
  /** For a store's own product the stock is asked here: there is no Shops step. */
  withStock?: boolean
}

export function BasicsStep({ form, patch, errors, categories, withStock }: BasicsStepProps) {
  return (
    <>
      <StepHeading title="What are you selling?" />
      <ProductImageGalleryUploader images={form.images} onChange={(images) => patch({ images })} />
      <Field label="Product name" value={form.name} onChange={(name) => patch({ name })} placeholder="Chicken Curry Cut" error={errors.name} />
      {categories.length <= MAX_CATEGORY_BUTTONS ? (
        <Choice
          label="Category"
          value={form.categoryId || null}
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
          onChange={(categoryId) => patch({ categoryId })}
          error={errors.categoryId}
        />
      ) : (
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={form.categoryId} onValueChange={(categoryId) => patch({ categoryId })}>
            <SelectTrigger className="h-11" aria-label="Category">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.categoryId && <ErrorText>{errors.categoryId}</ErrorText>}
        </div>
      )}
      <Field label="Pack size" value={form.netQuantity} onChange={(netQuantity) => patch({ netQuantity })} placeholder="500 g" error={errors.netQuantity} />
      <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
        <Field label="Price (₹)" kind="money" value={form.price} onChange={(price) => patch({ price })} placeholder="300" error={errors.price} />
        <Field label="Sale price (₹)" kind="money" value={form.salePrice} onChange={(salePrice) => patch({ salePrice })} placeholder="No sale" error={errors.salePrice} />
        {withStock && (
          <Field label="Packs in stock" kind="whole" value={form.stock} onChange={(stock) => patch({ stock })} placeholder="20" error={errors.stock} />
        )}
      </div>
    </>
  )
}
