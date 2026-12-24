import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Choice, ErrorText, Field } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { useShopScope } from "@/context/ShopScopeContext"
import { areaOf, commissionError, EMAIL_REGEX, friendlyError, phoneError, radiusError } from "@/lib/stores"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type Shop, type ShopUpdateInput } from "@/services/shopManagementService"
import { PINCODE_REGEX } from "@/utils/pincodes"
import { DeliveryArea } from "./DeliveryArea"
import { LocationSearch } from "./LocationSearch"
import { MyLocationButton } from "./MyLocationButton"

type Section = "details" | "area" | "hours" | "payout"

interface SettingsTabProps {
  shop: Shop
  onPause: () => void
  onOpen: () => void
  onDelete: () => void
}

export function SettingsTab({ shop, onPause, onOpen, onDelete }: SettingsTabProps) {
  const [section, setSection] = useState<Section>("details")
  const Body = { details: Details, area: Area, hours: Hours, payout: Payout }[section]
  return (
    <div className="space-y-8">
      <Choice
        label="Settings"
        value={section}
        options={[
          { value: "details", label: "Details" },
          { value: "area", label: "Delivery area" },
          { value: "hours", label: "Hours" },
          { value: "payout", label: "Payout details" },
        ]}
        onChange={setSection}
      />
      <Body key={shop.id} shop={shop} />
      <div className="divide-y divide-border border-y border-border">
        <Row title={shop.is_active ? "Pause store" : "Open store"} hint={shop.is_active ? "Stops new orders. Open it again any time." : "Customers nearby can order again."}>
          <Button variant="outline" className="h-11" onClick={shop.is_active ? onPause : onOpen}>{shop.is_active ? "Pause" : "Open"}</Button>
        </Row>
        <Row title="Delete store" hint="Removes it from the dashboard. Past orders and money records stay.">
          <Button variant="outline" className="h-11 text-status-danger" onClick={onDelete}>Delete</Button>
        </Row>
      </div>
    </div>
  )
}

const Row = ({ title, hint, children }: { title: string; hint: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-6 py-4">
    <div>
      <p className="font-bold">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
    {children}
  </div>
)

/** Form state seeded from the shop, re-seeded when a save lands. */
function useShopForm<T>(shop: Shop, seed: (shop: Shop) => T) {
  const queryClient = useQueryClient()
  const { refreshShops } = useShopScope()
  const [form, setForm] = useState<T>(() => seed(shop))
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({})
  useEffect(() => {
    setForm(seed(shop))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.id, shop.updated_at])

  const save = useMutation({
    mutationFn: (input: ShopUpdateInput) => shopManagementService.updateShop(shop.id, input),
    onSuccess: async () => {
      toast.success("Saved")
      await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.shops.all }), refreshShops()])
    },
  })
  const patch = (next: Partial<T>) => {
    setForm((prev) => ({ ...prev, ...next }))
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in (next as object)))) as typeof prev)
    if (save.error) save.reset()
  }
  const submit = (found: Partial<Record<keyof T, string | undefined>>, input: () => ShopUpdateInput) => (e: FormEvent) => {
    e.preventDefault()
    const real = Object.fromEntries(Object.entries(found).filter(([, v]) => v)) as typeof errors
    setErrors(real)
    if (Object.keys(real).length === 0 && !save.isPending) save.mutate(input())
  }
  const dirty = JSON.stringify(form) !== JSON.stringify(seed(shop))
  return { form, patch, errors, submit, save, dirty }
}

