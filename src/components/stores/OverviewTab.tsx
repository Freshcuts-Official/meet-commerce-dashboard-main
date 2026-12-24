import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Choice } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { useShopScope } from "@/context/ShopScopeContext"
import { count, inr } from "@/lib/stores"
import { cn } from "@/lib/utils"
import type { Shop } from "@/services/shopManagementService"
import { Loading, LoadProblem, RANGES, SalesChart, SalesFigures, useStoreSales, type StoreRange } from "./SalesFigures"
import { useSetStoreOpen, useStoreSummary } from "./StoreDialogs"

const STATUS: Record<string, [string, string]> = {
  PENDING: ["New", "text-status-warning"],
  CONFIRMED: ["Confirmed", "text-status-warning"],
  PREPARING: ["Preparing", "text-status-warning"],
  PACKED: ["Packed", "text-status-warning"],
  OUT_FOR_DELIVERY: ["Out for delivery", "text-status-info"],
  DELIVERED: ["Delivered", "text-status-success"],
  CANCELLED: ["Cancelled", "text-muted-foreground"],
  REFUNDED: ["Refunded", "text-muted-foreground"],
}

export function OverviewTab({ shop, onTab }: { shop: Shop; onTab: (tab: string) => void }) {
  const navigate = useNavigate()
  const { setActiveShop } = useShopScope()
  const [range, setRange] = useState<StoreRange>("7d")
  const summary = useStoreSummary(shop.id)
  const sales = useStoreSales(shop.id, range)
  const setOpen = useSetStoreOpen(shop)

  if (summary.isError) return <LoadProblem onRetry={() => summary.refetch()} />
  if (!summary.data) return <Loading />
  const now = summary.data

  /** Orders and Returns follow the shop picked in the top bar. */
  const goTo = (path: string) => {
    setActiveShop(shop)
    navigate(path)
  }

  if (now.all_orders === 0) {
    const todo = [
      { label: "Add products", done: now.products > 0, note: count(now.products, "product"), action: "Add", go: () => onTab("products") },
      { label: "Add staff", done: now.staff_active > 0, note: count(now.staff_active, "person", "people"), action: "Add", go: () => onTab("staff") },
      { label: "Open the store", done: shop.is_active, note: "Open", action: "Open", go: () => setOpen.mutate(true) },
    ]
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          No orders yet.{todo.some((t) => !t.done) && " Finish these to start selling:"}
        </p>
        <ul className="divide-y divide-border border-y border-border">
          {todo.map((t) => (
            <li key={t.label} className="flex min-h-16 items-center justify-between gap-4 font-bold">
              {t.label}
              {t.done
                ? <span className="text-sm text-status-success">{t.note}</span>
                : <Button variant="outline" className="h-11" disabled={setOpen.isPending} onClick={t.go}>{t.action}</Button>}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  const attention = [
    { text: count(now.open_orders, "open order"), n: now.open_orders, tone: "text-status-warning", go: () => goTo("/orders") },
    { text: count(now.pending_refunds, "refund request"), n: now.pending_refunds, tone: "text-status-warning", go: () => goTo("/returns") },
    { text: `${count(now.low_stock, "product")} low on stock`, n: now.low_stock, tone: "text-status-warning", go: () => onTab("products") },
    { text: `${count(now.out_of_stock, "product")} out of stock`, n: now.out_of_stock, tone: "text-status-danger", go: () => onTab("products") },
  ].filter((a) => a.n > 0)

  const facts: [string, string][] = [
    ["Products on sale", `${now.available_products} of ${now.products}`],
    [now.uncosted_products ? "Stock value, where cost is known" : "Stock value, at cost", inr(now.stock_value)],
    ["Staff who can sign in", String(now.staff_active)],
    ["Riders", String(now.riders)],
    ["Customers in area", now.customers.toLocaleString("en-IN")],
  ]

  return (
    <div className="space-y-8">
      <Choice label="Period" value={range} options={RANGES} onChange={setRange} />

      <SalesFigures sales={sales} />

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-8">
          <SalesChart sales={sales} />
          <section>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold">Latest orders</h2>
              <button type="button" className="min-h-11 text-sm font-bold underline underline-offset-4" onClick={() => goTo("/orders")}>All orders</button>
            </div>
            <ul className="divide-y divide-border border-y border-border">
              {now.recent_orders.map((o) => {
                const [label, tone] = STATUS[o.status] ?? [o.status, "text-muted-foreground"]
                return (
                  <li key={o.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{o.customer_name || "Customer"}</span>
                      <span className="block truncate text-sm text-muted-foreground">{o.order_number}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-bold tabular-nums">{inr(o.total_payable)}</span>
                      <span className={cn("text-sm font-bold", tone)}>{label}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 font-extrabold">Needs attention</h2>
            {attention.length === 0 ? <p className="border-y border-border py-3 text-sm text-muted-foreground">Nothing right now.</p> : (
              <ul className="divide-y divide-border border-y border-border">
                {attention.map((a) => (
                  <li key={a.text} className="flex items-center justify-between gap-4">
                    <span className={cn("font-bold", a.tone)}>{a.text}</span>
                    <button type="button" aria-label={`View ${a.text}`} className="min-h-12 text-sm font-bold underline underline-offset-4" onClick={a.go}>View</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-3 font-extrabold">Right now</h2>
            <dl className="divide-y divide-border border-y border-border">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-3">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  )
}
