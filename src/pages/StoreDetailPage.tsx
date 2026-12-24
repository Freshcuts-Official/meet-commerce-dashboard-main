import { useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ShopProductsTab } from "@/components/products/ShopProductsTab"
import { MoneyTab } from "@/components/stores/MoneyTab"
import { OverviewTab } from "@/components/stores/OverviewTab"
import { LoadProblem, Loading } from "@/components/stores/SalesFigures"
import { SettingsTab } from "@/components/stores/SettingsTab"
import { StaffTab } from "@/components/stores/StaffTab"
import { DeleteStoreDialog, PauseStoreDialog, useSetStoreOpen } from "@/components/stores/StoreDialogs"
import { StoreStatus } from "@/components/stores/StoreStatus"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ApiError } from "@/services/apiClient"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type Shop } from "@/services/shopManagementService"

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "products", label: "Products" },
  { id: "staff", label: "Staff" },
  { id: "money", label: "Money" },
  { id: "settings", label: "Settings" },
]

const BackLink = () => (
  <Link to="/shops" className="inline-flex min-h-11 items-center text-sm font-bold text-muted-foreground underline underline-offset-4">Stores</Link>
)

export function StoreDetailPage() {
  const { id = "" } = useParams<{ id: string }>()
  const { data: shop, error, refetch } = useQuery({
    queryKey: queryKeys.shops.detail(id),
    queryFn: () => shopManagementService.getShop(id),
    enabled: !!id,
  })

  if (shop) return <StorePage shop={shop} />
  return (
    <div className="space-y-4">
      <BackLink />
      {!error ? <Loading /> : error instanceof ApiError && error.status === 404
        ? <p className="text-sm">This store does not exist any more.</p>
        : <LoadProblem onRetry={() => refetch()} />}
    </div>
  )
}

function StorePage({ shop }: { shop: Shop }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<"pause" | "delete" | null>(null)
  const setOpen = useSetStoreOpen(shop)
  const tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "overview"
  const go = (next: string) => setParams(next === "overview" ? {} : { tab: next })
  const openStore = () => setOpen.mutate(true)

  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]">{shop.name}</h1>
            <p className="text-sm text-muted-foreground">{shop.city}, {shop.branch_code}</p>
          </div>
          <div className="flex items-center gap-4">
            <StoreStatus open={shop.is_active} />
            {shop.is_active
              ? <Button variant="outline" className="h-11" onClick={() => setDialog("pause")}>Pause</Button>
              : <Button className="h-11" disabled={setOpen.isPending} onClick={openStore}>Open store</Button>}
          </div>
        </div>
      </header>

      <nav aria-label="Store" className="no-scrollbar flex gap-5 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={t.id === tab ? "page" : undefined}
            onClick={() => go(t.id)}
            className={cn(
              "min-h-11 whitespace-nowrap border-b-2 text-sm font-bold",
              t.id === tab ? "border-brand-raspberry text-brand-raspberry" : "border-transparent text-muted-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && <OverviewTab shop={shop} onTab={go} />}
      {tab === "products" && <ShopProductsTab shopId={shop.id} shopName={shop.name} />}
      {tab === "staff" && <StaffTab shop={shop} />}
      {tab === "money" && <MoneyTab shop={shop} />}
      {tab === "settings" && <SettingsTab shop={shop} onPause={() => setDialog("pause")} onOpen={openStore} onDelete={() => setDialog("delete")} />}

      {dialog === "pause" && <PauseStoreDialog shop={shop} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteStoreDialog shop={shop} onClose={() => setDialog(null)} onDeleted={() => navigate("/shops", { replace: true })} />
      )}
    </div>
  )
}
