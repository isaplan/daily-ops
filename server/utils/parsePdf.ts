/**
 * @registry-id: parsePdf
 * @created: 2026-03-01T00:00:00.000Z
 * @last-modified: 2026-09-22T18:30:00.000Z
 * @description: Extract text rows from PDF buffers (unpdf — Nitro-safe)
 * @last-fix: [2026-09-22] Switch to unpdf; allow non-table printed menus; 2-col ok
 *
 * @exports-to:
 * ✓ server/utils/parseMenuFile.ts
 */

import { extractText } from 'unpdf'

export type ParsePdfResult =
  | { success: true; rows: string[][]; rowCount: number }
  | { success: false; error: string }

/**
 * Parse PDF buffer into one-cell rows (one text line per row) for printed-menu heuristics.
 */
export async function parsePdfToRows(buffer: Buffer): Promise<ParsePdfResult> {
  try {
    const data = new Uint8Array(buffer)
    const result = await extractText(data, { mergePages: true })
    const text = typeof result === 'string'
      ? result
      : (result as { text?: string | string[] }).text
    const joined = Array.isArray(text) ? text.join('\n') : String(text ?? '')
    const lines = joined
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    if (lines.length === 0) {
      return {
        success: false,
        error: 'No text found in PDF. Ensure the PDF contains readable text, not scanned images.',
      }
    }

    const rows = lines.map((line) => [line])
    return { success: true, rows, rowCount: rows.length }
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Failed to parse PDF',
    }
  }
}
