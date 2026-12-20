/**
 * @registry-id: menuExportPreview
 * @created: 2026-09-24T09:20:00.000Z
 * @last-modified: 2026-09-24T09:20:00.000Z
 * @description: GET /api/menu/menus/[id]/export/preview — JSON printed/full menu preview
 * @last-fix: [2026-09-24] Initial preview endpoint sharing buildPrintedMenuExport
 *
 * @exports-to:
 * ✓ pages/daily-menu-products/menu-builder-v2/[id].vue
 */

import { ObjectId } from 'mongodb'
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
  const printedOnly = query.printedOnly !== 'false' && query.printedOnly !== '0'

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

  const data = buildPrintedMenuExport(menu, itemsById, printedOnly)
  return { success: true, data }
})
