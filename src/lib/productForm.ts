import type {
  AdminProduct,
  FoodType,
  OriginTag,
  ProductPayload,
  ReturnPolicy,
  SkinType,
} from "@/types/product.types"
import { salePriceError, toPrice } from "@/lib/pricing"

/**
 * Everything the product form knows, kept apart from the UI. Numbers the admin
 * types stay as text so an empty box means "not set" and never becomes 0.
 */
export interface ProductFormState {
  name: string
  description: string
  price: string
  salePrice: string
  costPrice: string
  wholesalePrice: string
  categoryId: string
  stock: string
  unit: string
  netQuantity: string
  images: string[]
  sku: string
  barcode: string
  lowStockThreshold: string
  maxOrderQty: string
  isActive: boolean
  isFeatured: boolean
  cutType: string
  pieceCount: string
  skinType: SkinType
  cutOptions: string[]
  pieceOptions: string[]
  foodType: FoodType
  originTag: OriginTag
  customBadges: string[]
  displayDeliveryMinutes: string
  ingredients: string
  allergenInfo: string
  shelfLife: string
  storageInstructions: string
  certifications: string[]
  vendorName: string
  vendorAddress: string
  vendorFssai: string
  returnPolicy: ReturnPolicy
  metaTitle: string
  metaDescription: string
  productFamilyId: string | null
  optionLabel: string
  optionSortOrder: string
  isDefaultOption: boolean
}

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value))
/** DECIMAL columns arrive as "300.00"; show the admin 300. */
const money = (value: unknown) => {
  const num = text(value) === "" ? NaN : Number(value)
  return Number.isFinite(num) && num > 0 ? String(num) : ""
}

/**
 * `product` must be the full record from GET /products/:id. A list row leaves
 * out most fields, and saving a form built from one blanks them.
 */
export function buildProductForm(
  product?: AdminProduct | null,
  initialFamilyId?: string | null,
  initialOptionLabel?: string
): ProductFormState {
  const p: Partial<AdminProduct> = product ?? {}
  return {
    name: text(p.name),
    description: text(p.description),
    price: money(p.price),
    salePrice: money(p.sale_price),
    costPrice: money(p.cost_price),
    wholesalePrice: money(p.wholesale_price),
    categoryId: text(p.category_id),
    stock: text(p.stock_quantity ?? 0),
    unit: p.unit || "kg",
    netQuantity: text(p.net_quantity),
    images: p.images?.length ? p.images : p.thumbnail_url ? [p.thumbnail_url] : [],
    sku: text(p.sku),
    barcode: text(p.barcode),
    lowStockThreshold: text(p.low_stock_threshold ?? 10),
    maxOrderQty: text(p.max_order_qty),
    isActive: p.is_active ?? true,
    isFeatured: p.is_featured ?? false,
    cutType: text(p.cut_type),
    pieceCount: text(p.piece_count),
    skinType: p.skin_type ?? "NONE",
    cutOptions: p.cut_options ?? [],
    pieceOptions: p.piece_options ?? [],
    foodType: p.food_type ?? "NON_VEG",
    originTag: p.origin_tag ?? "NONE",
    customBadges: p.custom_badges ?? [],
    displayDeliveryMinutes: text(p.display_delivery_minutes),
    ingredients: text(p.ingredients),
    allergenInfo: text(p.allergen_info),
    shelfLife: text(p.shelf_life),
    storageInstructions: text(p.storage_instructions),
    certifications: p.certifications ?? [],
    vendorName: text(p.vendor_name),
    vendorAddress: text(p.vendor_address),
    vendorFssai: text(p.vendor_fssai),
    returnPolicy: p.return_policy ?? "no_return",
    metaTitle: text(p.meta_title),
    metaDescription: text(p.meta_description),
    productFamilyId: product ? p.product_family_id ?? null : initialFamilyId ?? null,
    optionLabel: product ? text(p.option_label) : initialOptionLabel ?? "",
    optionSortOrder: text(p.option_sort_order ?? 0),
    isDefaultOption: p.is_default_option ?? false,
  }
}

const whole = (value: string, fallback: number) => {
  const num = parseInt(value, 10)
  return Number.isFinite(num) && num >= 0 ? num : fallback
}

/** Every field is always sent; `null` is how an optional number is cleared. */
export function toProductPayload(form: ProductFormState): ProductPayload {
  const { price, salePrice, costPrice, wholesalePrice, ...rest } = form
  const payload: ProductPayload = {
    ...rest,
    name: form.name.trim(),
    price: toPrice(price) ?? 0,
    salePrice: toPrice(salePrice),
    costPrice: toPrice(costPrice),
    wholesalePrice: toPrice(wholesalePrice),
    stock: whole(form.stock, 0),
    lowStockThreshold: whole(form.lowStockThreshold, 10),
    maxOrderQty: whole(form.maxOrderQty, 0) || null,
    displayDeliveryMinutes: whole(form.displayDeliveryMinutes, 0) || null,
    optionSortOrder: whole(form.optionSortOrder, 0),
    isDefaultOption: form.productFamilyId ? form.isDefaultOption : false,
  }
  // The first photo is the cover. Create has no way to say "no cover" — it
  // just leaves the key out; update uses null to clear the old one.
  payload.thumbnailUrl = form.images[0] ?? null
  return payload
}

export type ProductFormErrors = Partial<Record<keyof ProductFormState, string>>

/** Longest text the API accepts; it rejects the whole save past these. */
const MAX_LENGTH: Partial<Record<keyof ProductFormState, number>> = {
  name: 200, description: 10000, netQuantity: 200, sku: 100, barcode: 100, cutType: 50, pieceCount: 30,
  allergenInfo: 1000, shelfLife: 200, storageInstructions: 500, vendorName: 200, vendorFssai: 50,
  optionLabel: 100, ingredients: 5000, metaTitle: 160, metaDescription: 500,
}
const MAX_TAG_LENGTH = 50

export function validateProductForm(form: ProductFormState): ProductFormErrors {
  const errors: ProductFormErrors = {}
  if (form.name.trim().length < 2) errors.name = "Enter the product name"
  if (!form.categoryId) errors.categoryId = "Choose a category"
  if (toPrice(form.price) === null) errors.price = "Enter the price"
  const sale = salePriceError(form.price, form.salePrice)
  if (sale) errors.salePrice = sale
  if (form.productFamilyId && !form.optionLabel.trim()) {
    errors.optionLabel = "Name this option, e.g. 500 g"
  }
  for (const [key, max] of Object.entries(MAX_LENGTH) as [keyof ProductFormState, number][]) {
    if (String(form[key]).length > max) errors[key] = `Too long: use up to ${max} characters`
  }
  for (const key of ["cutOptions", "pieceOptions", "customBadges"] as const) {
    if (form[key].some((tag) => tag.length > MAX_TAG_LENGTH)) {
      errors[key] = `Too long: use up to ${MAX_TAG_LENGTH} characters for each one`
    }
  }
  return errors
}
