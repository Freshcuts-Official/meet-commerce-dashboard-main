import type { CreateShopProductPayload, ShopProduct, UpdateShopProductPayload } from "@/types/shopProduct.types"
import { salePriceError, toPrice } from "@/lib/pricing"

/** One shop on the "Shops" step. Text values: an empty box means "not set". */
export interface ShopRow {
  shopId: string
  shopName: string
  on: boolean
  stock: string
  /** Blank = use the product's main price. */
  price: string
  sale: string
  /** What the shop has saved now; null when it does not carry the product. */
  saved: ShopProduct | null
  /** The saved listing could not be read, so this shop must not be changed. */
  loadFailed?: boolean
}

const priceText = (value: number | string | null | undefined) => {
  const num = toPrice(value)
  return num === null ? "" : String(num)
}

/** The backend switches a listing off by itself at 0 stock; that still counts as sold here. */
const isSoldIn = (saved: ShopProduct) => saved.is_available || saved.stock_quantity === 0

export function buildShopRow(
  shop: { id: string; name: string },
  saved: ShopProduct | null,
  onByDefault = false
): ShopRow {
  return {
    shopId: shop.id,
    shopName: shop.name,
    on: saved ? isSoldIn(saved) : onByDefault,
    stock: saved ? String(saved.stock_quantity) : "",
    price: priceText(saved?.price),
    sale: priceText(saved?.sale_price),
    saved,
  }
}

export function shopRowError(row: ShopRow, catalogPrice: string): string | null {
  if (!row.on || row.loadFailed) return null
  if (!/^\d+$/.test(row.stock.trim())) return "Enter the stock as a whole number"
  return salePriceError(toPrice(row.price) ?? catalogPrice, row.sale)
}

export interface ShopChange {
  create?: Omit<CreateShopProductPayload, "product_id">
  update?: UpdateShopProductPayload
  stockDelta?: number
}

/** Only what differs from the saved listing; null when nothing changed. */
export function shopRowChange(row: ShopRow): ShopChange | null {
  if (row.loadFailed) return null
  const price = toPrice(row.price)
  const sale = toPrice(row.sale)
  const stock = parseInt(row.stock, 10) || 0
  const { saved } = row

  if (!saved) {
    return row.on ? { create: { price, sale_price: sale, stock_quantity: stock, is_available: true } } : null
  }
  // Switching a shop off hides the product there and keeps its price and stock.
  if (!row.on) return isSoldIn(saved) ? { update: { is_available: false } } : null

  const update: UpdateShopProductPayload = {}
  if (price !== toPrice(saved.price)) update.price = price
  if (sale !== toPrice(saved.sale_price)) update.sale_price = sale
  if (!isSoldIn(saved)) update.is_available = true
  const stockDelta = stock - saved.stock_quantity

  const change: ShopChange = {}
  if (Object.keys(update).length > 0) change.update = update
  if (stockDelta !== 0) change.stockDelta = stockDelta
  return change.update || change.stockDelta ? change : null
}
