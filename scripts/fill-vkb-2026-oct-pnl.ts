/**
 * One-shot: fill VKB 2026 October accounting P&L from Analyse screenshots.
 * Preserves BEA/LAT from GET (empty if missing).
 *
 * Run: npx --yes tsx scripts/fill-vkb-2026-oct-pnl.ts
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

function buildVkbOctober (): AccountingPnlRow {
  return sealAccountingPnlRow({
    revenueFoodLines: {
      ...emptyRevenueFoodLines(),
      bier: 0,
      snacks: 10707,
      lunch: 10566,
      diner: 47331,
      menus: 0,
      keukenOverig: 0,
    },
    revenueBevLines: {
      ...emptyRevenueBevLines(),
      wijnen: 11415,
      gedestilleerd: 4427,
      cocktails: 4675,
      cider: 298,
      hoogOverig: 0,
      warmeDranken: 0,
      speciaalbierFles: 1143,
      speciaalbierTap: 16586,
      tapPilsner: 5130,
      koffieThee: 5995,
      frisdranken: 9086,
      alcoholVrij: 3475,
      laagOverig: 924,
      loterij: 0,
      /** Line sum 131.758 → Analyse netto-omzet 131.757 */
      overigeOpbrengsten: -1,
      nonFood: 0,
    },
    cogsFoodLines: {
      ...emptyCogsFoodLines(),
      keukenHoog: 681,
      keukenLaag: 25634,
      uitbesteed: 0,
    },
    cogsBevLines: {
      ...emptyCogsBevLines(),
      bierenFles: 71,
      bierenLaag: -531,
      wijnen: 3678,
      sterke: 1213,
      speciaalFles: 349,
      speciaalTap: 4858,
      pils: 3369,
      koffie: 694,
      fris: 1473,
      alcoholvrij: 521,
      barOverige: 1106,
      /** Line sum 43.116 → Analyse kostprijs 43.115 */
      inkoopkortingen: -1,
      statiegeld: 0,
    },
    laborLonenLines: {
      ...emptyLaborLonenLines(),
      salarisBediening: 14447,
      salarisKeuken: 11742,
      salarisOverhead: 0,
      inhuurFb: 12594,
      inhuurAfwas: 4433,
      inhuurKeuken: 5162,
      inhuurOverhead: 1883,
      /**
       * Residual: vakantietoeslag −1.156/−939 + vakantiedagen +1.704/+1.725
       * + ziekengeld +1.730 → Lonen = 47.196
       */
      overigLonen: -3065,
    },
    laborSocialeLasten: 5093,
    laborPensioen: 1331,
    laborOverig: 400,
    fixedOverige: 33537,
    fixedAfschrijving: 9662,
    fixedFinancieel: 0,
    fixedOpbrengstVorderingen: -600,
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
  const existing = await fetchMonth(10)
  const vkb = buildVkbOctober()
  console.log(
    'oct vkb',
    `rev=${vkb.revenue}`,
    `cogs=${vkb.cogs}`,
    `labor=${vkb.labor}`,
    `fixed=${vkb.fixed}`,
    `result=${vkb.result}`,
  )

  const put = await fetch(`${BASE}/api/daily-ops/finance/pnl`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      periods: [{
        year: 2026,
        month: 10,
        venues: {
          vkb,
          bea: existing?.bea ?? normalizeAccountingPnlRow({}),
          lat: existing?.lat ?? normalizeAccountingPnlRow({}),
        },
      }],
      refreshAssumptions: false,
    }),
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
