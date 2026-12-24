import { describe, expect, it } from "vitest"
import { resolvePrice, salePriceError } from "@/lib/pricing"
import { buildProductForm, toProductPayload, validateProductForm } from "@/lib/productForm"
import type { AdminProduct } from "@/types/product.types"

// A full GET /products/:id record: prices as numbers, every field filled.
const saved = {
  id: "p1", name: "Chicken Curry Cut", description: "Bone-in", price: 300, sale_price: 250, cost_price: 180,
  wholesale_price: 220, category_id: "c1", stock_quantity: 5, unit: "pack", net_quantity: "500 g",
  images: ["a.jpg", "b.jpg"], thumbnail_url: "a.jpg", sku: "S1", barcode: "890", low_stock_threshold: 7,
  max_order_qty: 4, is_active: false, is_featured: true, cut_type: "Curry Cut", piece_count: "8-10",
  skin_type: "SKINLESS", cut_options: ["Small"], piece_options: ["M"], food_type: "NON_VEG", origin_tag: "LOCAL",
  custom_badges: ["Bestseller"], display_delivery_minutes: 30, ingredients: "Chicken", allergen_info: "None",
  shelf_life: "2 days", storage_instructions: "4C", certifications: ["FSSAI"], vendor_name: "V",
  vendor_address: "Addr", vendor_fssai: "123", return_policy: "instant", meta_title: "mt", meta_description: "md",
  product_family_id: "f1", option_label: "500 g", option_sort_order: 2, is_default_option: true,
} as unknown as AdminProduct

describe("product form", () => {
  it("opening and saving without changes keeps every field", () => {
    expect(toProductPayload(buildProductForm(saved))).toEqual({
      name: "Chicken Curry Cut", description: "Bone-in", price: 300, salePrice: 250, costPrice: 180,
      wholesalePrice: 220, categoryId: "c1", stock: 5, unit: "pack", netQuantity: "500 g",
      images: ["a.jpg", "b.jpg"], thumbnailUrl: "a.jpg", sku: "S1", barcode: "890", lowStockThreshold: 7,
      maxOrderQty: 4, isActive: false, isFeatured: true, cutType: "Curry Cut", pieceCount: "8-10",
      skinType: "SKINLESS", cutOptions: ["Small"], pieceOptions: ["M"], foodType: "NON_VEG", originTag: "LOCAL",
      customBadges: ["Bestseller"], displayDeliveryMinutes: 30, ingredients: "Chicken", allergenInfo: "None",
      shelfLife: "2 days", storageInstructions: "4C", certifications: ["FSSAI"], vendorName: "V",
      vendorAddress: "Addr", vendorFssai: "123", returnPolicy: "instant", metaTitle: "mt", metaDescription: "md",
      productFamilyId: "f1", optionLabel: "500 g", optionSortOrder: 2, isDefaultOption: true,
    })
  })

  it("sends null, not a missing key, when a sale price is cleared", () => {
    const payload = toProductPayload({ ...buildProductForm(saved), salePrice: "", maxOrderQty: "" })
    expect(payload.salePrice).toBeNull()
    expect(payload.maxOrderQty).toBeNull()
  })

  it("asks for name, category and a real price", () => {
    expect(Object.keys(validateProductForm(buildProductForm()))).toEqual(["name", "categoryId", "price"])
    expect(validateProductForm({ ...buildProductForm(saved), price: "0" }).price).toBeTruthy()
    expect(validateProductForm({ ...buildProductForm(saved), salePrice: "300" }).salePrice).toMatch(/lower than ₹300/)
    expect(validateProductForm(buildProductForm(saved))).toEqual({})
  })
})

describe("length limits", () => {
  it("catches text the API would refuse", () => {
    const long = { ...buildProductForm(saved), pieceCount: "x".repeat(31), customBadges: ["y".repeat(51)] }
    expect(Object.keys(validateProductForm(long))).toEqual(["pieceCount", "customBadges"])
  })
})

describe("resolvePrice", () => {
  const catalog = { catalogPrice: "300.00", catalogSalePrice: "250.00" }
  it("follows the shared rule", () => {
    expect(resolvePrice(catalog)).toEqual({ list: 300, sale: 250, effective: 250 })
    expect(resolvePrice({ ...catalog, shopPrice: "280" })).toEqual({ list: 280, sale: null, effective: 280 })
    expect(resolvePrice({ ...catalog, shopPrice: "280", shopSalePrice: "240" }).effective).toBe(240)
    expect(resolvePrice({ catalogPrice: 300, catalogSalePrice: 350 }).effective).toBe(300)
    expect(salePriceError("100", "95")).toBeNull()
  })
})
