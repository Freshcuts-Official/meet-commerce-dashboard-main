import { describe, expect, it } from "vitest"
import { buildShopRow, shopRowChange, shopRowError } from "@/lib/productShops"
import type { ShopProduct } from "@/types/shopProduct.types"

const shop = { id: "s1", name: "Shop A" }
const saved = { id: "sp1", price: "280.00", sale_price: null, stock_quantity: 10, is_available: true } as ShopProduct

describe("shop rows", () => {
  it("sends nothing when a saved shop is not touched", () => {
    expect(shopRowChange(buildShopRow(shop, saved))).toBeNull()
    expect(shopRowChange(buildShopRow(shop, null))).toBeNull()
  })

  it("adds a new shop with a blank price so it follows the main price", () => {
    expect(shopRowChange({ ...buildShopRow(shop, null, true), stock: "12" })).toEqual({
      create: { price: null, sale_price: null, stock_quantity: 12, is_available: true },
    })
  })

  it("sends only the price that changed, and stock as a difference", () => {
    expect(shopRowChange({ ...buildShopRow(shop, saved), price: "", stock: "7" })).toEqual({
      update: { price: null },
      stockDelta: -3,
    })
  })

  it("hides the product when a shop is switched off, and shows it again when on", () => {
    expect(shopRowChange({ ...buildShopRow(shop, saved), on: false })).toEqual({ update: { is_available: false } })
    const hidden = { ...saved, is_available: false }
    expect(buildShopRow(shop, hidden).on).toBe(false)
    expect(shopRowChange({ ...buildShopRow(shop, hidden), on: true })).toEqual({ update: { is_available: true } })
  })

  it("treats a sold-out shop as still selling it", () => {
    const soldOut = { ...saved, stock_quantity: 0, is_available: false }
    expect(buildShopRow(shop, soldOut).on).toBe(true)
    expect(shopRowChange(buildShopRow(shop, soldOut))).toBeNull()
  })

  it("never changes a shop that could not be loaded", () => {
    const row = { ...buildShopRow(shop, null, true), stock: "5", loadFailed: true }
    expect(shopRowChange(row)).toBeNull()
    expect(shopRowError(row, "300")).toBeNull()
  })

  it("checks stock and the sale price against the price that applies", () => {
    const row = { ...buildShopRow(shop, null, true), stock: "" }
    expect(shopRowError(row, "300")).toMatch(/stock/)
    expect(shopRowError({ ...row, stock: "5", sale: "300" }, "300")).toMatch(/lower than ₹300/)
    expect(shopRowError({ ...row, stock: "5", price: "350", sale: "300" }, "300")).toBeNull()
  })
})
