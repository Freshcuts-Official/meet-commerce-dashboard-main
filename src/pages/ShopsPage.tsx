import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { AddStoreFlow } from "@/components/stores/AddStoreFlow"
import { StoreStatus } from "@/components/stores/StoreStatus"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { count, inr } from "@/lib/stores"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService } from "@/services/shopManagementService"

const COLUMNS = "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 md:grid-cols-[2.2fr_1fr_1fr_0.8fr_1fr]"

export function ShopsPage() {
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState("")
  const { data: shops, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.shops.list(),
    queryFn: shopManagementService.getShops,
  })

  const term = search.trim().toLowerCase()
  const found = (shops ?? []).filter((s) => `${s.name} ${s.city} ${s.pincode} ${s.branch_code}`.toLowerCase().includes(term))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Stores</h1>
        <Button className="h-11" onClick={() => setAdding(true)}>Add store</Button>
      </div>

      {(shops?.length ?? 0) > 5 && (
        <Input type="search" aria-label="Search stores" placeholder="Search by name, city or PIN code" className="h-11 max-w-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-lg bg-secondary" />
      ) : isError ? (
        <p className="text-sm">
          The stores could not be loaded. <button className="font-bold underline underline-offset-4" onClick={() => refetch()}>Try again</button>
        </p>
      ) : found.length === 0 ? (
        <p className="text-sm text-muted-foreground">{term ? "No store matches." : "No stores yet. Add your first one."}</p>
      ) : (
        <div>
          <div aria-hidden className={`${COLUMNS} hidden pb-2.5 text-[13px] text-muted-foreground md:grid`}>
            <span>Store</span>
            <span className="text-right">Orders</span>
            <span className="text-right">Net sales</span>
            <span className="text-right">Staff</span>
            <span className="text-right">Status</span>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {found.map((shop) => (
              <li key={shop.id}>
                <Link to={`/shops/${shop.id}`} className={`${COLUMNS} py-4 hover:bg-accent/60 md:px-1`}>
                  <span className="min-w-0">
                    <span className="block font-bold [overflow-wrap:anywhere]">{shop.name}</span>
                    <span className="text-sm text-muted-foreground">{shop.city}, {shop.branch_code}</span>
                  </span>
                  <span className="hidden text-right tabular-nums md:block">{shop.total_orders.toLocaleString("en-IN")}</span>
                  <span className="hidden text-right tabular-nums md:block">{inr(shop.total_revenue)}</span>
                  <span className="hidden text-right tabular-nums md:block">{shop.staff_count ?? 0}</span>
                  <span className="text-right"><StoreStatus open={shop.is_active} /></span>
                  <span className="col-span-2 text-sm text-muted-foreground md:hidden">
                    {count(shop.total_orders, "order")}, {inr(shop.total_revenue)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <AddStoreFlow
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(shop) => { setAdding(false); navigate(`/shops/${shop.id}`) }}
      />
    </div>
  )
}
