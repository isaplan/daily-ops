/**
 * @registry-id: parseMenuPrintedLines
 * @created: 2026-09-22T18:15:00.000Z
 * @last-modified: 2026-09-22T18:15:00.000Z
 * @description: Split PDF/OCR rows into section headers + products (name + price)
 * @last-fix: [2026-09-22] Initial section-from-headers heuristics for Menu Builder import
 *
 * @exports-to:
 * ✓ server/utils/importPrintedMenuFromRows.ts
 */

export type PrintedMenuProduct = {
  name: string
  priceIncVat?: number
}

export type PrintedMenuSection = {
  name: string
  products: PrintedMenuProduct[]
}

const PRICE_AT_END =
  /(?:€\s*)?(\d{1,4}(?:[.,]\d{2})?)\s*(?:€)?\s*$/u

function lineFromRow(row: string[]): string {
  return row.map((c) => String(c ?? '').trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}

function parsePrice(raw: string): number | undefined {
  const n = parseFloat(raw.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : undefined
}

function isNoiseLine(line: string): boolean {
  const lower = line.toLowerCase()
  if (line.length < 2) return true
  if (/^page\s*\d+/i.test(line)) return true
  if (/^\d+\s*\/\s*\d+$/.test(line)) return true
  if (lower === 'menu' || lower === 'menukaart') return true
  return false
}

function isLikelySectionHeader(line: string, hasPrice: boolean): boolean {
  if (hasPrice) return false
  if (line.length > 48) return false
  if (/\d{2,}/.test(line) && !/^[A-Za-zÀ-ÿ\s&'/-]+$/.test(line)) return false
  // Short title-ish lines without trailing price → section
  return line.length >= 2 && line.length <= 48
}

/**
 * Walk PDF/OCR rows top-to-bottom. Lines without a trailing price start a section;
 * lines with name + price become products under the current section.
 */
export function parsePrintedMenuRows(rows: string[][]): PrintedMenuSection[] {
  const sections: PrintedMenuSection[] = []
  let current: PrintedMenuSection | null = null

  const ensureSection = (name: string) => {
    current = { name, products: [] }
    sections.push(current)
  }

  for (const row of rows) {
    const line = lineFromRow(row)
    if (!line || isNoiseLine(line)) continue

    const priceMatch = line.match(PRICE_AT_END)
    const priceIncVat = priceMatch ? parsePrice(priceMatch[1]!) : undefined
    const hasPrice = priceIncVat != null

    if (hasPrice) {
      const name = line.slice(0, priceMatch!.index).trim().replace(/[·•.\-–—]+$/, '').trim()
      if (!name) continue
      if (!current) ensureSection('Imported')
      current!.products.push({ name, priceIncVat })
      continue
    }

    if (isLikelySectionHeader(line, false)) {
      ensureSection(line)
    }
  }

  const withProducts = sections.filter((s) => s.products.length > 0)
  if (withProducts.length > 0) return withProducts

  // No headers detected but rows had products under Imported
  if (current && current.products.length > 0) return [current]
  return []
}
