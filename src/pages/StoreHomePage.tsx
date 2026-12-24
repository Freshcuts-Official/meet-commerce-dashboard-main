import { useState } from "react"
import { Link } from "react-router-dom"
import { Choice } from "@/components/products/product-form/fields"
import { LoadProblem, Loading, RANGES, SalesChart, SalesFigures, useStoreSales, type StoreRange } from "@/components/stores/SalesFigures"
import { useAuth } from "@/context/AuthContext"
import type { OrderHealthCounts } from "@/types/overview.types"

const STAGES: { key: keyof OrderHealthCounts; label: string }[] = [
  { key: "placed", label: "New" },
  { key: "preparing", label: "Preparing" },
  { key: "packed", label: "Packed" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
]

/** What someone signed in to one store sees first: that store, nothing else. */
export function StoreHomePage() {
  const { myShopId, myShopName, myShopRole } = useAuth()
  const [range, setRange] = useState<StoreRange>("today")
  const sales = useStoreSales(myShopId ?? "", range)
  const runsStore = myShopRole === "SHOP_ADMIN" || myShopRole === "SHOP_MANAGER"
  const counts = sales.data?.order_health?.current

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">{myShopName ?? "Your store"}</h1>
        {runsStore && (
          <Link to="/riders" className="inline-flex min-h-11 items-center rounded-md border border-input px-5 text-sm font-bold hover:bg-accent">Riders</Link>
        )}
      </div>
      <Choice label="Period" value={range} options={RANGES} onChange={setRange} />
      <section>
        <h2 className="mb-3 font-extrabold">Orders</h2>
        {sales.isError ? <LoadProblem onRetry={() => sales.refetch()} /> : !counts ? <Loading /> : (
          <dl className="max-w-xl divide-y divide-border border-y border-border">
            {STAGES.map(({ key, label }) => (
              <div key={key} className="flex justify-between gap-4 py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-bold tabular-nums">{counts[key].toLocaleString("en-IN")}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      {runsStore && !sales.isError && (
        <>
          <SalesFigures sales={sales} />
          <SalesChart sales={sales} />
        </>
      )}
    </div>
  )
}
