import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Choice, ErrorText, Field } from "@/components/products/product-form/fields"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EMAIL_REGEX, friendlyError, phoneError, STAFF_ROLES } from "@/lib/stores"
import { queryKeys } from "@/services/queryKeys"
import { shopManagementService, type Shop, type ShopStaff } from "@/services/shopManagementService"
import { Loading, LoadProblem } from "./SalesFigures"
import { Confirm } from "./StoreDialogs"

type Role = ShopStaff["role"]
type Asking = { person: ShopStaff; what: "remove" | "off" | "password" } | null

const roleLabel = (role: Role) => STAFF_ROLES.find((r) => r.value === role)?.label ?? role

export function StaffTab({ shop }: { shop: Shop }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [asking, setAsking] = useState<Asking>(null)
  const [login, setLogin] = useState<{ name: string; email: string; password: string } | null>(null)

  const staff = useQuery({ queryKey: queryKeys.shops.staff(shop.id), queryFn: () => shopManagementService.getStaff(shop.id) })
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.shops.staff(shop.id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.shops.summary(shop.id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.shops.list() }),
  ])

  const act = useMutation({
    mutationFn: async (job: { run: () => Promise<unknown>; done?: string }) => { await job.run() },
    onSuccess: async (_r, { done }) => {
      setAsking(null)
      if (done) toast.success(done)
      await refresh()
    },
    onError: (error) => toast.error(friendlyError(error, "That did not work. Please try again.")),
  })

  const name = (p: ShopStaff) => p.user_name || p.user_email || "This person"

  const confirm = () => {
    if (!asking) return
    const { person, what } = asking
    if (what === "remove") act.mutate({ run: () => shopManagementService.deleteStaff(shop.id, person.id), done: `${name(person)} was removed` })
    else if (what === "off") act.mutate({ run: () => shopManagementService.updateStaff(shop.id, person.id, { is_active: false }), done: "Sign-in is off" })
    else act.mutate({
      run: async () => {
        const { temp_password } = await shopManagementService.resetStaffPassword(shop.id, person.id)
        setLogin({ name: name(person), email: person.user_email ?? "", password: temp_password })
      },
    })
  }

  if (staff.isError) return <LoadProblem onRetry={() => staff.refetch()} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Staff can only see and work on this store.</p>
        <Button className="h-11" onClick={() => setAdding(true)}>Add staff</Button>
      </div>

      {!staff.data ? <Loading /> : staff.data.length === 0 ? (
        <p className="border-y border-border py-6 text-sm text-muted-foreground">Nobody yet. Add the person who will run this store.</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {staff.data.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-3 py-4 sm:grid-cols-[1.6fr_1fr_auto]">
              <div className="min-w-0">
                <p className="font-bold [overflow-wrap:anywhere]">
                  {name(p)}
                  {!p.is_active && <span className="ml-2 text-sm font-medium text-muted-foreground">Sign-in off</span>}
                </p>
                <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {[p.user_email, p.user_phone?.startsWith("s:") ? null : p.user_phone].filter(Boolean).join(", ")}
                </p>
              </div>
              <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                <Select
                  value={p.role}
                  disabled={act.isPending}
                  onValueChange={(role) => act.mutate({
                    run: () => shopManagementService.updateStaff(shop.id, p.id, { role: role as Role }),
                    done: `${name(p)} is now ${roleLabel(role as Role)}. They need to sign in again.`,
                  })}
                >
                  <SelectTrigger aria-label={`Role of ${name(p)}`} className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAFF_ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline" className="h-11" disabled={act.isPending}>Manage</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem className="min-h-11" onSelect={() => setAsking({ person: p, what: "password" })}>New password</DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-11"
                    onSelect={() => p.is_active
                      ? setAsking({ person: p, what: "off" })
                      : act.mutate({ run: () => shopManagementService.updateStaff(shop.id, p.id, { is_active: true }), done: "Sign-in is on" })}
                  >
                    {p.is_active ? "Turn off sign-in" : "Turn on sign-in"}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="min-h-11 text-status-danger focus:text-status-danger" onSelect={() => setAsking({ person: p, what: "remove" })}>Remove from store</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <AddStaffDialog
          shop={shop}
          onClose={() => setAdding(false)}
          onAdded={(created) => {
            setAdding(false)
            if (created.password) setLogin({ ...created, password: created.password })
            else toast.success(`${created.name} was added. They sign in with the password they already have.`)
            void refresh()
          }}
        />
      )}

      {asking && (
        <Confirm
          title={{ remove: `Remove ${name(asking.person)}?`, off: `Turn off sign-in for ${name(asking.person)}?`, password: `New password for ${name(asking.person)}?` }[asking.what]}
          action={{ remove: "Remove", off: "Turn off", password: "Create password" }[asking.what]}
          danger={asking.what === "remove"}
          busy={act.isPending}
          onClose={() => setAsking(null)}
          onConfirm={confirm}
        >
          <p className="text-sm">
            {{
              remove: "They lose access to this store at once. You can add them again later.",
              off: "They are signed out at once. You can turn it back on any time.",
              password: "Their old password stops working and they are signed out.",
            }[asking.what]}
          </p>
        </Confirm>
      )}

      {login && <LoginDetails {...login} onClose={() => setLogin(null)} />}
    </div>
  )
}

