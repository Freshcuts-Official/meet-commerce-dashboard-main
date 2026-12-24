import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"

vi.mock("@/components/products/ProductFormDialog", () => ({
  ProductFormDialog: ({ open }: { open: boolean }) => (open ? <div>product form open</div> : null),
}))
vi.mock("@/components/products/ShopProductsTab", () => ({ ShopProductsTab: () => <div>shop list</div> }))
vi.mock("@/hooks/useProductsAdmin", () => ({
  useAdminProducts: () => ({ data: { products: [] }, isLoading: false }),
  useDeleteProduct: () => ({ mutate: vi.fn() }),
}))
vi.mock("@/hooks/useCategoriesAdmin", () => ({ useAdminCategories: () => ({ data: [] }) }))

import ProductsPage from "@/pages/ProductsPage"

afterEach(cleanup)

describe("Products page: Add Product", () => {
  it.each(["Master Catalog", "Shop Products"])("opens the form from the %s tab", (tab) => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>)
    fireEvent.mouseDown(screen.getByRole("tab", { name: tab }), { button: 0 })
    if (tab === "Shop Products") screen.getByText("shop list")
    fireEvent.click(screen.getByRole("button", { name: "Add Product" }))
    screen.getByText("product form open")
  })
})
