/* eslint-disable @next/next/no-img-element */
import { memo, type CSSProperties, type ReactNode } from "react"
import { cn } from "../../../lib/utils"
import {
  DOODLE_CUT_DEFAULTS,
  DOODLE_DISH_DEFAULTS,
  SHOP_TO_DOOR_STEPS,
  mergeDoodleItems,
  readItems,
  readText,
} from "../doodleDefaults"
import type { PreviewProps } from "./index"
import frame from "../MobilePreviewFrame.module.css"

const INK = "#191717"
const RED = "#D02428"
const YELLOW = "#FFD21F"
const card: CSSProperties = {
  margin: "16px 16px 10px 10px",
  border: `3px solid ${INK}`,
  borderRadius: 18,
  boxShadow: `5px 5px 0 ${INK}`,
  overflow: "hidden",
  color: INK,
  textAlign: "left",
}
const heading: CSSProperties = { fontSize: 18, fontWeight: 800, lineHeight: 1.2, color: INK }
const sticker: CSSProperties = {
  objectFit: "contain",
  filter: `drop-shadow(3px 3px 0 ${INK})`,
}
const graffiti = (size: number, color: string): CSSProperties => ({
  fontSize: size,
  fontWeight: 900,
  lineHeight: 1.1,
  color,
  WebkitTextStroke: `${size * 0.18}px ${INK}`,
  paintOrder: "stroke fill",
  letterSpacing: 1,
})

function Cuts({ config }: { config: Record<string, unknown> }) {
  const items = mergeDoodleItems(config.items, DOODLE_CUT_DEFAULTS).slice(0, 4)
  return (
    <div style={{ ...card, background: readText(config.background_color, "#FFF4D8"), padding: 12 }}>
      <div style={heading}>{readText(config.title, "One chicken,")}</div>
      <div style={{ ...graffiti(24, "#FF5A4E"), transform: "rotate(-3deg)", width: "fit-content", margin: "4px 0 12px 3px" }}>
        {readText(config.title_accent, "every cut")}
      </div>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {items.map((item, index) => (
          <div key={index} style={{ background: item.color, border: `3px solid ${INK}`, borderRadius: 12, height: 128, position: "relative", overflow: "hidden" }}>
            <img
              src={item.image_url ?? ""}
              alt=""
              style={{ ...sticker, position: "absolute", width: 88, height: 66, [index % 2 ? "right" : "left"]: 6, [index < 2 ? "top" : "bottom"]: 28 }}
            />
            <span style={{ position: "absolute", [index % 2 ? "right" : "left"]: 0, [index < 2 ? "top" : "bottom"]: 0, background: INK, color: "#fff", fontSize: 11, fontWeight: 700, padding: "5px 8px" }}>
              {item.label}
            </span>
          </div>
        ))}
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 84, height: 84, margin: -42, borderRadius: "50%", background: RED, border: `3px solid ${INK}`, display: "grid", placeItems: "center" }}>
          <img src={readText(config.hub_image_url, "/theme-doodles/whole.webp")} alt="" style={{ ...sticker, width: 66, height: 54 }} />
        </div>
      </div>
    </div>
  )
}

