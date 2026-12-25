import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { TagInput } from "@/components/common/TagInput"
import { ProductFamilySelector } from "@/components/products/ProductFamilySelector"
import type { FoodType, ReturnPolicy, SkinType } from "@/types/product.types"
import { Choice, ErrorText, Field, StepHeading } from "./fields"
import type { StepProps } from "./types"

const CUTS = ["Curry Cut", "Boneless", "Whole", "Breast", "Wings", "Drumsticks", "Mince / Keema", "Chops", "Fillet", "Steaks"]
const CERTIFICATES = ["FSSAI", "Antibiotic-Free", "Hormone-Free", "Farm Fresh"]
const SKINS: { value: SkinType; label: string }[] = [
  { value: "SKINLESS", label: "Skinless" },
  { value: "SKIN_ON", label: "Skin-on" },
  { value: "NONE", label: "Not needed" },
]
const FOOD_TYPES: { value: FoodType; label: string }[] = [
  { value: "NON_VEG", label: "Non-veg" },
  { value: "EGG", label: "Egg" },
  { value: "VEG", label: "Veg" },
  { value: "NONE", label: "Not shown" },
]
const RETURNS: { value: ReturnPolicy; label: string }[] = [
  { value: "no_return", label: "No return" },
  { value: "instant", label: "Instant return" },
  { value: "7_day", label: "7 days" },
]
const UNITS = ["kg", "g", "piece", "pack"]

interface DetailsStepProps extends StepProps {
  hasFamily: boolean
  onHasFamilyChange: (value: boolean) => void
  moreOpen: boolean
  onMoreOpenChange: (open: boolean) => void
  /** A store's own product: no shared pack-size groups, vendor or catalogue fields. */
  own?: boolean
}

