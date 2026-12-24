import { useQuery } from "@tanstack/react-query"
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { count, fillSeries, inr } from "@/lib/stores"
import { cn } from "@/lib/utils"
import { overviewService } from "@/services/overviewService"
import { queryKeys } from "@/services/queryKeys"
import type { Metric, OverviewKpis } from "@/types/overview.types"

export type StoreRange = "today" | "7d" | "30d"
export const RANGES: { value: StoreRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
]

export const useStoreSales = (shopId: string, range: StoreRange) =>
  useQuery({
    queryKey: queryKeys.shops.overview(shopId, range),
    queryFn: () => overviewService.getOverview({ range }, shopId),
    staleTime: 30_000,
  })

export type StoreSales = ReturnType<typeof useStoreSales>

export const Loading = () => <div className="h-48 animate-pulse rounded-lg bg-secondary" />
export const LoadProblem = ({ onRetry }: { onRetry: () => void }) => (
  <p className="text-sm">
    This could not be loaded. <button type="button" className="font-bold underline underline-offset-4" onClick={onRetry}>Try again</button>
  </p>
)

export function SalesFigures({ sales }: { sales: StoreSales }) {
  const kpis = sales.data?.kpis
  const figures: { label: string; metric?: Metric; money?: boolean }[] = [
    { label: "Net sales", metric: kpis?.net_revenue, money: true },
    { label: "Orders", metric: kpis?.orders },
    { label: "Average order", metric: average(kpis), money: true },
    { label: "Refunds", metric: kpis?.refunds, money: true },
  ]

  if (sales.isError) return <LoadProblem onRetry={() => sales.refetch()} />
  return (
      <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4 lg:divide-x lg:divide-border">
        {figures.map(({ label, metric, money }, i) => (
          <div key={label} className={cn("py-4 lg:px-5 lg:first:pl-0", i % 2 === 1 && "border-l border-border pl-4 lg:border-l-0", i > 1 && "border-t border-border lg:border-t-0")}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-extrabold tabular-nums tracking-tight">
              {!sales.data ? "…" : metric?.value == null ? (money ? inr(0) : "0") : money ? inr(metric.value) : metric.value.toLocaleString("en-IN")}
            </dd>
            <dd className="text-sm"><Change metric={metric} lowerIsBetter={label === "Refunds"} /></dd>
          </div>
        ))}
      </dl>
  )
}

export function SalesChart({ sales }: { sales: StoreSales }) {
  const points = sales.data ? fillSeries(sales.data.series, sales.data.range) : []
  return (
    <section>
      <h2 className="mb-3 font-extrabold">Net sales</h2>
      <div className="h-52">
        {sales.data && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fontSize: 12, fill: "#667085" }} />
              <YAxis width={52} tickLine={false} axisLine={false} tickCount={4} tick={{ fontSize: 12, fill: "#667085" }} tickFormatter={(v: number) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`)} />
              <Tooltip
                cursor={{ fill: "#F1F2F5" }}
                content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as (typeof points)[number] | undefined) : undefined
                  return p ? (
                    <div className="rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-md">
                      <p className="text-muted-foreground">{p.label}</p>
                      <p className="font-bold">{inr(p.sales)}, {count(p.orders, "order")}</p>
                    </div>
                  ) : null
                }}
              />
              <Bar dataKey="sales" fill="#15161B" radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}

/** Net sales over orders, so it always agrees with the two figures beside it. */
export function average(kpis: OverviewKpis | null | undefined): Metric | undefined {
  if (!kpis) return undefined
  const per = (key: "value" | "previous") => {
    const orders = kpis.orders[key]
    return orders ? (kpis.net_revenue[key] ?? 0) / orders : null
  }
  const [value, previous] = [per("value"), per("previous")]
  return { value, previous, change_pct: value !== null && previous ? (value / previous - 1) * 100 : null }
}

export function Change({ metric, lowerIsBetter }: { metric?: Metric; lowerIsBetter?: boolean }) {
  const pct = metric?.change_pct
  if (pct == null || Math.round(pct) === 0) return <span className="text-muted-foreground">{pct == null ? "No earlier period" : "Same as before"}</span>
  const good = pct > 0 !== !!lowerIsBetter
  return (
    <>
      <span className={cn("font-bold", good ? "text-status-success" : "text-status-danger")}>{pct > 0 ? "+" : "−"}{Math.abs(Math.round(pct))}%</span>
      <span className="text-muted-foreground"> on before</span>
    </>
  )
}
