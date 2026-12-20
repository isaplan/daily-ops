/**
 * One-shot: fill Bar Bea (BEA) 2026 October accounting P&L from Analyse screenshots.
 * Preserves VKB/LAT from GET (empty if missing).
 *
 * Run: npx --yes tsx scripts/fill-bea-2026-oct-pnl.ts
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

function buildBeaOctober (): AccountingPnlRow {
  return sealAccountingPnlRow({
    revenueFoodLines: {
      ...emptyRevenueFoodLines(),
      bier: 0,
      snacks: 7857,
      lunch: 45,
      diner: 12191,
      menus: 0,
      keukenOverig: 4122,
    },
    revenueBevLines: {
      ...emptyRevenueBevLines(),
      wijnen: 1331,
      gedestilleerd: 26802,
      cocktails: 10245,
      cider: 699,
      hoogOverig: 0,
      warmeDranken: 0,
      speciaalbierFles: 995,
      speciaalbierTap: 17520,
      tapPilsner: 12902,
      koffieThee: 1924,
      frisdranken: 6210,
      alcoholVrij: 2605,
      laagOverig: 1669,
      loterij: 0,
      overigeOpbrengsten: 0,
      verkoopkortingen: 0,
      nonFood: 0,
    },
    cogsFoodLines: {
      ...emptyCogsFoodLines(),
      keukenHoog: 273,
      keukenLaag: 10947,
      /** Analyse: Kosten uitbesteed werk / Inhuur overhead under COGS */
      uitbesteed: 1230,
    },
    cogsBevLines: {
      ...emptyCogsBevLines(),
      bierenFles: 709,
      bierenLaag: 193,
      wijnen: 3823,
      sterke: 5567,
      speciaalFles: 139,
      speciaalTap: 7953,
      pils: 4053,
      koffie: 267,
      fris: 2717,
      alcoholvrij: 1006,
      barOverigHoog: 0,
      barOverige: 585,
      inkoopkortingen: 0,
      statiegeld: 0,
    },
    laborLonenLines: {
      ...emptyLaborLonenLines(),
      salarisBediening: 6042,
      salarisKeuken: 3338,
      salarisOverhead: 0,
      inhuurFb: 13212,
      inhuurAfwas: 0,
      inhuurStewarding: 1699,
      inhuurKeuken: 7589,
      inhuurOverhead: 0,
      /**
       * Residual: vakantietoeslag −483/−267 + vakantiedagen +1.213/−1.357
       * + onkosten −200 + ziekengeld +58 → Lonen = 32.916
       */
      overigLonen: 1036,
    },
    laborSocialeLasten: 1832,
    laborPensioen: 489,
    laborOverig: 0,
    fixedOverige: 26578,
    fixedAfschrijving: 8916,
    fixedFinancieel: 6974,
    fixedOpbrengstVorderingen: 0,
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
  const bea = buildBeaOctober()
  console.log(
    'oct bea',
    `rev=${bea.revenue}`,
    `cogs=${bea.cogs}`,
    `labor=${bea.labor}`,
    `fixed=${bea.fixed}`,
    `result=${bea.result}`,
  )

  const put = await fetch(`${BASE}/api/daily-ops/finance/pnl`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      periods: [{
        year: 2026,
        month: 10,
        venues: {
          vkb: existing?.vkb ?? normalizeAccountingPnlRow({}),
          bea,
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
