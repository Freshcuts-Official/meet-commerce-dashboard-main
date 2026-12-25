/**
 * Built-in content of the customer app's doodle sections. The app draws these
 * when a field is left empty, so the builder shows the same thing instead of
 * an empty box. Keep in step with `doodle_sections/` in the mobile app.
 */
export interface DoodleItemConfig {
  label?: string
  word?: string
  image_url?: string | null
  color?: string
  link_url?: string | null
}

export const DOODLE_CUT_DEFAULTS: Required<
  Pick<DoodleItemConfig, "label" | "image_url" | "color">
>[] = [
  { label: "Breast", image_url: "/theme-doodles/breast.webp", color: "#FFD21F" },
  { label: "Drumsticks", image_url: "/theme-doodles/drums.webp", color: "#FF9C8F" },
  { label: "Curry cut", image_url: "/theme-doodles/curry.webp", color: "#A9E2B8" },
  { label: "Boneless cubes", image_url: "/theme-doodles/cubes.webp", color: "#FFFFFF" },
]

export const DOODLE_DISH_DEFAULTS: Required<
  Pick<DoodleItemConfig, "label" | "word" | "image_url" | "color">
>[] = [
  { label: "Butter chicken", word: "butter", image_url: "/theme-doodles/butter_chicken.webp", color: "#FF9C8F" },
  { label: "Chicken biryani", word: "biryani", image_url: "/theme-doodles/biryani.webp", color: "#FFD21F" },
  { label: "Tandoori chicken", word: "tandoori", image_url: "/theme-doodles/tandoori_chicken.webp", color: "#A9E2B8" },
]

export const SHOP_TO_DOOR_STEPS = [
  "Cut after you order",
  "Cleaned and checked",
  "Packed on ice",
  "At your door",
]

export const readText = (value: unknown, fallback = "") =>
  typeof value === "string" && value.trim() ? value : fallback

export const readItems = (value: unknown): DoodleItemConfig[] =>
  Array.isArray(value)
    ? value.filter((item): item is DoodleItemConfig => !!item && typeof item === "object")
    : []

/** Configured items on top of the built-in ones, exactly as the app merges them. */
export function mergeDoodleItems(
  value: unknown,
  defaults: DoodleItemConfig[]
): DoodleItemConfig[] {
  const items = readItems(value)
  if (items.length === 0) return defaults
  return items.map((item, index) => {
    const base = defaults[index % defaults.length]
    return {
      label: readText(item.label, base.label),
      word: readText(item.word, base.word),
      image_url: readText(item.image_url, base.image_url ?? ""),
      color: readText(item.color, base.color),
      link_url: item.link_url ?? null,
    }
  })
}
