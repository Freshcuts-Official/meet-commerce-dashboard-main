import { describe, expect, it } from "vitest"
import { SECTION_TYPES } from "../../services/sectionService"
import { sectionTypeMetaByType } from "../../components/builder/sectionTypesMeta"
import { previewRegistry } from "../../components/builder/previews"
import { PAGE_THEME_PRESETS, STARTER_TEMPLATES } from "../../components/builder/pagePresets"
import { runPublishChecklist } from "../../components/builder/publishChecklist"
import { DOODLE_CUT_DEFAULTS, mergeDoodleItems } from "../../components/builder/doodleDefaults"

const section = (section_type: string, extra: Record<string, unknown> = {}) =>
  ({ id: section_type, section_type, visible: true, config: {}, merch_binding: null, ...extra }) as never

describe("doodle sections", () => {
  it("gives every section type a library card and a phone preview", () => {
    for (const type of SECTION_TYPES) {
      expect(sectionTypeMetaByType[type], type).toBeTruthy()
      expect(previewRegistry[type], type).toBeTruthy()
    }
  })

  it("only uses known section types and presets in page layouts", () => {
    for (const preset of PAGE_THEME_PRESETS)
      for (const { section_type } of preset.recommendedSections)
        expect(SECTION_TYPES).toContain(section_type)
    for (const template of STARTER_TEMPLATES)
      expect(PAGE_THEME_PRESETS.some((preset) => preset.id === template.presetId)).toBe(true)
  })

  it("fills only the empty fields of an item, like the app does", () => {
    expect(mergeDoodleItems(undefined, DOODLE_CUT_DEFAULTS)).toHaveLength(4)
    const [first] = mergeDoodleItems([{ label: "Chops", image_url: null }], DOODLE_CUT_DEFAULTS)
    expect(first).toMatchObject({ label: "Chops", image_url: "/theme-doodles/breast.webp", color: "#FFD21F" })
  })

  it("warns before publishing a section the app would hide", () => {
    const codes = (sections: never[]) => runPublishChecklist(sections).issues.map((issue) => issue.code)
    expect(codes([section("coupon_ticket")])).toContain("section.missing_coupon_code")
    expect(codes([section("coupon_ticket", { config: { code: "FRESH20" } })])).not.toContain("section.missing_coupon_code")
    expect(codes([section("doodle_products")])).toContain("section.no_binding")
  })
})
