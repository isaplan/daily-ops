/**
 * @registry-id: buildPrintedMenuExport
 * @created: 2026-09-24T09:20:00.000Z
 * @last-modified: 2026-09-24T09:20:00.000Z
 * @description: Build printable menu rows from V1/V2 menu + menu_items (showOnPrintedMenu filter)
 * @last-fix: [2026-09-24] Initial shared export/preview builder for Menu Builder V2
 *
 * @exports-to:
 * ✓ server/api/menu/menus/[id]/export/excel.get.ts
 * ✓ server/api/menu/menus/[id]/export/preview.get.ts
 */

import type { Menu, MenuItem, MenuSectionV2, MenuProductOverrideV2 } from '../../../types/menuItem'

export type MenuItemLookup = Pick<MenuItem, 'data' | 'name' | 'priceIncVat'>

export type PrintedMenuExportLine = {
  sectionName: string
  subsectionName?: string
  productId: string
  displayName: string
  priceIncVat: number | null
}

export type PrintedMenuExportSection = {
  name: string
  subsections: Array<{
    name: string
    lines: PrintedMenuExportLine[]
  }>
}

export type PrintedMenuExportPayload = {
  menuName: string
  location?: string
  startDate?: string
  printedOnly: boolean
  sections: PrintedMenuExportSection[]
  lines: PrintedMenuExportLine[]
}

export function menuItemDisplayName(item: MenuItemLookup | undefined): string {
  if (!item) return '–'
  const d = item.data
  if (d && typeof d === 'object') {
    for (const k of ['Product Kinsbergen', 'Product', 'Name', 'name']) {
      const v = d[k]
      if (v != null && String(v).trim()) return String(v).trim()
    }
    const first = Object.values(d).find((v) => v != null && String(v).trim())
    if (first != null) return String(first).trim().slice(0, 100)
  }
  return item.name?.trim() || '–'
}

function readPrice(
  ov: MenuProductOverrideV2 | undefined,
  item: MenuItemLookup | undefined
): number | null {
  if (ov?.menuPriceIncVat != null && Number.isFinite(ov.menuPriceIncVat)) return ov.menuPriceIncVat
  if (item?.priceIncVat != null && Number.isFinite(item.priceIncVat)) return item.priceIncVat
  const d = item?.data
  if (d && typeof d === 'object') {
    for (const k of ['Bruto Kaartprijs', 'Bruto Calculatie Prijs', 'Menu Price', 'Prijs']) {
      const raw = d[k]
      const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? '').replace(',', '.'))
      if (Number.isFinite(n) && n > 0) return n
    }
  }
  return null
}

function includeProduct(printedOnly: boolean, ov: MenuProductOverrideV2 | undefined): boolean {
  if (!printedOnly) return true
  return ov?.showOnPrintedMenu !== false
}

/**
 * Build printable sections/lines from a menu document + items map.
 */
export function buildPrintedMenuExport(
  menu: Menu,
  itemsById: Record<string, MenuItemLookup>,
  printedOnly: boolean
): PrintedMenuExportPayload {
  const sections: PrintedMenuExportSection[] = []
  const lines: PrintedMenuExportLine[] = []

  const v2 = menu.menuSectionsV2 as MenuSectionV2[] | undefined
  if (v2?.length) {
    for (const sec of v2) {
      const subsections: PrintedMenuExportSection['subsections'] = []
      for (const sub of sec.subsections ?? []) {
        const subLines: PrintedMenuExportLine[] = []
        for (const pid of sub.productIds ?? []) {
          const ov = sub.productOverrides?.[pid]
          if (!includeProduct(printedOnly, ov)) continue
          const item = itemsById[pid]
          const displayName = ov?.displayName?.trim() || menuItemDisplayName(item)
          const line: PrintedMenuExportLine = {
            sectionName: sec.name,
            subsectionName: sub.name,
            productId: pid,
            displayName,
            priceIncVat: readPrice(ov, item),
          }
          subLines.push(line)
          lines.push(line)
        }
        if (subLines.length) subsections.push({ name: sub.name, lines: subLines })
      }
      if (subsections.length) sections.push({ name: sec.name, subsections })
    }
  } else {
    // V1 fallback
    for (const sec of menu.menuSections ?? []) {
      const subLines: PrintedMenuExportLine[] = []
      for (const pid of sec.productIds ?? []) {
        const ov = sec.productOverrides?.[pid] as MenuProductOverrideV2 | undefined
        if (!includeProduct(printedOnly, ov)) continue
        const item = itemsById[pid]
        const displayName = ov?.displayName?.trim() || menuItemDisplayName(item)
        const line: PrintedMenuExportLine = {
          sectionName: sec.name,
          productId: pid,
          displayName,
          priceIncVat: readPrice(ov, item),
        }
        subLines.push(line)
        lines.push(line)
      }
      if (subLines.length) {
        sections.push({ name: sec.name, subsections: [{ name: 'All', lines: subLines }] })
      }
    }
  }

  return {
    menuName: menu.name,
    location: menu.location,
    startDate: menu.startDate,
    printedOnly,
    sections,
    lines,
  }
}

export function collectProductIdsFromMenu(menu: Menu): string[] {
  const ids = new Set<string>()
  for (const sec of menu.menuSectionsV2 ?? []) {
    for (const sub of sec.subsections ?? []) {
      for (const pid of sub.productIds ?? []) ids.add(pid)
    }
  }
  for (const sec of menu.menuSections ?? []) {
    for (const pid of sec.productIds ?? []) ids.add(pid)
  }
  return [...ids]
}
