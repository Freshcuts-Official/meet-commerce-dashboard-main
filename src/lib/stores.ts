import { ApiError } from "@/services/apiClient"
import type { Shop, ShopStaff } from "@/services/shopManagementService"
import { PINCODE_REGEX } from "@/utils/pincodes"

// `+ 0` turns -0 into 0, which would otherwise print as "₹-0".
export const inr = (value: string | number | null | undefined) =>
  `₹${(Math.round(Number(value ?? 0)) + 0).toLocaleString("en-IN")}`

export const signedInr = (value: number) => (value < 0 ? `− ${inr(-value)}` : inr(value))

/** "3 open orders", "1 open order" */
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`

const OWN_WORDS = new Set([
  "EMAIL_TAKEN", "PHONE_TAKEN", "STAFF_ALREADY_ASSIGNED", "STAFF_LIMIT_REACHED", "STAFF_SHOP_LIMIT", "STAFF_ROLE_FORBIDDEN",
])

/** The server's message only where it was written for people; otherwise ours. */
export function friendlyError(error: unknown, fallback: string) {
  if (error instanceof ApiError && (error.isNetworkError || error.isAuthError || OWN_WORDS.has(error.code ?? ""))) {
    return error.message
  }
  return fallback
}

export const STAFF_ROLES: { value: ShopStaff["role"]; label: string; hint: string }[] = [
  { value: "SHOP_ADMIN", label: "Store owner", hint: "This store's orders, products, sales and riders" },
  { value: "SHOP_MANAGER", label: "Manager", hint: "This store's orders, products, sales and riders" },
  { value: "SHOP_STAFF", label: "Staff", hint: "Moves orders along, and updates prices and stock. No refunds or cancelling" },
  { value: "SHOP_VIEWER", label: "View only", hint: "Can look at orders and products, cannot change anything" },
]

export interface DeliveryAreaValue {
  lat: number | null
  lng: number | null
  /** As typed, so "2." and an empty box are possible while editing. */
  radius: string
  pincodes: string[]
  pincodeOnly: boolean
}

export interface StoreForm extends DeliveryAreaValue {
  name: string
  phone: string
  email: string
  commission: string
  street: string
  city: string
  state: string
  pincode: string
  openNow: boolean
}

export type StoreFormErrors = Partial<Record<keyof StoreForm, string>>

export const emptyStoreForm = (): StoreForm => ({
  name: "", phone: "", email: "", commission: "10",
  street: "", city: "", state: "", pincode: "",
  lat: null, lng: null, radius: "5", pincodes: [], pincodeOnly: false,
  openNow: false,
})

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Any Indian phone as typed: spaces, dashes and +91 are fine. */
export const phoneError = (value: string) => {
  const digits = value.replace(/\D/g, "")
  return !value.trim() || (digits.length >= 10 && digits.length <= 12) ? undefined : "Enter a 10-digit number"
}

export const commissionError = (value: string) => {
  const n = Number(value)
  return value.trim() && n >= 0 && n <= 100 ? undefined : "Enter a number from 0 to 100"
}

export const radiusError = (area: DeliveryAreaValue) => {
  if (area.pincodeOnly) return undefined
  const n = Number(area.radius)
  return n >= 0.5 && n <= 5000 ? undefined : "Enter a distance from 0.5 to 5000 km"
}

const drop = (errors: StoreFormErrors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as StoreFormErrors

/** Problems on each step of the Add store flow: Basics, Location, Delivery. */
export const storeStepErrors = (form: StoreForm): StoreFormErrors[] => [
  drop({
    name: form.name.trim() ? undefined : "Give the store a name",
    phone: phoneError(form.phone),
    email: !form.email.trim() || EMAIL_REGEX.test(form.email.trim()) ? undefined : "Check this email",
    commission: commissionError(form.commission),
  }),
  drop({
    lat: form.lat === null || form.lng === null ? "Set the location on the map" : undefined,
    street: form.street.trim() ? undefined : "Enter the street address",
    city: form.city.trim() ? undefined : "Enter the city",
    state: form.state.trim() ? undefined : "Enter the state",
    pincode: PINCODE_REGEX.test(form.pincode) ? undefined : "Enter a 6-digit PIN code",
  }),
  drop({ radius: radiusError(form) }),
]

export const toCreateInput = (form: StoreForm) => ({
  name: form.name.trim(),
  phone: form.phone.trim(),
  email: form.email.trim(),
  commission_rate: Number(form.commission),
  address_line1: form.street.trim(),
  city: form.city.trim(),
  state: form.state.trim(),
  pincode: form.pincode,
  lat: form.lat as number,
  lng: form.lng as number,
  serviceable_pincodes: [...new Set([form.pincode, ...form.pincodes])],
  pincode_only: form.pincodeOnly,
  ...(radiusError({ ...form, pincodeOnly: false }) ? {} : { delivery_radius_km: Number(form.radius) }),
  is_active: form.openNow,
})

export const areaOf = (shop: Shop): DeliveryAreaValue => ({
  lat: Number(shop.lat),
  lng: Number(shop.lng),
  radius: String(Number(shop.delivery_radius_km)),
  pincodes: shop.serviceable_pincodes ?? [],
  pincodeOnly: shop.pincode_only,
})

/**
 * The overview only returns days (or hours) that had a sale. Fill the gaps so
 * a quiet day shows as a quiet day. Buckets are IST wall-clock strings.
 */
export function fillSeries(
  series: { bucket: string; orders: number; net_revenue: number }[],
  range: { from: string; to: string; bucket: "hour" | "day" },
  now = new Date()
) {
  const byBucket = new Map(series.map((point) => [point.bucket, point]))
  const stepMs = range.bucket === "hour" ? 3_600_000 : 86_400_000
  const end = Math.min(new Date(range.to).getTime(), now.getTime())
  const out: { bucket: string; label: string; orders: number; sales: number }[] = []
  for (let t = new Date(range.from).getTime(); t < end; t += stepMs) {
    const ist = new Date(t + 330 * 60_000)
    const bucket = ist.toISOString().slice(0, 16)
    const point = byBucket.get(bucket)
    out.push({
      bucket,
      label: ist.toLocaleString("en-IN", range.bucket === "hour"
        ? { timeZone: "UTC", hour: "numeric", hour12: true }
        : { timeZone: "UTC", day: "numeric", month: "short" }),
      orders: point?.orders ?? 0,
      sales: Number(point?.net_revenue ?? 0),
    })
  }
  return out
}
