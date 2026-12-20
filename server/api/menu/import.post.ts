/**
 * @registry-id: menuImportPost
 * @created: 2026-03-01T00:00:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: POST /api/menu/import - multipart CSV/Excel/PDF → menu_items
 * @last-fix: [2026-09-22] Delegate upsert to importMenuItemsFromFile util
 *
 * @exports-to:
 * ✓ pages/daily-menu-products/product-uploader.vue
 */

import { getMenuItemsCollection, getDb } from '../../utils/db'
import {
  MENU_IMPORT_MAX_FILE_SIZE,
  importMenuItemsFromParsedFile,
  type MenuImportAcc,
} from '../../utils/importMenuItemsFromFile'
import { autoLinkUnmappedMenuItems } from '../../utils/menuCatalogLink'
import type { MenuImportResult } from '../../../types/menuItem'

export default defineEventHandler(async (event): Promise<MenuImportResult> => {
  const form = await readMultipartFormData(event)
  if (!form || form.length === 0) {
    return { success: false, imported: 0, updated: 0, failed: 0, errors: [{ row: 0, error: 'No file uploaded' }] }
  }

  const files = form.filter((f) => f.name === 'file' && f.data && f.filename) as Array<{
    name: string
    data: Buffer
    filename: string
  }>
  if (files.length === 0) {
    return { success: false, imported: 0, updated: 0, failed: 0, errors: [{ row: 0, error: 'Missing file or filename' }] }
  }

  for (const file of files) {
    if (file.data.length > MENU_IMPORT_MAX_FILE_SIZE) {
      return {
        success: false,
        imported: 0,
        updated: 0,
        failed: 0,
        errors: [{
          row: 0,
          error: `${file.filename} too large (max ${MENU_IMPORT_MAX_FILE_SIZE / 1024 / 1024} MB)`,
        }],
      }
    }
  }

  const now = new Date()
  const coll = await getMenuItemsCollection()
  const acc: MenuImportAcc = { imported: 0, updated: 0, errors: [], itemIds: [] }

  for (const file of files) {
    await importMenuItemsFromParsedFile(file, coll, now, acc)
  }

  let menuLinks = { linked: 0, planned_created: 0 }
  if (acc.imported > 0 || acc.updated > 0) {
    const db = await getDb()
    const r = await autoLinkUnmappedMenuItems(db, { limit: 500 })
    menuLinks = { linked: r.linked, planned_created: r.planned_created }
  }

  return {
    success: acc.errors.length === 0,
    imported: acc.imported,
    updated: acc.updated,
    failed: acc.errors.length,
    errors: acc.errors,
    menu_catalog_links: menuLinks,
  }
})
