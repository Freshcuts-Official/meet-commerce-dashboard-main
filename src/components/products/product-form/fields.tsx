import { useId, type ReactNode } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  error?: string | null
  kind?: "text" | "money" | "whole"
  suggestions?: string[]
  className?: string
}

/** Digits, and one decimal point for money; anything else is not typed at all. */
const PATTERN = { money: /^\d*(\.\d{0,2})?$/, whole: /^\d*$/ }

export function Field({ label, value, onChange, placeholder, error, kind = "text", suggestions, className }: FieldProps) {
  const id = useId()
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        inputMode={kind === "money" ? "decimal" : kind === "whole" ? "numeric" : undefined}
        list={suggestions ? `${id}-list` : undefined}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn("h-11", error && "border-status-danger")}
        onChange={(e) => {
          if (kind === "text" || PATTERN[kind].test(e.target.value)) onChange(e.target.value)
        }}
      />
      {suggestions && (
        <datalist id={`${id}-list`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  )
}

export function ErrorText({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="text-sm font-medium text-status-danger">
      {children}
    </p>
  )
}

interface ChoiceProps<T extends string> {
  label: string
  value: T | null
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  error?: string | null
}

/** A few options as buttons: one tap, everything visible. */
export function Choice<T extends string>({ label, value, options, onChange, error }: ChoiceProps<T>) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label id={id}>{label}</Label>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-11 rounded-md border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              option.value === value
                ? "border-brand-raspberry text-brand-raspberry"
                : "border-input text-foreground hover:bg-accent"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}

export function StepHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}