const SaveBar = ({ save, dirty }: { save: { isPending: boolean; error: unknown }; dirty: boolean }) => (
  <div className="space-y-3">
    {!!save.error && <ErrorText>{friendlyError(save.error, "This was not saved. Please try again.")}</ErrorText>}
    <Button type="submit" className="h-11 min-w-28" disabled={!dirty || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
  </div>
)

const GRID = "grid max-w-3xl gap-5 sm:grid-cols-2"

function Details({ shop }: { shop: Shop }) {
  const { form, patch, errors, submit, save, dirty } = useShopForm(shop, (s) => ({
    name: s.name, phone: s.phone ?? "", email: s.email ?? "", description: s.description ?? "",
    address_line1: s.address_line1, address_line2: s.address_line2 ?? "", city: s.city, state: s.state, pincode: s.pincode,
  }))
  const need = (value: string, message: string) => (value.trim() ? undefined : message)
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={submit({
        name: need(form.name, "Give the store a name"),
        phone: phoneError(form.phone),
        email: !form.email.trim() || EMAIL_REGEX.test(form.email.trim()) ? undefined : "Check this email",
        address_line1: need(form.address_line1, "Enter the street address"),
        city: need(form.city, "Enter the city"),
        state: need(form.state, "Enter the state"),
        pincode: PINCODE_REGEX.test(form.pincode) ? undefined : "Enter a 6-digit PIN code",
      }, () => ({
        ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])),
        // A store always serves its own PIN code, so a new one joins the list.
        ...(form.pincode !== shop.pincode && { serviceable_pincodes: [...new Set([form.pincode, ...(shop.serviceable_pincodes ?? [])])] }),
      }))}
    >
      <div className={GRID}>
        <Field label="Store name" value={form.name} error={errors.name} onChange={(name) => patch({ name })} />
        <Field label="Phone" value={form.phone} error={errors.phone} onChange={(phone) => patch({ phone: phone.slice(0, 15) })} />
        <Field label="Email" value={form.email} error={errors.email} onChange={(email) => patch({ email })} />
        <Field label="Description" value={form.description} onChange={(description) => patch({ description })} />
        <Field label="Street address" value={form.address_line1} error={errors.address_line1} onChange={(address_line1) => patch({ address_line1 })} />
        <Field label="Floor or landmark" value={form.address_line2} onChange={(address_line2) => patch({ address_line2 })} />
        <Field label="City" value={form.city} error={errors.city} onChange={(city) => patch({ city })} />
        <Field label="State" value={form.state} error={errors.state} onChange={(state) => patch({ state })} />
        <Field label="PIN code" kind="whole" value={form.pincode} error={errors.pincode} onChange={(pin) => patch({ pincode: pin.slice(0, 6) })} />
      </div>
      <SaveBar save={save} dirty={dirty} />
    </form>
  )
}

function Area({ shop }: { shop: Shop }) {
  const { form, patch, errors, submit, save, dirty } = useShopForm(shop, areaOf)
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={submit({ radius: radiusError(form) }, () => ({
        lat: form.lat as number,
        lng: form.lng as number,
        pincode_only: form.pincodeOnly,
        serviceable_pincodes: [...new Set([shop.pincode, ...form.pincodes])],
        ...(!form.pincodeOnly && { delivery_radius_km: Number(form.radius) }),
      }))}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="w-full max-w-md">
          <LocationSearch near={form.lat !== null && form.lng !== null ? { lat: form.lat, lng: form.lng } : null} onPick={(p) => patch({ lat: p.lat, lng: p.lng })} />
        </div>
        <MyLocationButton onFound={(lat, lng) => patch({ lat, lng })} />
      </div>
      <DeliveryArea value={form} ownPincode={shop.pincode} radiusError={errors.radius} onChange={patch} />
      <SaveBar save={save} dirty={dirty} />
    </form>
  )
}

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
type Hours = Record<string, { open: string; close: string; closed: boolean }>

