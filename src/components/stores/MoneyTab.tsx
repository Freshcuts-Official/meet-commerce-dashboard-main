import { useState } from "react"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Choice } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { friendlyError, inr, signedInr } from "@/lib/stores"
import { cn } from "@/lib/utils"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type DailyPayout, type Paged, type PayoutStatus, type Shop } from "@/services/shopManagementService"
import { Loading, LoadProblem, RANGES, useStoreSales, type StoreRange } from "./SalesFigures"
import { Confirm, useStoreSummary } from "./StoreDialogs"

const PAYOUT: Record<PayoutStatus, [string, string]> = {
  PENDING: ["To pay", "text-status-warning"],
  PROCESSING: ["Being paid", "text-status-info"],
  HELD: ["On hold", "text-status-danger"],
  PAID: ["Paid", "text-status-success"],
}

const ENTRY: Record<string, string> = {
  ORDER_REVENUE: "Order sale",
  PLATFORM_COMMISSION: "FreshCuts commission",
  DELIVERY_FEE: "Delivery fee",
  RIDER_COST: "Rider cost",
  COUPON_DISCOUNT: "Coupon discount",
  TAX: "Tax",
  REFUND: "Refund",
  PAYOUT: "Paid to store",
  ADJUSTMENT: "Correction",
}
const entryLabel = (type: string) => ENTRY[type] ?? type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ")

const day = (value: string) => new Date(value).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
const nextPage = <T,>(last: Paged<T>, all: Paged<T>[]) =>
  all.reduce((n, p) => n + p.items.length, 0) < last.total && last.items.length > 0 ? all.length + 1 : undefined

