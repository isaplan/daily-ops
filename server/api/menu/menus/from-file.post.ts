/**
 * @registry-id: menuFromFilePost
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: POST /api/menu/menus/from-file — PDF/PNG/JPG → menu + sections + products
 * @last-fix: [2026-09-22] Initial Menu Builder import from printed PDF/image
 *
 * @exports-to:
 * ✓ pages/daily-menu-products/menu-builder-v2/index.vue
 */

import { ObjectId } from 'mongodb'
import { getDb, getMenuItemsCollection, getMenusCollection } from '../../../utils/db'
import { parseMenuFileToRows } from '../../../utils/parseMenuFile'
import { MENU_IMPORT_MAX_FILE_SIZE } from '../../../utils/importMenuItemsFromFile'
import { importPrintedMenuFromRows } from '../../../utils/importPrintedMenuFromRows'
import { autoLinkUnmappedMenuItems } from '../../../utils/menuCatalogLink'

const ALLOWED = /\.(pdf|png|jpe?g)$/i

export default defineEventHandler(async (event) => {
  const form = await readMultipartFormData(event)
  if (!form?.length) {
    throw createError({ statusCode: 400, statusMessage: 'No form data' })
  }

  const filePart = form.find((f) => f.name === 'file' && f.data && f.filename)
  if (!filePart?.filename || !filePart.data) {
    throw createError({ statusCode: 400, statusMessage: 'Missing file' })
  }
  if (!ALLOWED.test(filePart.filename)) {
    throw createError({ statusCode: 400, statusMessage: 'Only PDF, PNG, JPG allowed' })
  }
  if (filePart.data.length > MENU_IMPORT_MAX_FILE_SIZE) {
    throw createError({
      statusCode: 400,
      statusMessage: `File too large (max ${MENU_IMPORT_MAX_FILE_SIZE / 1024 / 1024} MB)`,
    })
  }

  const field = (name: string) => {
    const p = form.find((f) => f.name === name && f.data)
    return p ? Buffer.from(p.data).toString('utf8').trim() : ''
  }
  const name = field('name') || filePart.filename.replace(ALLOWED, '').trim() || 'Imported menu'
  const location = field('location') || undefined
  const startDate = field('startDate') || undefined

  const parseResult = await parseMenuFileToRows(filePart.data as Buffer, filePart.filename)
  if (!parseResult.success) {
    throw createError({ statusCode: 422, statusMessage: parseResult.error })
  }

  const now = new Date()
  const itemsColl = await getMenuItemsCollection()
  const printed = await importPrintedMenuFromRows(parseResult.rows, {
    coll: itemsColl,
    sourceFile: filePart.filename,
    now,
  })

  if (printed.productCount === 0) {
    throw createError({
      statusCode: 422,
      statusMessage: printed.errors[0]?.error ?? 'No products found in file',
    })
  }

  if (printed.imported > 0 || printed.updated > 0) {
    const db = await getDb()
    await autoLinkUnmappedMenuItems(db, { limit: 500 })
  }

  const menusColl = await getMenusCollection()
  const menuId = new ObjectId()
  await menusColl.insertOne({
    _id: menuId,
    name,
    startDate,
    location,
    menuSections: [],
    menuSectionsV2: printed.sectionsV2,
    createdAt: now,
    updatedAt: now,
  })

  return {
    success: printed.errors.length === 0,
    data: {
      _id: menuId.toString(),
      name,
      menuSectionsV2: printed.sectionsV2,
      imported: printed.imported,
      updated: printed.updated,
      productCount: printed.productCount,
      sectionCount: printed.sectionsV2.length,
      errors: printed.errors,
    },
  }
})
