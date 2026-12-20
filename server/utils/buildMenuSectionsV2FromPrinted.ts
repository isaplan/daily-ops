/**
 * @registry-id: buildMenuSectionsV2FromPrinted
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: Map printed sections + productIds into MenuSectionV2[]
 * @last-fix: [2026-09-22] Initial V2 section builder for PDF/PNG menu import
 *
 * @exports-to:
 * ✓ server/utils/importPrintedMenuFromRows.ts
 */

import type { MenuSectionV2, MenuProductOverrideV2 } from '../../types/menuItem'
import type { PrintedMenuSection } from './parseMenuPrintedLines'

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export type SectionProductRef = {
  sectionName: string
  productId: string
  priceIncVat?: number
  displayName: string
}

/**
 * Build menuSectionsV2: one section per printed header, one subsection "All" with products.
 */
export function buildMenuSectionsV2FromPrinted(
  sections: PrintedMenuSection[],
  refs: SectionProductRef[]
): MenuSectionV2[] {
  const bySection = new Map<string, SectionProductRef[]>()
  for (const ref of refs) {
    const list = bySection.get(ref.sectionName) ?? []
    list.push(ref)
    bySection.set(ref.sectionName, list)
  }

  const names = sections.map((s) => s.name)
  const orderedNames = names.length > 0 ? names : [...bySection.keys()]
  if (orderedNames.length === 0) {
    orderedNames.push('Imported')
  }

  return orderedNames.map((sectionName) => {
    const items = bySection.get(sectionName) ?? []
    const productIds = items.map((i) => i.productId)
    const productOverrides: Record<string, MenuProductOverrideV2> = {}
    for (const item of items) {
      const ov: MenuProductOverrideV2 = {
        displayName: item.displayName,
        showOnPrintedMenu: true,
      }
      if (item.priceIncVat != null) ov.menuPriceIncVat = item.priceIncVat
      productOverrides[item.productId] = ov
    }
    const sectionId = newId('sec')
    return {
      id: sectionId,
      name: sectionName,
      subsections: [
        {
          id: `${sectionId}-all`,
          name: 'All',
          productIds,
          productOverrides: Object.keys(productOverrides).length ? productOverrides : undefined,
        },
      ],
    }
  })
}
