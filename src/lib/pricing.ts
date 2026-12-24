/**
 * The price rule the backend applies everywhere (backend
 * `src/utils/effectivePrice.js`). Used here only to preview it:
 *   - a blank shop price uses the catalogue price
 *   - the catalogue sale price is inherited only with the catalogue price
 *   - a sale counts only when it is above 0 and below the price
 */
type PriceInput = number | string | null | undefined

export interface ResolvedPrice {
  list: number | null
  sale: number | null
  effective: number | null
}

export function toPrice(value: PriceInput): number | null {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : null
}

export function resolvePrice(input: {
  shopPrice?: PriceInput
  shopSalePrice?: PriceInput
  catalogPrice?: PriceInput
  catalogSalePrice?: PriceInput
}): ResolvedPrice {
  const own = toPrice(input.shopPrice)
  const list = own ?? toPrice(input.catalogPrice)
  const candidate =
    toPrice(input.shopSalePrice) ?? (own === null ? toPrice(input.catalogSalePrice) : null)
  const sale = list !== null && candidate !== null && candidate < list ? candidate : null
  return { list, sale, effective: sale ?? list }
}

/** Message for a sale price that would not work, or null when it is fine. */
export function salePriceError(listPrice: PriceInput, salePrice: PriceInput): string | null {
  const sale = toPrice(salePrice)
  const list = toPrice(listPrice)
  if (sale === null || list === null) return null
  return sale < list ? null : `Sale price must be lower than ₹${list}`
}
