import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { ErrorText, Field } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useShopScope } from "@/context/ShopScopeContext"
import { count, friendlyError } from "@/lib/stores"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type Shop, type ShopSummary } from "@/services/shopManagementService"

export function useStoreSummary(shopId: string) {
  return useQuery({
    queryKey: queryKeys.shops.summary(shopId),
    queryFn: () => shopManagementService.getSummary(shopId),
    refetchInterval: 60_000,
  })
}

/** Open or pause a store, and tell every screen that shows it. */
export function useSetStoreOpen(shop: Shop) {
  const queryClient = useQueryClient()
  const { refreshShops } = useShopScope()
  return useMutation({
    mutationFn: (open: boolean) => shopManagementService.updateShop(shop.id, { is_active: open }),
    onSuccess: async (_shop, open) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.shops.all }), refreshShops()])
      toast.success(open ? "Store is open" : "Store is paused")
    },
    onError: (error) => toast.error(friendlyError(error, "That did not work. Please try again.")),
  })
}

interface ConfirmProps {
  title: string
  children?: ReactNode
  action: string
  danger?: boolean
  busy?: boolean
  disabled?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function Confirm({ title, children, action, danger, busy, disabled, onConfirm, onClose }: ConfirmProps) {
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-5 overflow-y-auto rounded-xl">
        <DialogTitle className="pr-6 text-xl font-extrabold [overflow-wrap:anywhere]">{title}</DialogTitle>
        {children}
        <div className="flex justify-end gap-3">
          <Button variant="outline" className="h-11" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button variant={danger ? "destructive" : "default"} className="h-11" disabled={busy || disabled} onClick={onConfirm}>
            {busy && <Loader2 className="animate-spin" />}
            {action}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const Points = ({ items }: { items: (string | false | null | undefined)[] }) => (
  <ul className="list-disc space-y-2 pl-5 text-sm marker:text-ink">
    {items.filter(Boolean).map((item) => <li key={item as string}>{item}</li>)}
  </ul>
)

export function PauseStoreDialog({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const { data: summary } = useStoreSummary(shop.id)
  const setOpen = useSetStoreOpen(shop)
  return (
    <Confirm title={`Pause ${shop.name}?`} action="Pause store" busy={setOpen.isPending} onClose={onClose} onConfirm={() => setOpen.mutate(false, { onSuccess: onClose })}>
      <Points
        items={[
          "New orders stop straight away. Nearby customers move to another store if one covers them.",
          !!summary?.open_orders && `${count(summary.open_orders, "open order")} will not be cancelled. Finish them from HQ.`,
          !!summary?.staff_active && `${count(summary.staff_active, "staff member")} cannot sign in here until you open it again.`,
          "Products, stock and money records stay as they are.",
        ]}
      />
    </Confirm>
  )
}

const BLOCKERS: { key: keyof ShopSummary["blockers"]; one: string; to?: string }[] = [
  { key: "open_orders", one: "open order", to: "/orders" },
  { key: "scheduled_orders", one: "scheduled order", to: "/orders" },
  { key: "bulk_orders", one: "bulk order", to: "/orders" },
  { key: "supply_orders", one: "supply order", to: "/procurement/supplies" },
  { key: "pending_refunds", one: "refund request", to: "/returns" },
]

export function DeleteStoreDialog({ shop, onClose, onDeleted }: { shop: Shop; onClose: () => void; onDeleted: () => void }) {
  const queryClient = useQueryClient()
  const { refreshShops, activeShopId, setActiveShop } = useShopScope()
  const { data: summary, isError, refetch } = useStoreSummary(shop.id)
  const setOpen = useSetStoreOpen(shop)
  const [typed, setTyped] = useState("")

  const remove = useMutation({
    mutationFn: () => shopManagementService.deleteShop(shop.id),
    onSuccess: async () => {
      if (activeShopId === shop.id) setActiveShop(null)
      onDeleted()
      toast.success("Store deleted")
      queryClient.removeQueries({ queryKey: queryKeys.shops.detail(shop.id) })
      queryClient.removeQueries({ queryKey: queryKeys.shops.summary(shop.id) })
      await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.shops.list() }), refreshShops()])
    },
    // Something new may have come in since the dialog opened: show it.
    onError: () => refetch(),
  })

  if (!summary) {
    return (
      <Confirm title={`Delete ${shop.name}?`} action="Delete store" danger disabled onConfirm={() => {}} onClose={onClose}>
        <p className="text-sm text-muted-foreground">{isError ? "Could not check this store. Close and try again." : "Checking for unfinished work…"}</p>
      </Confirm>
    )
  }

  if (!summary.can_delete) {
    const left = BLOCKERS.filter((b) => summary.blockers[b.key] > 0)
    return (
      <Confirm
        title="You cannot delete this yet"
        action={shop.is_active ? "Pause store" : "OK"}
        busy={setOpen.isPending}
        onClose={onClose}
        onConfirm={() => (shop.is_active ? setOpen.mutate(false, { onSuccess: onClose }) : onClose())}
      >
        <p className="text-sm">Finish or cancel these first:</p>
        <ul className="divide-y divide-border border-y border-border">
          {left.map((b) => (
            <li key={b.key} className="flex min-h-12 items-center justify-between gap-4 text-sm font-bold">
              {count(summary.blockers[b.key], b.one)}
              {b.to && <Link to={b.to} onClick={() => setActiveShop(shop)} className="py-3 underline underline-offset-4">View</Link>}
            </li>
          ))}
        </ul>
        {shop.is_active && <p className="text-sm text-muted-foreground">You can pause the store now, so no new orders come in.</p>}
      </Confirm>
    )
  }

  return (
    <Confirm title={`Delete ${shop.name}?`} action="Delete store" danger busy={remove.isPending} disabled={typed.trim() !== shop.name.trim()} onClose={onClose} onConfirm={() => remove.mutate()}>
      <Points
        items={[
          "This cannot be undone.",
          !!summary.staff_total && `${count(summary.staff_total, "staff member")} will lose access to this store.`,
          !!summary.products && `${count(summary.products, "product")} here will go off sale.`,
          summary.pending_payout + summary.held_payout > 0 && "Some payouts are not marked as paid. They stay in Finance.",
          "Past orders, payouts and reports are kept.",
        ]}
      />
      <Field label="Type the store name to confirm" placeholder={shop.name} value={typed} onChange={setTyped} />
      {remove.error && <ErrorText>{friendlyError(remove.error, "The store was not deleted. Please try again.")}</ErrorText>}
    </Confirm>
  )
}
