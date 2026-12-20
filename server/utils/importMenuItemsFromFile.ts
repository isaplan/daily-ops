/**
 * @registry-id: importMenuItemsFromFile
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: Upsert menu_items from a parsed dump file (CSV/Excel/PDF rows)
 * @last-fix: [2026-09-22] Extracted from import.post.ts for reuse by from-file
 *
 * @exports-to:
 * ✓ server/api/menu/import.post.ts
 * ✓ server/api/menu/menus/from-file.post.ts
 */

import { ObjectId, type Collection } from 'mongodb'
import { parseMenuFileToRows } from './parseMenuFile'
import { extractDumpRows, productGroupFromFilename } from './parseMenuDump'
import type { MenuItem } from '../../types/menuItem'

export const MENU_IMPORT_MAX_FILE_SIZE = 10 * 1024 * 1024

export type MenuImportAcc = {
  imported: number
  updated: number
  errors: Array<{ row: number; error: string }>
  itemIds: string[]
}

export async function importMenuItemsFromParsedFile(
  file: { data: Buffer; filename: string },
  coll: Collection,
  now: Date,
  acc: MenuImportAcc
): Promise<void> {
  const parseResult = await parseMenuFileToRows(file.data, file.filename)
  if (!parseResult.success) {
    acc.errors.push({ row: 0, error: `${file.filename}: ${parseResult.error}` })
    return
  }

  const productGroup = productGroupFromFilename(file.filename)
  const dumpRows = extractDumpRows(parseResult.rows, file.filename, productGroup)

  for (const row of dumpRows) {
    try {
      const doc: Omit<MenuItem, '_id'> = {
        productGroup: row.productGroup,
        sourceFile: row.sourceFile,
        rowIndex: row.rowIndex,
        data: row.data,
        createdAt: now,
        updatedAt: now,
      }
      const key = {
        productGroup: row.productGroup,
        sourceFile: row.sourceFile,
        rowIndex: row.rowIndex,
      }
      const existing = await coll.findOne(key)
      if (existing) {
        await coll.updateOne(
          { _id: existing._id },
          { $set: { data: row.data, updatedAt: now } }
        )
        acc.updated++
        acc.itemIds.push(existing._id.toString())
      } else {
        const _id = new ObjectId()
        await coll.insertOne({ ...doc, _id })
        acc.imported++
        acc.itemIds.push(_id.toString())
      }
    } catch (e) {
      acc.errors.push({
        row: row.rowIndex,
        error: e instanceof Error ? e.message : 'Insert/update failed',
      })
    }
  }
}
