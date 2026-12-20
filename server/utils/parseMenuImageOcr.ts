/**
 * @registry-id: parseMenuImageOcr
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: OCR PNG/JPG buffer to string[][] rows for menu import
 * @last-fix: [2026-09-22] Initial tesseract.js image OCR for Menu Builder import
 *
 * @exports-to:
 * ✓ server/utils/parseMenuFile.ts
 */

import Tesseract from 'tesseract.js'

export type ParseMenuImageResult =
  | { success: true; rows: string[][]; rowCount: number }
  | { success: false; error: string }

/**
 * Run OCR on an image buffer and split into one-cell rows (one line per row).
 */
export async function parseMenuImageToRows(buffer: Buffer): Promise<ParseMenuImageResult> {
  try {
    const result = await Tesseract.recognize(buffer, 'nld+eng', {
      logger: () => undefined,
    })
    const text = (result.data?.text ?? '').trim()
    if (!text) {
      return {
        success: false,
        error: 'No text found in image. Try a sharper PNG/JPG or a text-layer PDF.',
      }
    }
    const rows = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => [line])
    if (rows.length < 2) {
      return { success: false, error: 'OCR returned too little text to build a menu.' }
    }
    return { success: true, rows, rowCount: rows.length }
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Image OCR failed',
    }
  }
}