function Hours({ shop }: { shop: Shop }) {
  const { form, patch, submit, save, dirty } = useShopForm<Hours>(shop, (s) =>
    Object.fromEntries(DAYS.map((d) => {
      const saved = s.operating_hours?.[d]
      return [d, { open: saved?.open ?? "09:00", close: saved?.close ?? "21:00", closed: !!saved?.closed }]
    })))
  const label = (d: string) => d.charAt(0).toUpperCase() + d.slice(1)
  const never = Object.keys(shop.operating_hours ?? {}).length === 0
  return (
    <form noValidate className="max-w-2xl space-y-6" onSubmit={submit({}, () => ({ operating_hours: form }))}>
      <p className="text-sm text-muted-foreground">For your records. These hours do not stop orders. To stop orders, pause the store.</p>
      <ul className="divide-y divide-border border-y border-border">
        {DAYS.map((d) => (
          <li key={d} className="flex min-h-16 flex-wrap items-center gap-x-5 gap-y-2 py-2.5">
            <label className="flex w-36 cursor-pointer items-center gap-3 text-sm font-bold">
              <Switch checked={!form[d].closed} onCheckedChange={(on) => patch({ [d]: { ...form[d], closed: !on } })} />
              {label(d)}
            </label>
            {form[d].closed ? <span className="text-sm text-muted-foreground">Closed</span> : (
              <span className="flex items-center gap-2 text-sm">
                <Input type="time" aria-label={`${label(d)} opens`} className="h-11 w-32" value={form[d].open} onChange={(e) => e.target.value && patch({ [d]: { ...form[d], open: e.target.value } })} />
                to
                <Input type="time" aria-label={`${label(d)} closes`} className="h-11 w-32" value={form[d].close} onChange={(e) => e.target.value && patch({ [d]: { ...form[d], close: e.target.value } })} />
              </span>
            )}
            {d === "monday" && (
              <button type="button" className="min-h-11 text-sm font-bold underline underline-offset-4" onClick={() => patch(Object.fromEntries(DAYS.map((x) => [x, { ...form.monday }])))}>
                Same every day
              </button>
            )}
          </li>
        ))}
      </ul>
      <SaveBar save={save} dirty={dirty || never} />
    </form>
  )
}

function Payout({ shop }: { shop: Shop }) {
  const { form, patch, errors, submit, save, dirty } = useShopForm(shop, (s) => ({
    commission: String(Number(s.commission_rate)),
    bank_holder_name: s.bank_holder_name ?? "", bank_name: s.bank_name ?? "",
    bank_account_number: s.bank_account_number ?? "", bank_ifsc: s.bank_ifsc ?? "",
    gst_number: s.gst_number ?? "", pan_number: s.pan_number ?? "",
  }))
  const shape = (value: string, pattern: RegExp, message: string) => (!value.trim() || pattern.test(value.trim()) ? undefined : message)
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={submit({
        commission: commissionError(form.commission),
        bank_account_number: shape(form.bank_account_number, /^\d{6,20}$/, "Use 6 to 20 digits"),
        bank_ifsc: shape(form.bank_ifsc, /^[A-Z]{4}0[A-Z0-9]{6}$/, "11 characters, like HDFC0001234"),
        gst_number: shape(form.gst_number, /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, "Check this GST number"),
        pan_number: shape(form.pan_number, /^[A-Z]{5}\d{4}[A-Z]$/, "10 characters, like ABCDE1234F"),
      }, () => {
        const { commission, ...rest } = form
        return { commission_rate: Number(commission), ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim()])) }
      })}
    >
      <div className={GRID}>
        <Field label="FreshCuts commission %" kind="money" value={form.commission} error={errors.commission} onChange={(commission) => patch({ commission })} />
        <Field label="Account holder" value={form.bank_holder_name} onChange={(v) => patch({ bank_holder_name: v.slice(0, 100) })} />
        <Field label="Bank" value={form.bank_name} onChange={(v) => patch({ bank_name: v.slice(0, 100) })} />
        <Field label="Account number" kind="whole" value={form.bank_account_number} error={errors.bank_account_number} onChange={(v) => patch({ bank_account_number: v.slice(0, 20) })} />
        <Field label="IFSC" value={form.bank_ifsc} error={errors.bank_ifsc} onChange={(v) => patch({ bank_ifsc: v.toUpperCase().slice(0, 11) })} />
        <Field label="GST number" value={form.gst_number} error={errors.gst_number} onChange={(v) => patch({ gst_number: v.toUpperCase().slice(0, 15) })} />
        <Field label="PAN" value={form.pan_number} error={errors.pan_number} onChange={(v) => patch({ pan_number: v.toUpperCase().slice(0, 10) })} />
      </div>
      <p className="text-sm text-muted-foreground">A new commission applies to days that are not settled yet.</p>
      <SaveBar save={save} dirty={dirty} />
    </form>
  )
}
