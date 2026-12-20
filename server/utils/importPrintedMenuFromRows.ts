/**
 * @registry-id: importPrintedMenuFromRows
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: Parse printed rows → upsert menu_items → MenuSectionV2[]
 * @last-fix: [2026-09-22] Section-from-headers import pipeline for Menu Builder
 *
 * @exports-to:
 * ✓ server/api/menu/menus/from-file.post.ts
 */

import { ObjectId, type Collection } from 'mongodb'
import type { MenuSectionV2 } from '../../types/menuItem'
import { parsePrintedMenuRows } from './parseMenuPrintedLines'
import {
  buildMenuSectionsV2FromPrinted,
  type SectionProductRef,
} from './buildMenuSectionsV2FromPrinted'

export type ImportPrintedMenuResult = {
  sectionsV2: MenuSectionV2[]
  imported: number
  updated: number
  errors: Array<{ row: number; error: string }>
  productCount: number
}

export async function importPrintedMenuFromRows(
  rows: string[][],
  opts: {
    coll: Collection
    sourceFile: string
    now: Date
  }
): Promise<ImportPrintedMenuResult> {
  const printed = parsePrintedMenuRows(rows)
  const errors: Array<{ row: number; error: string }> = []
  if (printed.length === 0) {
    return {
      sectionsV2: [],
      imported: 0,
      updated: 0,
      errors: [{ row: 0, error: 'No products detected. Need section headers and name + price lines.' }],
      productCount: 0,
    }
  }

  let imported = 0
  let updated = 0
  let rowIndex = 0
  const refs: SectionProductRef[] = []

  for (const section of printed) {
    for (const product of section.products) {
      rowIndex++
      const data: Record<string, unknown> = {
        Product: product.name,
        'Product Kinsbergen': product.name,
        Type: section.name,
      }
      if (product.priceIncVat != null) {
        data['Bruto Kaartprijs'] = product.priceIncVat
      }
      const key = {
        productGroup: 'printed',
        sourceFile: opts.sourceFile,
        rowIndex,
      }
      try {
        const existing = await opts.coll.findOne(key)
        let id: string
        if (existing) {
          await opts.coll.updateOne(
            { _id: existing._id },
            { $set: { data, name: product.name, priceIncVat: product.priceIncVat, updatedAt: opts.now } }
          )
          updated++
          id = existing._id.toString()
        } else {
          const _id = new ObjectId()
          await opts.coll.insertOne({
            _id,
            ...key,
            name: product.name,
            priceIncVat: product.priceIncVat,
            data,
            createdAt: opts.now,
            updatedAt: opts.now,
          })
          imported++
          id = _id.toString()
        }
        refs.push({
          sectionName: section.name,
          productId: id,
          priceIncVat: product.priceIncVat,
          displayName: product.name,
        })
      } catch (e) {
        errors.push({
          row: rowIndex,
          error: e instanceof Error ? e.message : 'Insert/update failed',
        })
      }
    }
  }

  return {
    sectionsV2: buildMenuSectionsV2FromPrinted(printed, refs),
    imported,
    updated,
    errors,
    productCount: refs.length,
  }
}
