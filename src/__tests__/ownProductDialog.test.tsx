import { beforeEach, expect, it, vi } from "vitest"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock("@/services/apiClient", async (original) => ({ ...(await original<object>()), apiClient: http }))
vi.mock("@/context/ShopScopeContext", () => ({ useShopScope: () => ({ shops: [], isLoading: false, activeShopId: null }) }))

import { ProductFormDialog } from "@/components/products/ProductFormDialog"

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  http.get.mockResolvedValue({ success: true, data: [{ id: "c1", name: "Fish" }] })
  http.post.mockResolvedValue({ success: true, data: { id: "p1" } })
})

it("creates a store's own product on that store's route, without the Shops step", async () => {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProductFormDialog open onClose={onClose} ownShop={{ id: "s1", name: "Howrah" }} />
    </QueryClientProvider>
  )
  await waitFor(() => screen.getByRole("button", { name: "Fish" }))
  expect(screen.queryByRole("button", { name: "Shops" })).toBeNull()

  type("Product name", "My prawns")
  type("Price (₹)", "300")
  click("Fish")
  click("Next")
  screen.getByText("Enter how many packs you have")
  type("Packs in stock", "12")
  click("Next")
  click("Next")
  screen.getByText("Only Howrah")
  click("Publish")

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  const [url, body] = http.post.mock.calls[0]
  expect(url).toBe("/api/v1/shops/s1/products/own")
  expect(body).toMatchObject({ name: "My prawns", price: 300, stock: 12, categoryId: "c1" })
  // HQ's category list is never asked for: a store may not read it.
  expect(http.get.mock.calls.map((c) => c[0])).not.toContain("/api/v1/categories/admin")
})
