import type { ResolvedPrice } from "@/lib/pricing"

/** Whole rupees stay short (₹300); paise are never rounded away (₹249.50). */
export function formatPrice(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

/** What the customer pays, with the original price struck through on a sale. */
export function PriceText({ list, sale, effective }: ResolvedPrice) {
  if (effective === null || list === null) {
    return <span className="text-xs font-medium text-status-danger">No price</span>
  }
  return (
    <span className="whitespace-nowrap">
      {formatPrice(effective)}
      {sale !== null && (
        <span className="ml-1 text-xs text-muted-foreground line-through">{formatPrice(list)}</span>
      )}
    </span>
  )
}