function AddStaffDialog({ shop, onClose, onAdded }: {
  shop: Shop
  onClose: () => void
  onAdded: (created: { name: string; email: string; password?: string }) => void
}) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "SHOP_MANAGER" as Role })
  const [tried, setTried] = useState(false)
  const email = form.email.trim()
  const errors = {
    name: form.name.trim() ? undefined : "Enter their name",
    email: EMAIL_REGEX.test(email) ? undefined : "Enter their email",
    phone: phoneError(form.phone),
  }
  const add = useMutation({
    mutationFn: () => shopManagementService.createStaff(shop.id, {
      name: form.name.trim(),
      email,
      phone: form.phone.trim() || undefined,
      role: form.role,
      generate_temp_password: true,
    }),
    onSuccess: (created) => onAdded({ name: form.name.trim(), email, password: created.temp_password }),
  })
  const patch = (next: Partial<typeof form>) => { setForm({ ...form, ...next }); add.reset() }

  return (
    <Dialog open onOpenChange={(v) => !v && !add.isPending && onClose()}>
      <DialogContent aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl">
        <DialogTitle className="text-xl font-extrabold">Add staff</DialogTitle>
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            setTried(true)
            if (!Object.values(errors).some(Boolean) && !add.isPending) add.mutate()
          }}
        >
          <Field label="Name" value={form.name} error={tried ? errors.name : null} onChange={(name) => patch({ name })} />
          <Field label="Email, used to sign in" value={form.email} error={tried ? errors.email : null} onChange={(v) => patch({ email: v })} />
          <Field label="Phone, optional" value={form.phone} error={tried ? errors.phone : null} onChange={(phone) => patch({ phone: phone.slice(0, 20) })} />
          <div className="space-y-2">
            <Choice label="Role" value={form.role} options={STAFF_ROLES} onChange={(role) => patch({ role })} />
            <p className="text-sm text-muted-foreground">{STAFF_ROLES.find((r) => r.value === form.role)?.hint}</p>
          </div>
          {add.error && <ErrorText>{friendlyError(add.error, "They were not added. Please try again.")}</ErrorText>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" className="h-11" disabled={add.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-11 min-w-24" disabled={add.isPending}>{add.isPending ? "Adding…" : "Add"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function LoginDetails({ name, email, password, onClose }: { name: string; email: string; password: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`FreshCuts sign-in\n${window.location.origin}/login\nEmail: ${email}\nPassword: ${password}`)
      setCopied(true)
    } catch {
      toast.error("Could not copy. Select the password and copy it yourself.")
    }
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      {/* The password is never shown again: a stray click must not lose it. */}
      <DialogContent aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="w-[calc(100%-2rem)] max-w-md gap-5 rounded-xl">
        <DialogTitle className="pr-6 text-xl font-extrabold [overflow-wrap:anywhere]">Sign-in for {name}</DialogTitle>
        <p className="text-sm text-muted-foreground">Send this to them now. The password is shown only once, and they choose their own when they first sign in.</p>
        <dl className="divide-y divide-border border-y border-border text-sm">
          <div className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">Email</dt><dd className="select-all font-bold [overflow-wrap:anywhere]">{email}</dd></div>
          <div className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">Password</dt><dd className="select-all font-mono text-base font-medium">{password}</dd></div>
        </dl>
        <div className="flex justify-end gap-3">
          <Button variant="outline" className="h-11" onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
          <Button className="h-11" onClick={onClose}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