export function MoneyTab({ shop }: { shop: Shop }) {
  const queryClient = useQueryClient()
  const [range, setRange] = useState<StoreRange>("30d")
  const [side, setSide] = useState<"ALL" | "CREDIT" | "DEBIT">("ALL")
  const [paying, setPaying] = useState<DailyPayout | null>(null)
  const [downloading, setDownloading] = useState(false)
  const summary = useStoreSummary(shop.id)
  const sales = useStoreSales(shop.id, range)

  const payouts = useInfiniteQuery({
    queryKey: queryKeys.shops.payouts(shop.id),
    queryFn: ({ pageParam }) => shopManagementService.getDailyPayouts(shop.id, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPage<DailyPayout>,
  })
  const ledger = useInfiniteQuery({
    queryKey: [...queryKeys.shops.ledger(shop.id), side],
    queryFn: ({ pageParam }) => shopManagementService.getLedger(shop.id, pageParam, side === "ALL" ? undefined : side),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  })

  const act = useMutation({
    mutationFn: async (job: { run: () => Promise<unknown>; done: string }) => { await job.run() },
    onSuccess: async (_r, { done }) => {
      setPaying(null)
      toast.success(done)
      await Promise.all([queryKeys.shops.payouts(shop.id), queryKeys.shops.ledger(shop.id), queryKeys.shops.summary(shop.id)]
        .map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    },
    onError: (error) => toast.error(friendlyError(error, "That did not work. Please try again.")),
  })

  const download = async () => {
    setDownloading(true)
    try {
      const url = URL.createObjectURL(await shopManagementService.downloadLedger(shop.id))
      const link = Object.assign(document.createElement("a"), { href: url, download: `${shop.branch_code}-money.csv` })
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      toast.error(friendlyError(error, "The download did not work. Please try again."))
    } finally {
      setDownloading(false)
    }
  }

  // Days without a sale settle to zero; they are not payouts.
  const days = (payouts.data?.pages.flatMap((p) => p.items) ?? []).filter((d) => d.total_orders > 0 || Number(d.payout_amount) !== 0)
  const entries = ledger.data?.pages.flatMap((p) => p.items) ?? []
  const kpis = sales.data?.kpis
  const statement: [string, number, boolean?][] = kpis ? [
    ["Items sold", kpis.gross_revenue.value ?? 0],
    ["Discounts", -(kpis.discounts.value ?? 0)],
    ["Refunds", -(kpis.refunds.value ?? 0)],
    ["Net sales", kpis.net_revenue.value ?? 0, true],
  ] : []

  return (
    <div className="space-y-10">
      {summary.isError ? <LoadProblem onRetry={() => summary.refetch()} /> : (
        <dl className="grid divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {([["To pay the store", summary.data?.pending_payout], ["On hold", summary.data?.held_payout], ["Paid so far", summary.data?.paid_payout]] as const).map(([label, value]) => (
            <div key={label} className="py-4 sm:px-5 sm:first:pl-0">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-2xl font-extrabold tabular-nums tracking-tight">{value === undefined ? "…" : inr(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.7fr_1fr]">
        <section className="min-w-0">
          <h2 className="font-extrabold">Daily payouts</h2>
          <p className="mb-3 text-sm text-muted-foreground">Delivered orders before discounts, less commission and delivery fee. Each day runs from 5:30 am.</p>
          {payouts.isError ? <LoadProblem onRetry={() => payouts.refetch()} /> : !payouts.data ? <Loading /> : (
            <ul className="divide-y divide-border border-y border-border">
              {days.length === 0 && <li className="py-4 text-sm text-muted-foreground">The first payout appears the day after the first delivery.</li>}
              {days.map((d) => {
                const [label, tone] = PAYOUT[d.payout_status]
                return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                    <div>
                      <p className="font-bold">{day(d.period_start)}</p>
                      <p className="text-sm text-muted-foreground">
                        {d.total_orders} {d.total_orders === 1 ? "order" : "orders"}, sales {inr(d.gross_revenue)}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-bold tabular-nums">{signedInr(Number(d.payout_amount))}</p>
                        <p className={cn("text-sm font-bold", tone)}>{label}</p>
                      </div>
                      {d.payout_status === "PENDING" && (
                        <>
                          <Button variant="outline" className="h-11" disabled={act.isPending} onClick={() => act.mutate({ run: () => shopManagementService.holdPayout(d.id), done: "Put on hold" })}>Hold</Button>
                          <Button variant="outline" className="h-11" disabled={act.isPending} onClick={() => setPaying(d)}>Mark paid</Button>
                        </>
                      )}
                      {d.payout_status === "HELD" && (
                        <Button variant="outline" className="h-11" disabled={act.isPending} onClick={() => act.mutate({ run: () => shopManagementService.releasePayout(d.id), done: "Released" })}>Release</Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <More query={payouts} />
        </section>

        <section>
          <h2 className="mb-3 font-extrabold">Sales</h2>
          <Choice label="Period" value={range} options={RANGES} onChange={setRange} />
          {sales.isError ? <LoadProblem onRetry={() => sales.refetch()} /> : (
            <dl className="mt-4 divide-y divide-border border-y border-border">
              {statement.map(([label, value, total]) => (
                <div key={label} className="flex justify-between gap-4 py-3">
                  <dt className={total ? "font-bold" : "text-muted-foreground"}>{label}</dt>
                  <dd className={cn("tabular-nums", total && "font-bold")}>{signedInr(value)}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-2 text-sm text-muted-foreground">Includes orders that are not delivered yet.</p>
        </section>
      </div>

      <section>
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-extrabold">Money in and out</h2>
          <button type="button" disabled={downloading || !entries.length} onClick={download} className="min-h-11 text-sm font-bold underline underline-offset-4 disabled:opacity-40">
            {downloading ? "Downloading…" : "Download"}
          </button>
        </div>
        <div className="mb-4 mt-1">
          <Choice label="Show" value={side} options={[{ value: "ALL", label: "All" }, { value: "CREDIT", label: "In" }, { value: "DEBIT", label: "Out" }]} onChange={setSide} />
        </div>
        {ledger.isError ? <LoadProblem onRetry={() => ledger.refetch()} /> : !ledger.data ? <Loading /> : (
          <ul className="divide-y divide-border border-y border-border">
            {entries.length === 0 && <li className="py-4 text-sm text-muted-foreground">Nothing yet.</li>}
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-bold">{entryLabel(e.type)}</p>
                  <p className="text-sm text-muted-foreground">
                    {[e.order_number, new Date(e.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(", ")}
                  </p>
                </div>
                <p className={cn("font-bold tabular-nums", e.direction === "CREDIT" && "text-status-success")}>
                  {e.direction === "CREDIT" ? "+" : "−"} {inr(Math.abs(Number(e.amount)))}
                </p>
              </li>
            ))}
          </ul>
        )}
        <More query={ledger} />
      </section>

      {paying && (
        <Confirm
          title={`Mark ${inr(paying.payout_amount)} as paid?`}
          action="Mark paid"
          busy={act.isPending}
          onClose={() => setPaying(null)}
          onConfirm={() => act.mutate({ run: () => shopManagementService.markPayoutPaid(shop.id, paying.id), done: "Marked as paid" })}
        >
          <p className="text-sm">For {day(paying.period_start)}. Do this after you have sent the money: nothing is transferred from here, and it cannot be changed back.</p>
        </Confirm>
      )}
    </div>
  )
}

function More({ query }: { query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown } }) {
  if (!query.hasNextPage) return null
  return (
    <Button variant="outline" className="mt-4 h-11" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
      {query.isFetchingNextPage ? "Loading…" : "Show more"}
    </Button>
  )
}
