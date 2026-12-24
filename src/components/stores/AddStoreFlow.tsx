import { useEffect, useRef, useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Choice, ErrorText, Field, StepHeading } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useShopScope } from "@/context/ShopScopeContext"
import { emptyStoreForm, friendlyError, storeStepErrors, toCreateInput, type StoreForm, type StoreFormErrors } from "@/lib/stores"
import { cn } from "@/lib/utils"
import { olaPlacesService } from "@/services/olaPlacesService"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type Shop } from "@/services/shopManagementService"
import { DeliveryArea } from "./DeliveryArea"
import { LocationSearch } from "./LocationSearch"
import { MyLocationButton } from "./MyLocationButton"
import { StoreMap } from "./StoreMap"

const STEPS = ["Basics", "Location", "Delivery", "Review"]
const REVIEW = 3
const ADDRESS_FIELDS: (keyof StoreForm)[] = ["street", "city", "state", "pincode"]

interface AddStoreFlowProps {
  open: boolean
  onClose: () => void
  onCreated: (shop: Shop) => void
}

export function AddStoreFlow({ open, onClose, onCreated }: AddStoreFlowProps) {
  const queryClient = useQueryClient()
  const { refreshShops } = useShopScope()
  const [form, setForm] = useState(emptyStoreForm)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<StoreFormErrors>({})
  const [dirty, setDirty] = useState(false)
  /** Once an address is typed by hand, moving the pin no longer rewrites it. */
  const typedAddress = useRef(false)
  const pinMove = useRef(0)

  const create = useMutation({
    mutationFn: () => shopManagementService.createShop(toCreateInput(form)),
    onSuccess: async (shop) => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.shops.all }), refreshShops()])
      onCreated(shop)
    },
  })

  useEffect(() => {
    if (!open) return
    setForm(emptyStoreForm())
    setStep(0)
    setErrors({})
    setDirty(false)
    typedAddress.current = false
    create.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const patch = (next: Partial<StoreForm>) => {
    setForm((prev) => ({ ...prev, ...next }))
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !(key in next))))
    setDirty(true)
  }

  const typeAddress = (next: Partial<StoreForm>) => {
    typedAddress.current = true
    patch(next)
  }

  /** Puts the pin down, then fills the address from it. */
  const place = async (lat: number, lng: number, rewriteAddress = !typedAddress.current) => {
    patch({ lat, lng })
    if (!rewriteAddress) return
    const move = ++pinMove.current
    const address = await olaPlacesService.addressAt(lat, lng)
    // Only what was found: a missing PIN must not wipe one already there.
    if (address && move === pinMove.current) {
      patch(Object.fromEntries(Object.entries(address).filter(([, value]) => value)))
    }
  }

  const close = () => {
    if (create.isPending) return
    if (dirty && !window.confirm("Close without saving?")) return
    onClose()
  }

  /** Shows what is wrong up to `last` and opens that step; true when nothing is. */
  const check = (last: number) => {
    const found = storeStepErrors(form)
    const index = found.findIndex((e, i) => i <= last && Object.keys(e).length > 0)
    if (index === -1) return true
    setErrors(found[index])
    setStep(index)
    return false
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (create.isPending || !check(step)) return
    if (step < REVIEW) setStep(step + 1)
    else create.mutate()
  }

  const review: { label: string; value: string; step: number }[] = [
    { label: "Name", value: form.name.trim(), step: 0 },
    { label: "Phone", value: form.phone.trim() || "Not set", step: 0 },
    { label: "Email", value: form.email.trim() || "Not set", step: 0 },
    { label: "Commission", value: `${form.commission}%`, step: 0 },
    { label: "Address", value: [form.street, form.city, form.state, form.pincode].filter(Boolean).join(", "), step: 1 },
    {
      label: "Delivers",
      value: `${form.pincodeOnly ? "Only to" : `Within ${form.radius} km, and to`} ${[...new Set([form.pincode, ...form.pincodes])].filter(Boolean).join(", ")}`,
      step: 2,
    },
  ]

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        className="left-0 top-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 border-0 p-0 data-[state=closed]:animate-none data-[state=open]:animate-none sm:rounded-none"
      >
        <header className="flex flex-wrap items-center gap-x-10 gap-y-1 border-b border-border py-2 pl-5 pr-14 sm:pl-8">
          <DialogTitle className="text-lg font-extrabold">Add store</DialogTitle>
          <nav aria-label="Steps" className="flex gap-5">
            {STEPS.map((label, index) => (
              <button
                key={label}
                type="button"
                disabled={create.isPending}
                aria-current={index === step ? "step" : undefined}
                onClick={() => { if (index <= step || check(index - 1)) setStep(index) }}
                className={cn(
                  "min-h-11 border-b-2 text-sm font-bold",
                  index === step ? "border-brand-raspberry text-brand-raspberry" : "border-transparent text-muted-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div key={step} className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-8 sm:px-8">
              {step === 0 && (
                <div className="max-w-xl space-y-6">
                  <StepHeading title="What is the store called?" />
                  <Field label="Store name" value={form.name} error={errors.name} placeholder="FreshCuts Salt Lake" onChange={(name) => patch({ name })} />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Phone, optional" value={form.phone} error={errors.phone} onChange={(phone) => patch({ phone: phone.slice(0, 15) })} />
                    <Field label="Email, optional" value={form.email} error={errors.email} onChange={(email) => patch({ email })} />
                  </div>
                  <Field className="max-w-52" kind="money" label="FreshCuts commission %" value={form.commission} error={errors.commission} onChange={(commission) => patch({ commission })} />
                </div>
              )}

              {step === 1 && (
                <>
                  <StepHeading title="Where is it?" />
                  <div className="grid gap-8 md:grid-cols-[1.35fr_1fr]">
                    <div className="space-y-3">
                      <LocationSearch
                        near={form.lat !== null && form.lng !== null ? { lat: form.lat, lng: form.lng } : null}
                        onPick={(p) => {
                          typedAddress.current = false
                          void place(p.lat, p.lng, true)
                        }}
                      />
                      <StoreMap lat={form.lat} lng={form.lng} onMove={(lat, lng) => void place(lat, lng)} />
                      {errors.lat && <ErrorText>{errors.lat}</ErrorText>}
                      <div className="flex flex-wrap items-center justify-between gap-x-4">
                        <p className="text-sm text-muted-foreground">
                          {form.lat === null ? "Search, or tap the map to place the pin." : "Drag the pin to the front door."}
                        </p>
                        <MyLocationButton onFound={(lat, lng) => void place(lat, lng)} />
                      </div>
                      <Coordinates lat={form.lat} lng={form.lng} onSet={(lat, lng) => void place(lat, lng)} />
                    </div>
                    <div className="space-y-5">
                      <Field label="Street address" value={form.street} error={errors.street} onChange={(street) => typeAddress({ street })} />
                      <div className="grid grid-cols-2 gap-5">
                        <Field label="City" value={form.city} error={errors.city} onChange={(city) => typeAddress({ city })} />
                        <Field label="PIN code" kind="whole" value={form.pincode} error={errors.pincode} onChange={(pin) => typeAddress({ pincode: pin.slice(0, 6) })} />
                      </div>
                      <Field label="State" value={form.state} error={errors.state} onChange={(state) => typeAddress({ state })} />
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <StepHeading title="How far does it deliver?" />
                  <DeliveryArea
                    value={form}
                    ownPincode={form.pincode}
                    radiusError={errors.radius}
                    onChange={patch}
                  />
                </>
              )}

              {step === REVIEW && (
                <>
                  <StepHeading title="Check and create" />
                  <div className="grid gap-8 md:grid-cols-[1.35fr_1fr]">
                    <dl className="divide-y divide-border self-start border-y border-border">
                      {review.map((line) => (
                        <div key={line.label} className="flex items-center gap-4 py-2 text-sm">
                          <dt className="w-24 shrink-0 text-muted-foreground">{line.label}</dt>
                          <dd className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{line.value}</dd>
                          <button
                            type="button"
                            aria-label={`Edit ${line.label}`}
                            onClick={() => setStep(line.step)}
                            className="min-h-11 shrink-0 font-bold underline underline-offset-4"
                          >
                            Edit
                          </button>
                        </div>
                      ))}
                    </dl>
                    <StoreMap lat={form.lat} lng={form.lng} radiusKm={form.pincodeOnly ? null : Number(form.radius)} />
                  </div>
                  <div className="space-y-2">
                    <Choice
                      label="When should it open?"
                      value={form.openNow ? "now" : "later"}
                      options={[{ value: "later", label: "Later, I will add products first" }, { value: "now", label: "Now" }]}
                      onChange={(v) => patch({ openNow: v === "now" })}
                    />
                    {form.openNow && (
                      <p className="text-sm font-medium text-status-warning">
                        Nearby customers will see an empty store until you add products.
                      </p>
                    )}
                  </div>
                  {create.error && <ErrorText>{friendlyError(create.error, "The store was not created. Please try again.")}</ErrorText>}
                </>
              )}
            </div>
          </div>
          <footer className="flex justify-between gap-3 border-t border-border px-5 py-3 sm:px-8">
            <Button type="button" variant="outline" className={cn("h-11 px-5", step === 0 && "invisible")} disabled={create.isPending} onClick={() => setStep(step - 1)}>
              Back
            </Button>
            <Button type="submit" className="h-11 min-w-36" disabled={create.isPending}>
              {create.isPending && <Loader2 className="animate-spin" />}
              {step < REVIEW ? "Next" : "Create store"}
            </Button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** For when the map is down, or someone sends the exact point. */
function Coordinates({ lat, lng, onSet }: { lat: number | null; lng: number | null; onSet: (lat: number, lng: number) => void }) {
  const [text, setText] = useState("")
  const [bad, setBad] = useState(false)
  const use = () => {
    const [a, b] = text.split(/[\s,]+/).filter(Boolean).map(Number)
    const valid = Math.abs(a) <= 90 && Math.abs(b) <= 180
    setBad(!valid)
    if (valid) onSet(a, b)
  }
  return (
    <details className="text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center text-muted-foreground">Type the exact point instead</summary>
      <div className="flex items-end gap-2 pb-1">
        <Field
          className="flex-1"
          label="Latitude, longitude"
          placeholder={lat !== null && lng !== null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "22.55260, 88.35220"}
          value={text}
          onChange={(v) => { setText(v); setBad(false) }}
        />
        <Button type="button" variant="outline" className="h-11" onClick={use}>Set</Button>
      </div>
      {bad && <ErrorText>Enter two numbers with a comma between them</ErrorText>}
    </details>
  )
}
