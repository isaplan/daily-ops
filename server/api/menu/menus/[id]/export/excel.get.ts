/**
 * @registry-id: menuExcelExport
 * @created: 2026-03-02T00:00:00.000Z
 * @last-modified: 2026-09-24T09:20:00.000Z
 * @description: GET /api/menu/menus/[id]/export/excel — V2-aware Excel export
 * @last-fix: [2026-09-24] Use buildPrintedMenuExport; honor printedOnly + menuSectionsV2
 *
 * @exports-to:
 * ✓ pages/daily-menu-products/menu-builder-v2/[id].vue
 * ✓ pages/daily-menu-products/menu-builder/[id].vue
 */

import { ObjectId } from 'mongodb'
import * as XLSX from 'xlsx'
import { getMenusCollection, getMenuItemsCollection } from '../../../../../utils/db'
import {
  buildPrintedMenuExport,
  collectProductIdsFromMenu,
  type MenuItemLookup,
} from '../../../../../utils/buildPrintedMenuExport'
import type { Menu } from '../../../../../../types/menuItem'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing menu id' })
  let oid: ObjectId
  try {
    oid = new ObjectId(id)
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Menu not found' })
  }

  const query = getQuery(event)
  const printedOnly = query.printedOnly === 'true' || query.printedOnly === '1'

  const menusColl = await getMenusCollection()
  const menu = (await menusColl.findOne({ _id: oid })) as Menu | null
  if (!menu) throw createError({ statusCode: 404, statusMessage: 'Menu not found' })

  const productIds = collectProductIdsFromMenu(menu)
  const itemsColl = await getMenuItemsCollection()
  const itemsList = productIds.length
    ? await itemsColl
        .find({ _id: { $in: productIds.map((pid) => new ObjectId(pid)) } })
        .toArray()
    : []
  const itemsById: Record<string, MenuItemLookup> = {}
  for (const doc of itemsList) {
    const sid = doc._id?.toString()
    if (sid) itemsById[sid] = doc
  }

  const payload = buildPrintedMenuExport(menu, itemsById, printedOnly)
  const rows: (string | number)[][] = [['Section', 'Subsection', 'Product', 'Price inc VAT']]
  for (const line of payload.lines) {
    rows.push([
      line.sectionName,
      line.subsectionName ?? '',
      line.displayName,
      line.priceIncVat ?? '',
    ])
  }

  const ws = XLSX.utils.aoa_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  const sheetName = String(menu.name || 'Menu').slice(0, 31)
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  const suffix = printedOnly ? '-printed' : ''
  setResponseHeader(event, 'Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setResponseHeader(
    event,
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(String(menu.name || 'menu'))}${suffix}.xlsx"`
  )
  return buf
})
