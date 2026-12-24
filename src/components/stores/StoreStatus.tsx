import { cn } from "@/lib/utils"

export function StoreStatus({ open }: { open: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-sm font-bold", open ? "text-status-success" : "text-muted-foreground")}>
      <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
      {open ? "Open" : "Paused"}
    </span>
  )
}