export function DetailsStep({ form, patch, errors, hasFamily, onHasFamilyChange, moreOpen, onMoreOpenChange, own }: DetailsStepProps) {
  return (
    <>
      <StepHeading title="Tell customers more" hint="All optional." />
      <div className="space-y-1.5">
        <Label htmlFor="pf-description">Description</Label>
        <Textarea id="pf-description" rows={3} value={form.description} onChange={(e) => patch({ description: e.target.value })} />
        {errors.description && <ErrorText>{errors.description}</ErrorText>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cut" value={form.cutType} onChange={(cutType) => patch({ cutType })} placeholder="Curry Cut" suggestions={CUTS} error={errors.cutType} />
        <Field label="Pieces in a pack" value={form.pieceCount} onChange={(pieceCount) => patch({ pieceCount })} placeholder="8-10 pieces" error={errors.pieceCount} />
      </div>
      <Choice label="Skin" value={form.skinType} options={SKINS} onChange={(skinType) => patch({ skinType })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Shelf life" value={form.shelfLife} onChange={(shelfLife) => patch({ shelfLife })} placeholder="2 days" error={errors.shelfLife} />
        <Field label="Storage" value={form.storageInstructions} onChange={(storageInstructions) => patch({ storageInstructions })} placeholder="Keep at 0-4°C" error={errors.storageInstructions} />
      </div>

      {!own && <div className="space-y-4 border-t border-border pt-6">
        <Choice
          label="Do you sell other pack sizes of this?"
          value={hasFamily ? "yes" : "no"}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
          ]}
          onChange={(v) => onHasFamilyChange(v === "yes")}
        />
        {hasFamily && (
          <>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <ProductFamilySelector
                  value={form.productFamilyId}
                  onChange={(productFamilyId) => patch({ productFamilyId })}
                  categoryId={form.categoryId || null}
                />
                {errors.productFamilyId && <ErrorText>{errors.productFamilyId}</ErrorText>}
              </div>
              <Field label="This size is called" value={form.optionLabel} onChange={(optionLabel) => patch({ optionLabel })} placeholder="500 g" error={errors.optionLabel} />
            </div>
            <label className="flex min-h-8 items-center gap-2 text-sm font-medium">
              <Checkbox checked={form.isDefaultOption} onCheckedChange={(v) => patch({ isDefaultOption: v === true })} />
              Show this size first
            </label>
          </>
        )}
      </div>}

      <details open={moreOpen} onToggle={(e) => onMoreOpenChange(e.currentTarget.open)} className="border-t border-border pt-5">
        <summary className="min-h-8 cursor-pointer text-sm font-bold">More options</summary>
        <div className="space-y-6 pt-4">
          <TagField label="Cuts customers can choose" value={form.cutOptions} onChange={(cutOptions) => patch({ cutOptions })} suggestions={CUTS} placeholder="Type a cut, press Enter" error={errors.cutOptions} />
          <TagField label="Sizes customers can choose" value={form.pieceOptions} onChange={(pieceOptions) => patch({ pieceOptions })} placeholder="Type a size, press Enter" error={errors.pieceOptions} />
          <TagField label="Badges" value={form.customBadges} onChange={(customBadges) => patch({ customBadges })} placeholder="Bestseller" error={errors.customBadges} />
          <Choice label="Food type" value={form.foodType} options={FOOD_TYPES} onChange={(foodType) => patch({ foodType })} />
          <Choice label="Sold by" value={form.unit} options={[...new Set([...UNITS, form.unit])].map((u) => ({ value: u, label: u }))} onChange={(unit) => patch({ unit })} />
          <Choice label="Returns" value={form.returnPolicy} options={RETURNS} onChange={(returnPolicy) => patch({ returnPolicy })} />
          <Field label="Allergens" value={form.allergenInfo} onChange={(allergenInfo) => patch({ allergenInfo })} error={errors.allergenInfo} />
          <div className="space-y-1.5">
            <Label>Certificates</Label>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {[...new Set([...CERTIFICATES, ...form.certifications])].map((cert) => (
                <label key={cert} className="flex min-h-8 items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.certifications.includes(cert)}
                    onCheckedChange={(v) =>
                      patch({
                        certifications:
                          v === true ? [...form.certifications, cert] : form.certifications.filter((c) => c !== cert),
                      })
                    }
                  />
                  {cert}
                </label>
              ))}
            </div>
          </div>
          {!own && <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
            <Field label="Vendor" value={form.vendorName} onChange={(vendorName) => patch({ vendorName })} error={errors.vendorName} />
            <Field label="Vendor FSSAI number" value={form.vendorFssai} onChange={(vendorFssai) => patch({ vendorFssai })} error={errors.vendorFssai} />
            <Field label="Vendor address" value={form.vendorAddress} onChange={(vendorAddress) => patch({ vendorAddress })} className="sm:col-span-2" />
          </div>}
          <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
            <Field label="Cost price (₹)" kind="money" value={form.costPrice} onChange={(costPrice) => patch({ costPrice })} />
            <Field label="Wholesale price (₹)" kind="money" value={form.wholesalePrice} onChange={(wholesalePrice) => patch({ wholesalePrice })} />
            <Field label="Most one customer can order" kind="whole" value={form.maxOrderQty} onChange={(maxOrderQty) => patch({ maxOrderQty })} placeholder="No limit" />
            {!own && <Field label="Catalogue stock" kind="whole" value={form.stock} onChange={(stock) => patch({ stock })} />}
            {!own && <Field label="SKU" value={form.sku} onChange={(sku) => patch({ sku })} error={errors.sku} />}
            <Field label="Barcode" value={form.barcode} onChange={(barcode) => patch({ barcode })} error={errors.barcode} />
            {hasFamily && (
              <Field label="Position in the size list" kind="whole" value={form.optionSortOrder} onChange={(optionSortOrder) => patch({ optionSortOrder })} />
            )}
          </div>
          <div className="flex flex-wrap gap-8 border-t border-border pt-6">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={form.isActive} onCheckedChange={(isActive) => patch({ isActive })} aria-label="Active" /> {own ? "Show to customers" : "Active"}
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={form.isFeatured} onCheckedChange={(isFeatured) => patch({ isFeatured })} aria-label="Featured" /> Featured
            </label>
          </div>
        </div>
      </details>
    </>
  )
}

function TagField({ label, error, ...props }: { label: string; error?: string } & React.ComponentProps<typeof TagInput>) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <TagInput {...props} />
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
