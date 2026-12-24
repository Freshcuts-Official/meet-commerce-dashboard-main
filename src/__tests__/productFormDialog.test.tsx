import { beforeEach, describe, expect, it, vi } from "vitest"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

const api = vi.hoisted(() => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  createShopProduct: vi.fn(),
}))
vi.mock("@/services/productsAdminService", () => ({ ...api, getProduct: vi.fn(), getProducts: vi.fn(), deleteProduct: vi.fn() }))
vi.mock("@/services/shopProductsAdminService", async (original) => ({ ...(await original<object>()), createShopProduct: api.createShopProduct }))
vi.mock("@/hooks/useCategoriesAdmin", () => ({ useAdminCategories: () => ({ data: [{ id: "c1", name: "Chicken", category_type: "STANDARD" }] }) }))
const shops = [{ id: "s1", name: "Shop A", is_active: true }]
vi.mock("@/context/ShopScopeContext", () => ({ useShopScope: () => ({ shops, isLoading: false, activeShopId: "s1" }) }))

vi.mock("@/hooks/useProductFamiliesAdmin", () => ({
  useProductFamily: (id?: string) => ({ data: id ? { id, name: "Curry Cut Group" } : undefined }),
  useProductFamiliesList: () => ({ data: { items: [] }, isLoading: false }),
  useCreateProductFamily: () => ({ isPending: false }),
}))

import { ProductFormDialog } from "@/components/products/ProductFormDialog"

// jsdom has no layout engine; Radix's checkbox only needs the constructor.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

describe("ProductFormDialog", () => {
  it("explains what is missing, then publishes; a retry after a shop error does not create the product twice", async () => {
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProductFormDialog open onClose={onClose} />
      </QueryClientProvider>
    )
    click("Next")
    expect(screen.getByText("Enter the product name")).toBeTruthy()
    expect(screen.getByText("Choose a category")).toBeTruthy()
    expect(screen.getByText("Enter the price")).toBeTruthy()

    type("Product name", "Chicken Curry Cut")
    click("Chicken")
    type("Price (₹)", "300")
    type("Sale price (₹)", "300")
    click("Next")
    expect(screen.getByText("Sale price must be lower than ₹300")).toBeTruthy()
    type("Sale price (₹)", "250")
    click("Next")
    expect(screen.getByText("Tell customers more")).toBeTruthy()
    click("Next")
    click("Next")
    expect(screen.getByText("Enter the stock as a whole number")).toBeTruthy()
    type("Stock", "12")
    click("Next")
    expect(screen.getByText("Check and publish")).toBeTruthy()

    api.createProduct.mockResolvedValue({ id: "p1" })
    api.updateProduct.mockResolvedValue({ id: "p1" })
    api.createShopProduct.mockRejectedValueOnce(new Error("Shop is busy")).mockResolvedValueOnce({ id: "sp1" })
    click("Publish")
    expect(await screen.findByText("Shop is busy")).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()

    await waitFor(() => expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(false))
    click("Next")
    click("Publish")
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(api.createProduct).toHaveBeenCalledTimes(1)
    expect(api.createProduct.mock.calls[0][0]).toMatchObject({ name: "Chicken Curry Cut", price: 300, salePrice: 250, categoryId: "c1" })
    expect(api.updateProduct).toHaveBeenCalledTimes(1)
    expect(api.createShopProduct).toHaveBeenLastCalledWith("s1", {
      product_id: "p1", price: null, sale_price: null, stock_quantity: 12, is_available: true,
    })
  })

  it("opens already grouped when started from a group's Add Option", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProductFormDialog open onClose={vi.fn()} initialFamilyId="f1" initialOptionLabel="1 kg" />
      </QueryClientProvider>
    )
    click("Details")
    expect(screen.getByRole("button", { name: "Curry Cut Group" })).toBeTruthy()
    expect((screen.getByLabelText("This size is called") as HTMLInputElement).value).toBe("1 kg")
  })
})
