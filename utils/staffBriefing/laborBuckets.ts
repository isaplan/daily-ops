/**
 * @registry-id: staffBriefingLaborBuckets
 * @created: 2026-11-07T16:00:00.000Z
 * @last-modified: 2026-11-07T16:00:00.000Z
 * @description: Briefing labor Total = 100% registered; Afwas 50/50 into K/S
 * @last-fix: [2026-11-07] Initial buckets helper for landing cards
 * @adr-ref: ADR-023, ADR-020
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 */

export type BriefingLaborTeam = 'total' | 'kitchen' | 'service'

export type LaborBucketId =
  | 'kitchen'
  | 'service'
  | 'afwas'
  | 'management'
  | 'algemeen'
  | 'ziek'
  | 'verlof'

export type LaborBucketRow = {
  id: LaborBucketId
  label: string
  cost: number
  hours: number
  kind: 'production' | 'non-production'
}

function n(v: number | string | undefined): number {
  return typeof v === 'number' ? v : Number(v) || 0
}

/** Raw team buckets for one day (actual fields). */
export function dayBucketsActual(d: Record<string, number | string>): LaborBucketRow[] {
  return [
    { id: 'kitchen', label: 'Kitchen', cost: n(d.kCostA), hours: n(d.kFtA) + n(d.kFxA), kind: 'production' },
    { id: 'service', label: 'Service', cost: n(d.sCostA), hours: n(d.sFtA) + n(d.sFxA), kind: 'production' },
    { id: 'afwas', label: 'Afwas', cost: n(d.afwasCostA), hours: n(d.afwasHA), kind: 'production' },
    { id: 'management', label: 'Management', cost: n(d.mgmtCostA), hours: n(d.mgmtHA), kind: 'non-production' },
    { id: 'algemeen', label: 'Algemeen', cost: n(d.algCostA), hours: n(d.algHA), kind: 'non-production' },
    { id: 'ziek', label: 'Ziek', cost: n(d.ziekCostA), hours: n(d.ziekHA), kind: 'non-production' },
    { id: 'verlof', label: 'Verlof', cost: n(d.verlofCostA), hours: n(d.verlofHA), kind: 'non-production' },
  ]
}

/** Raw team buckets for one plan day (planned fields). */
export function dayBucketsPlan(d: Record<string, number | string>): LaborBucketRow[] {
  return [
    { id: 'kitchen', label: 'Kitchen', cost: n(d.kCostP), hours: n(d.kFt) + n(d.kFx), kind: 'production' },
    { id: 'service', label: 'Service', cost: n(d.sCostP), hours: n(d.sFt) + n(d.sFx), kind: 'production' },
    { id: 'afwas', label: 'Afwas', cost: n(d.afwasCostP), hours: n(d.afwasHP), kind: 'production' },
    { id: 'management', label: 'Management', cost: n(d.mgmtCostP), hours: n(d.mgmtHP), kind: 'non-production' },
    { id: 'algemeen', label: 'Algemeen', cost: n(d.algCostP), hours: n(d.algHP), kind: 'non-production' },
    { id: 'ziek', label: 'Ziek', cost: n(d.ziekCostP), hours: n(d.ziekHP), kind: 'non-production' },
    { id: 'verlof', label: 'Verlof', cost: n(d.verlofCostP), hours: n(d.verlofHP), kind: 'non-production' },
  ]
}

export function sumBuckets(rows: LaborBucketRow[][]): LaborBucketRow[] {
  const map = new Map<LaborBucketId, LaborBucketRow>()
  for (const list of rows) {
    for (const b of list) {
      const cur = map.get(b.id)
      if (!cur) {
        map.set(b.id, { ...b })
      } else {
        cur.cost += b.cost
        cur.hours += b.hours
      }
    }
  }
  return [
    'kitchen',
    'service',
    'afwas',
    'management',
    'algemeen',
    'ziek',
    'verlof',
  ].map((id) => map.get(id as LaborBucketId)!)
    .filter(Boolean)
}

/**
 * Aggregate labor for card KPIs.
 * - total cost / labor% = 100% registered
 * - total hours for productivity = production only (K + S + Afwas)
 * - kitchen/service = team-raw + 50% Afwas
 */
export function sumLaborFromBuckets(
  buckets: LaborBucketRow[],
  rev: number,
  team: BriefingLaborTeam,
): { rev: number; hours: number; cost: number; prod: number; laborPct: number } {
  const by = Object.fromEntries(buckets.map((b) => [b.id, b])) as Record<LaborBucketId, LaborBucketRow>
  const afwas = by.afwas ?? { cost: 0, hours: 0 }
  const kit = by.kitchen ?? { cost: 0, hours: 0 }
  const svc = by.service ?? { cost: 0, hours: 0 }
  const allCost = buckets.reduce((s, b) => s + b.cost, 0)
  const prodHours = kit.hours + svc.hours + afwas.hours

  if (team === 'kitchen') {
    const hours = kit.hours + afwas.hours / 2
    const cost = kit.cost + afwas.cost / 2
    const prod = hours > 0 ? Math.round(rev / hours) : 0
    const laborPct = rev > 0 ? (cost / rev) * 100 : 0
    return { rev, hours, cost, prod, laborPct }
  }
  if (team === 'service') {
    const hours = svc.hours + afwas.hours / 2
    const cost = svc.cost + afwas.cost / 2
    const prod = hours > 0 ? Math.round(rev / hours) : 0
    const laborPct = rev > 0 ? (cost / rev) * 100 : 0
    return { rev, hours, cost, prod, laborPct }
  }

  const prod = prodHours > 0 ? Math.round(rev / prodHours) : 0
  const laborPct = rev > 0 ? (allCost / rev) * 100 : 0
  return { rev, hours: prodHours, cost: allCost, prod, laborPct }
}