function Dishes({ config }: { config: Record<string, unknown> }) {
  const dish = mergeDoodleItems(config.items, DOODLE_DISH_DEFAULTS)[0]
  return (
    <div style={{ ...card, background: dish.color }}>
      <div style={{ padding: "14px 12px 0" }}>
        <span style={{ ...heading, fontSize: 15, display: "inline-block", background: "#fff", border: `3px solid ${INK}`, padding: "4px 9px", transform: "rotate(-2deg)" }}>
          {readText(config.title, "Cook this tonight")}
        </span>
        <div style={{ ...graffiti(46, "#fff"), textAlign: "center", marginTop: 10, whiteSpace: "nowrap", overflow: "hidden" }}>{dish.word}</div>
        <img src={dish.image_url ?? ""} alt="" style={{ ...sticker, width: 168, height: 160, display: "block", margin: "-6px auto 12px" }} />
      </div>
      <div style={{ background: "#fff", borderTop: `3px solid ${INK}`, padding: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <b style={{ fontSize: 13 }}>{dish.label}</b>
        <span style={{ background: RED, color: "#fff", border: `3px solid ${INK}`, borderRadius: 9, fontSize: 12, fontWeight: 800, padding: "6px 9px" }}>
          {readText(config.button_text, "See the cut")}
        </span>
      </div>
    </div>
  )
}

/** Doodle wall with a frosted product rail; also used by Trending. */
export function DoodleRailPreview({
  config,
  products,
  fallbackTitle,
}: {
  config: Record<string, unknown>
  products?: PreviewProps["products"]
  fallbackTitle: string
}) {
  const cook = config.doodles === "cook"
  const words = readText(config.title, fallbackTitle).trim().split(" ")
  const last = words.pop()
  const items = (products ?? []).slice(0, 6)
  return (
    <div
      style={{
        marginTop: 14,
        padding: "16px 0 18px",
        textAlign: "left",
        background: `radial-gradient(circle at 4% 60%, ${cook ? "#FFC27A" : "#FFB3A8"} 0 58px, transparent 59px), radial-gradient(circle at 60% 104%, ${cook ? "#FF9E80" : "#FFDF6B"} 0 74px, transparent 75px), radial-gradient(circle at 100% 46%, ${cook ? "#FFD84D" : "#FF8A7D"} 0 62px, transparent 63px), ${readText(config.background_color, cook ? "#FFF0E6" : "#FFF3F1")}`,
      }}
    >
      <div style={{ ...heading, padding: "0 16px" }}>
        {words.join(" ")}{" "}
        <span style={{ background: `linear-gradient(transparent 55%, ${YELLOW} 55%)` }}>{last}</span>
      </div>
      {readText(config.subtitle) ? (
        <div style={{ padding: "2px 16px 0", fontSize: 12, color: "#5B4A46" }}>{readText(config.subtitle)}</div>
      ) : null}
      <div style={{ margin: "12px 9px 0", padding: 10, borderRadius: 22, background: "rgba(255,255,255,.55)", border: "1.5px solid #fff", backdropFilter: "blur(10px)", display: "flex", gap: 8, overflow: "hidden" }}>
        {(items.length ? items : Array.from({ length: 3 }, () => null)).map((product, index) => (
          <div key={product?.id ?? index} style={{ width: 108, flexShrink: 0, background: "#fff", borderRadius: 14, padding: 7 }}>
            {product?.thumbnail_url ? (
              <img src={product.thumbnail_url} alt="" style={{ width: "100%", height: 74, objectFit: "contain" }} />
            ) : (
              <div style={{ height: 74, borderRadius: 10, background: "#F4ECE9" }} />
            )}
            <div style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.2, height: 27, overflow: "hidden", marginTop: 5 }}>
              {product?.name ?? "Your product"}
            </div>
            <div style={{ fontSize: 12, fontWeight: 800 }}>{product ? `₹${product.sale_price ?? product.price}` : ""}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Door({ config }: { config: Record<string, unknown> }) {
  const steps = readItems(config.steps)
  return (
    <div style={{ marginTop: 14, background: readText(config.background_color, "#E6F3FA"), textAlign: "left", overflow: "hidden" }}>
      <div style={{ ...heading, padding: "16px 16px 8px" }}>{readText(config.title, "From our shop to your door")}</div>
      <div style={{ position: "relative", height: 92, background: "linear-gradient(transparent 40%, #BFE3B4 40%)" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 16, height: 22, background: "#5A6067", border: `solid ${INK}`, borderWidth: "3px 0" }} />
        <img src={readText(config.vehicle_image_url, "/theme-doodles/delivery_scooter.webp")} alt="" style={{ position: "absolute", left: 90, bottom: 24, width: 74, height: 62, objectFit: "contain" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 5, padding: "8px 8px 12px", background: "#BFE3B4" }}>
        {SHOP_TO_DOOR_STEPS.map((step, index) => (
          <span key={step} style={{ background: "rgba(255,255,255,.8)", borderRadius: 11, padding: "7px 4px", fontSize: 10.5, fontWeight: 700, textAlign: "center", lineHeight: 1.2 }}>
            {readText(steps[index]?.label, step)}
          </span>
        ))}
      </div>
    </div>
  )
}

function Ticket({ config }: { config: Record<string, unknown> }) {
  const code = readText(config.code)
  return (
    <div style={{ margin: "14px 10px 4px", borderRadius: 18, background: readText(config.background_color, RED), color: "#fff", padding: 16, textAlign: "left", opacity: code ? 1 : 0.55 }}>
      <div style={{ fontSize: 12 }}>{readText(config.eyebrow, "For you")}</div>
      <div style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.2 }}>{readText(config.title, "Special offer")}</div>
      <div style={{ fontSize: 12.5, marginTop: 2 }}>{code ? `Use code ${code}` : "Add a coupon code to show this"}</div>
    </div>
  )
}

function Footer({ config }: { config: Record<string, unknown> }) {
  return (
    <div style={{ padding: "18px 0 12px", textAlign: "center" }}>
      <svg viewBox="0 0 110 104" width="78" style={{ margin: "auto" }} fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 30C6 60 22 80 46 80 72 80 84 62 84 42V26c0-14-20-14-20 0 0 16-14 22-28 18C24 41 15 38 8 30Z" fill="#fff" />
        <path d="M40 78v18l7 2M56 78v18l7 2M26 52c6 16 24 16 32 0" />
        <path stroke={RED} d="m84 25 11 4-11 5M66 15c-2-8 5-9 6-3 1-8 8-6 7 0 4-5 8 0 4 5" />
      </svg>
      <div style={{ fontSize: 12.5, color: "#666", marginTop: 6 }}>{readText(config.title, "That's everything fresh today.")}</div>
    </div>
  )
}

function DoodlePreview({ section, isSelected, onClick, products }: PreviewProps) {
  const config = (section.config ?? {}) as Record<string, unknown>
  let body: ReactNode = null
  switch (section.section_type) {
    case "doodle_cuts":
      body = <Cuts config={config} />
      break
    case "doodle_dishes":
      body = <Dishes config={config} />
      break
    case "doodle_products":
      body = <DoodleRailPreview config={config} products={products} fallbackTitle="Ready to cook" />
      break
    case "shop_to_door":
      body = <Door config={config} />
      break
    case "coupon_ticket":
      body = <Ticket config={config} />
      break
    case "doodle_footer":
      body = <Footer config={config} />
      break
  }
  return (
    <button
      type="button"
      className={cn(frame.sectionSlot, frame.sectionSlotHover, isSelected && frame.sectionSlotSelected)}
      onClick={onClick}
      aria-pressed={isSelected}
    >
      {body}
    </button>
  )
}

export default memo(DoodlePreview)
