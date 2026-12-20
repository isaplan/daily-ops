/**
 * One-shot: fill VKB 2026 Aug–Sep accounting P&L from Analyse screenshots.
 * Preserves BEA/LAT from GET (empty if missing).
 *
 * Run: npx --yes tsx scripts/fill-vkb-2026-aug-sep-pnl.ts
 */

import { sealAccountingPnlRow, normalizeAccountingPnlRow } from '../utils/accountingPnlRowMath'
import {
  emptyCogsBevLines,
  emptyCogsFoodLines,
  emptyLaborLonenLines,
  emptyRevenueBevLines,
  emptyRevenueFoodLines,
} from '../utils/accountingPnlGrandchildLines'
import type { AccountingPnlRow } from '../utils/accountingPnlData'

const BASE = process.env.PNL_API_BASE ?? 'http://localhost:8080'

/** Index 0 = Aug, 1 = Sep */
const revFood = {
  bier: [0, 0],
  snacks: [14563, 10641],
  lunch: [13110, 9784],
  diner: [50389, 41388],
  menus: [1, 647],
  keukenOverig: [0, 0],
}

const revBev = {
  wijnen: [11766, 9954],
  gedestilleerd: [7705, 6540],
  cocktails: [4271, 4059],
  cider: [362, 223],
  hoogOverig: [0, 0],
  warmeDranken: [0, 0],
  speciaalbierFles: [1452, 1034],
  speciaalbierTap: [18485, 16490],
  tapPilsner: [6761, 5290],
  koffieThee: [6153, 5402],
  frisdranken: [13234, 9629],
  alcoholVrij: [4503, 3406],
  laagOverig: [210, 4165],
  loterij: [0, 0],
  /** Aug residual so revenue = 152.966 */
  overigeOpbrengsten: [1, 0],
  nonFood: [0, 0],
}

const cogsFood = {
  keukenHoog: [698, 595],
  keukenLaag: [28038, 22784],
  uitbesteed: [0, 0],
}

/** Positive = cost; negative = credit. */
const cogsBev = {
  bierenFles: [85, 53],
  bierenLaag: [61, -118],
  wijnen: [4843, 2170],
  sterke: [2599, 1947],
  speciaalFles: [465, 122],
  speciaalTap: [6658, 5422],
  pils: [3760, 3687],
  koffie: [1162, 2193],
  fris: [2878, 2577],
  alcoholvrij: [1265, 1179],
  barOverige: [1220, 932],
  inkoopkortingen: [0, 0],
  statiegeld: [0, 0],
}

const laborLonen = {
  salarisBediening: [14720, 14720],
  salarisKeuken: [15348, 15218],
  salarisOverhead: [0, 0],
  inhuurFb: [12431, 9495],
  inhuurAfwas: [4556, 4320],
  inhuurKeuken: [10788, 8564],
  inhuurOverhead: [1327, 2265],
  /** Residual: doorberekening + vakantie mutaties + ziekengeld → Lonen totals */
  overigLonen: [1354, -11816],
}

const laborSociale = [5554, 5663]
const laborPensioen = [1559, 1622]
const laborOverig = [500, 500]

const fixedOverige = [30581, 31115]
const fixedAfschrijving = [9662, 9662]
const fixedFinancieel = [0, 0]
const fixedOpbrengstVorderingen = [-600, -600]

function pick<T extends Record<string, number[]>> (map: T, i: number): { [K in keyof T]: number } {
  const out = {} as { [K in keyof T]: number }
  for (const key of Object.keys(map) as (keyof T)[]) {
    out[key] = map[key][i] ?? 0
  }
  return out
}

function buildVkbMonth (i: number): AccountingPnlRow {
  return sealAccountingPnlRow({
    revenueFoodLines: { ...emptyRevenueFoodLines(), ...pick(revFood, i) },
    revenueBevLines: { ...emptyRevenueBevLines(), ...pick(revBev, i) },
    cogsFoodLines: { ...emptyCogsFoodLines(), ...pick(cogsFood, i) },
    cogsBevLines: { ...emptyCogsBevLines(), ...pick(cogsBev, i) },
    laborLonenLines: { ...emptyLaborLonenLines(), ...pick(laborLonen, i) },
    laborSocialeLasten: laborSociale[i],
    laborPensioen: laborPensioen[i],
    laborOverig: laborOverig[i],
    fixedOverige: fixedOverige[i],
    fixedAfschrijving: fixedAfschrijving[i],
    fixedFinancieel: fixedFinancieel[i],
    fixedOpbrengstVorderingen: fixedOpbrengstVorderingen[i],
  })
}

async function fetchMonth (month: number): Promise<Record<'vkb' | 'bea' | 'lat', AccountingPnlRow> | null> {
  const res = await fetch(`${BASE}/api/daily-ops/finance/pnl?year=2026&month=${month}`)
  if (!res.ok) return null
  const data = await res.json() as {
    lines?: Array<{ key: string; row: AccountingPnlRow }>
  }
  const byKey = Object.fromEntries((data.lines ?? []).map((l) => [l.key, normalizeAccountingPnlRow(l.row)]))
  if (!byKey.vkb && !byKey.bea && !byKey.lat) return null
  return {
    vkb: byKey.vkb ?? normalizeAccountingPnlRow({}),
    bea: byKey.bea ?? normalizeAccountingPnlRow({}),
    lat: byKey.lat ?? normalizeAccountingPnlRow({}),
  }
}

async function main () {
  const months = [8, 9] as const
  const periods: Array<{
    year: number
    month: number
    venues: Record<'vkb' | 'bea' | 'lat', AccountingPnlRow>
  }> = []

  for (let i = 0; i < months.length; i += 1) {
    const month = months[i]!
    const existing = await fetchMonth(month)
    const vkb = buildVkbMonth(i)
    periods.push({
      year: 2026,
      month,
      venues: {
        vkb,
        bea: existing?.bea ?? normalizeAccountingPnlRow({}),
        lat: existing?.lat ?? normalizeAccountingPnlRow({}),
      },
    })
    console.log(
      `m${month}`,
      `rev=${vkb.revenue}`,
      `cogs=${vkb.cogs}`,
      `labor=${vkb.labor}`,
      `fixed=${vkb.fixed}`,
      `result=${vkb.result}`,
    )
  }

  const put = await fetch(`${BASE}/api/daily-ops/finance/pnl`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ periods, refreshAssumptions: false }),
  })
  const body = await put.text()
  if (!put.ok) {
    console.error('PUT failed', put.status, body)
    process.exit(1)
  }
  console.log('PUT ok', body)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
