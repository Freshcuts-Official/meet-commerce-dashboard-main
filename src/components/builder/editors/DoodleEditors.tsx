import type { ReactNode } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ThemeColorPicker } from "@/components/themes/ThemeColorPicker"
import { ThemeImageUploader } from "@/components/themes/ThemeImageUploader"
import { LinkPicker } from "../LinkPicker"
import {
  DOODLE_CUT_DEFAULTS,
  DOODLE_DISH_DEFAULTS,
  SHOP_TO_DOOR_STEPS,
  readItems,
  readText,
  type DoodleItemConfig,
} from "../doodleDefaults"

type Config = Record<string, unknown>
interface EditorProps {
  config: Config
  onChange: (config: Config) => void
}

function TextField({
  id,
  label,
  value,
  placeholder,
  hint,
  onChange,
}: {
  id: string
  label: string
  value: unknown
  placeholder: string
  hint?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={typeof value === "string" ? value : ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
      {children}
    </p>
  )
}

/** Items list shared by the cuts and dishes sections. */
function ItemsEditor({
  items,
  defaults,
  max,
  noun,
  withWord = false,
  onChange,
}: {
  items: DoodleItemConfig[]
  defaults: DoodleItemConfig[]
  max: number
  noun: string
  withWord?: boolean
  onChange: (items: DoodleItemConfig[]) => void
}) {
  // Nothing saved yet: show the built-in items. The first edit saves the whole
  // list, so what is on screen is always what the app gets.
  const shown: DoodleItemConfig[] = items.length
    ? items
    : defaults.map(({ label, word, color }) => ({ label, ...(withWord ? { word } : {}), color }))
  const patch = (index: number, next: Partial<DoodleItemConfig>) =>
    onChange(shown.map((item, i) => (i === index ? { ...item, ...next } : item)))

  return (
    <div className="space-y-4">
      {shown.map((item, index) => {
        const base = defaults[index % defaults.length]
        const id = `${noun}-${index}`
        return (
          <div key={index} className="space-y-4 rounded-2xl border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold capitalize text-slate-900">
                {noun} {index + 1}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:bg-destructive/10"
                disabled={shown.length === 1}
                aria-label={`Remove ${noun} ${index + 1}`}
                onClick={() => onChange(shown.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <TextField
              id={`${id}-label`}
              label="Name"
              value={item.label}
              placeholder={base.label ?? ""}
              onChange={(label) => patch(index, { label })}
            />
            {withWord ? (
              <TextField
                id={`${id}-word`}
                label="Graffiti word"
                value={item.word}
                placeholder={base.word ?? ""}
                hint="One short word, painted behind the dish."
                onChange={(word) => patch(index, { word })}
              />
            ) : null}
            <ThemeImageUploader
              label="Photo (transparent background)"
              value={item.image_url || null}
              onChange={(image_url) => patch(index, { image_url })}
            />
            <ThemeColorPicker
              label={withWord ? "Wall color" : "Block color"}
              value={item.color || base.color || "#FFFFFF"}
              onChange={(color) => patch(index, { color })}
            />
            <div className="space-y-2">
              <Label>On tap</Label>
              <LinkPicker
                value={item.link_url ?? ""}
                onChange={(link_url) => patch(index, { link_url: link_url || null })}
              />
            </div>
          </div>
        )
      })}
      {shown.length < max ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() =>
            onChange([...shown, { label: "", color: defaults[shown.length % defaults.length].color }])
          }
        >
          <Plus className="mr-1 h-4 w-4" />
          Add {noun}
        </Button>
      ) : null}
    </div>
  )
}

export function DoodleCutsEditor({ config, onChange }: EditorProps) {
  const patch = (next: Config) => onChange({ ...config, ...next })
  return (
    <div className="space-y-6">
      <Note>
        Empty fields use the built-in chicken artwork. Products you pick under Data open from the
        blocks in the same order, unless a block has its own link.
      </Note>
      <TextField id="cuts-title" label="Title" value={config.title} placeholder="One chicken," onChange={(title) => patch({ title })} />
      <TextField id="cuts-accent" label="Graffiti line" value={config.title_accent} placeholder="every cut" onChange={(title_accent) => patch({ title_accent })} />
      <ThemeImageUploader
        label="Centre photo (transparent background)"
        value={readText(config.hub_image_url) || null}
        onChange={(hub_image_url) => patch({ hub_image_url })}
      />
      <ThemeColorPicker label="Background" value={readText(config.background_color, "#FFF4D8")} onChange={(background_color) => patch({ background_color })} />
      <ItemsEditor
        items={readItems(config.items)}
        defaults={DOODLE_CUT_DEFAULTS}
        max={4}
        noun="cut"
        onChange={(items) => patch({ items })}
      />
    </div>
  )
}

export function DoodleDishesEditor({ config, onChange }: EditorProps) {
  const patch = (next: Config) => onChange({ ...config, ...next })
  const tape = Array.isArray(config.tape_lines) ? config.tape_lines.map(String) : []
  return (
    <div className="space-y-6">
      <Note>
        Pick one product per dish under Data, in the same order, to show its live price and open it
        from the button.
      </Note>
      <TextField id="dishes-title" label="Title" value={config.title} placeholder="Cook this tonight" onChange={(title) => patch({ title })} />
      <TextField id="dishes-button" label="Button" value={config.button_text} placeholder="See the cut" onChange={(button_text) => patch({ button_text })} />
      {[0, 1].map((index) => (
        <TextField
          key={index}
          id={`dishes-tape-${index}`}
          label={`Running tape, line ${index + 1}`}
          value={tape[index]}
          placeholder={index === 0 ? "Hot from your kitchen" : "Cut fresh today"}
          onChange={(value) => {
            const next = [tape[0] ?? "", tape[1] ?? ""]
            next[index] = value
            patch({ tape_lines: next })
          }}
        />
      ))}
      <ItemsEditor
        items={readItems(config.items)}
        defaults={DOODLE_DISH_DEFAULTS}
        max={6}
        noun="dish"
        withWord
        onChange={(items) => patch({ items })}
      />
    </div>
  )
}

export function DoodleProductsEditor({ config, onChange }: EditorProps) {
  const patch = (next: Config) => onChange({ ...config, ...next })
  return (
    <div className="space-y-6">
      <Note>Choose the category or products under Data. Without products the app hides this section.</Note>
      <TextField id="doodle-products-title" label="Title" value={config.title} placeholder="Ready to cook" onChange={(title) => patch({ title })} />
      <TextField id="doodle-products-subtitle" label="Subtitle" value={config.subtitle} placeholder="Optional" onChange={(subtitle) => patch({ subtitle })} />
      <DoodleSetPicker value={config.doodles === "cook" ? "cook" : "trend"} onChange={(doodles) => patch({ doodles })} />
      <ThemeColorPicker label="Wall color" value={readText(config.background_color, config.doodles === "cook" ? "#FFF0E6" : "#FFF3F1")} onChange={(background_color) => patch({ background_color })} />
    </div>
  )
}

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-slate-900">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`min-h-[44px] rounded-2xl border px-3 text-sm font-medium transition-colors ${
              value === option.value
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function DoodleSetPicker({ value, onChange }: { value: "cook" | "trend"; onChange: (value: "cook" | "trend") => void }) {
  return (
    <Choice
      legend="Doodles"
      value={value}
      options={[
        { value: "cook", label: "Kitchen" },
        { value: "trend", label: "Trending" },
      ]}
      onChange={onChange}
    />
  )
}

/** Shown above the normal product settings of a Trending section. */
export function TrendingLookEditor({ config, onChange }: EditorProps) {
  return (
    <Choice
      legend="Look"
      value={config.look === "classic" ? "classic" : "doodle"}
      options={[
        { value: "doodle", label: "Doodle and glass" },
        { value: "classic", label: "Classic" },
      ]}
      onChange={(look) => onChange({ ...config, look })}
    />
  )
}

export function ShopToDoorEditor({ config, onChange }: EditorProps) {
  const patch = (next: Config) => onChange({ ...config, ...next })
  const steps = readItems(config.steps)
  return (
    <div className="space-y-6">
      <TextField id="door-title" label="Title" value={config.title} placeholder="From our shop to your door" onChange={(title) => patch({ title })} />
      <ThemeImageUploader
        label="Vehicle (side view facing right, transparent background)"
        value={readText(config.vehicle_image_url) || null}
        onChange={(vehicle_image_url) => patch({ vehicle_image_url })}
      />
      <ThemeColorPicker label="Sky color" value={readText(config.background_color, "#E6F3FA")} onChange={(background_color) => patch({ background_color })} />
      {SHOP_TO_DOOR_STEPS.map((fallback, index) => (
        <TextField
          key={fallback}
          id={`door-step-${index}`}
          label={`Stop ${index + 1}`}
          value={steps[index]?.label}
          placeholder={fallback}
          onChange={(label) =>
            patch({
              steps: SHOP_TO_DOOR_STEPS.map((_, i) => ({
                label: i === index ? label : (steps[i]?.label ?? ""),
              })),
            })
          }
        />
      ))}
    </div>
  )
}

export function CouponTicketEditor({ config, onChange }: EditorProps) {
  const patch = (next: Config) => onChange({ ...config, ...next })
  return (
    <div className="space-y-6">
      <Note>
        Use a code that already works in Coupons. The ticket only copies it; the cart checks and
        applies it. Without a code the app hides this section.
      </Note>
      <TextField id="ticket-code" label="Coupon code" value={config.code} placeholder="FRESH20" onChange={(code) => patch({ code: code.toUpperCase().trim() })} />
      <TextField id="ticket-title" label="Offer" value={config.title} placeholder="Flat 20% off" onChange={(title) => patch({ title })} />
      <TextField id="ticket-eyebrow" label="Small line" value={config.eyebrow} placeholder="First order" onChange={(eyebrow) => patch({ eyebrow })} />
      <TextField id="ticket-button" label="Button" value={config.button_text} placeholder="Tap to copy" onChange={(button_text) => patch({ button_text })} />
      <ThemeColorPicker label="Ticket color" value={readText(config.background_color, "#D02428")} onChange={(background_color) => patch({ background_color })} />
    </div>
  )
}

export function DoodleFooterEditor({ config, onChange }: EditorProps) {
  return (
    <TextField
      id="doodle-footer-title"
      label="Text"
      value={config.title}
      placeholder="That's everything fresh today."
      onChange={(title) => onChange({ ...config, title })}
    />
  )
}
