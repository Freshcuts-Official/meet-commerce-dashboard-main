import { useId, useState } from "react"
import { X } from "lucide-react"
import { ErrorText } from "@/components/products/product-form/fields"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { DeliveryAreaValue } from "@/lib/stores"
import { parsePincodeInput } from "@/utils/pincodes"
import { StoreMap } from "./StoreMap"

interface DeliveryAreaProps {
  value: DeliveryAreaValue
  onChange: (next: Partial<DeliveryAreaValue>) => void
  /** The store's own PIN code. It is always served, so it cannot be removed. */
  ownPincode: string
  radiusError?: string
}

export function DeliveryArea({ value, onChange, ownPincode, radiusError }: DeliveryAreaProps) {
  const id = useId()
  const [typed, setTyped] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  const radius = Number(value.radius)
  const pincodes = [...new Set([ownPincode, ...value.pincodes].filter(Boolean))]

  const add = () => {
    const { pincodes: found, invalid } = parsePincodeInput(typed)
    setProblem(invalid.length ? `Not a 6-digit PIN code: ${invalid.join(", ")}` : null)
    setTyped(invalid.join(", "))
    if (found.length) onChange({ pincodes: [...new Set([...pincodes, ...found])] })
  }

  return (
    <div className="grid gap-8 md:grid-cols-[1.35fr_1fr]">
      <StoreMap
        lat={value.lat}
        lng={value.lng}
        radiusKm={value.pincodeOnly ? null : radius}
        onMove={(lat, lng) => onChange({ lat, lng })}
      />
      <div className="space-y-6">
        {!value.pincodeOnly && (
          <div className="space-y-2">
            <Label htmlFor={`${id}-km`}>Delivers within</Label>
            <div className="flex items-center gap-2.5">
              <Input
                id={`${id}-km`}
                inputMode="decimal"
                className="h-11 w-24"
                value={value.radius}
                aria-invalid={!!radiusError}
                onChange={(e) => { if (/^\d{0,4}(\.\d?)?$/.test(e.target.value)) onChange({ radius: e.target.value }) }}
              />
              <span className="text-sm font-bold">km</span>
            </div>
            <input
              type="range"
              aria-label="Distance in km"
              min={1}
              max={25}
              step={0.5}
              value={Math.min(Math.max(radius || 1, 1), 25)}
              onChange={(e) => onChange({ radius: e.target.value })}
              className="h-8 w-full accent-ink"
            />
            {radiusError && <ErrorText>{radiusError}</ErrorText>}
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor={`${id}-pin`}>{value.pincodeOnly ? "PIN codes" : "Extra PIN codes"}</Label>
          <div className="flex gap-2">
            <Input
              id={`${id}-pin`}
              inputMode="numeric"
              className="h-11"
              placeholder="700016"
              value={typed}
              onChange={(e) => { setTyped(e.target.value); setProblem(null) }}
              onBlur={() => { if (typed.trim()) add() }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }}
            />
            <button type="button" onClick={add} className="min-h-11 rounded-md border border-input px-4 text-sm font-bold hover:bg-accent">
              Add
            </button>
          </div>
          {problem && <ErrorText>{problem}</ErrorText>}
          <ul aria-label="PIN codes served" className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
            {pincodes.map((pin) => (
              <li key={pin} className="flex min-h-9 items-center gap-1 rounded-full border border-border pl-3.5 pr-1.5 text-sm font-semibold tabular-nums">
                {pin}
                {pin === ownPincode ? <span className="w-2" /> : (
                  <button
                    type="button"
                    aria-label={`Remove ${pin}`}
                    onClick={() => onChange({ pincodes: pincodes.filter((p) => p !== pin) })}
                    className="grid h-7 w-7 place-items-center rounded-full hover:bg-accent"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <label className="flex cursor-pointer items-start gap-3">
          <Switch
            className="mt-0.5"
            checked={value.pincodeOnly}
            onCheckedChange={(pincodeOnly) => onChange({ pincodeOnly })}
          />
          <span className="text-sm">
            <span className="block font-bold">Only deliver to these PIN codes</span>
            <span className="text-muted-foreground">Ignores the distance.</span>
          </span>
        </label>
      </div>
    </div>
  )
}
