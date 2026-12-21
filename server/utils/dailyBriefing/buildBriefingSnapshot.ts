/**
 * @registry-id: dailyBriefingBuildBriefingSnapshot
 * @created: 2026-12-21T00:00:00.000Z
 * @last-modified: 2026-12-21T00:00:00.000Z
 * @description: Live replacement for the frozen staffBriefingSnapshot.json (same shape)
 * @last-fix: [2026-12-21] Initial — revenue from period cache, plan/actual labour from Eitje aggregates
 * @data-source: daily_ops_period_cache (revenue) · eitje_planning/time_registration_aggregation (labour)
 *
 * Shape (consumed by components/staffBriefing/*):
 *   target, generatedAt,
 *   PERIODS[w1..w4, month, year]        — totals per All/VKB/Bea + kitchen/service ft/flex hours + top names
 *   PLAN_VS_ACTUAL[key][All|VKB|Bea][]  — one row per day: revenue + planned (…P) and actual (…A) labour
 *   PLANS[this, next], DAY_PLANS[this|next][VKB|Bea][] — planned labour for the current and next week
 *   AVG4[VKB|Bea][Mon..Sun]             — mean revenue per weekday over w1..w4
 *   YEAR_AGO[key][All|VKB|Bea]          — same dates one year earlier
 *
 * Labour buckets come straight from Eitje teams: Keuken → kitchen, Bediening → service, Afwas,
 * Management (MT/HR/Weekly/Bestellen), Algemeen. Verlof = approved leave hours (no cost in Eitje).
 * Contract class from members.contract_type: "uren contract" → ft, "zzp" → zzp, otherwise pt.
 * Flex = pt + zzp.
 */

import type { Db } from 'mongodb'
import type { DailyOpsPeriodNode } from '~/types/daily-ops-period-cache'
import { addCalendarDaysYmd, amsterdamOpenRegisterBusinessDateYmd } from '~/utils/dailyOpsBusinessDate'
import { VENUES } from '~/utils/venues'

type VenueKey = 'VKB' | 'Bea'
type Row = Record<string, number | string>
type Contract = 'ft' | 'pt' | 'zzp'
type Bucket = 'k' | 's' | 'afwas' | 'mgmt' | 'alg'

const BRIEFING_VENUES: Array<{ key: VenueKey; locationId: string }> = [
  { key: 'VKB', locationId: VENUES.find((v) => v.short === 'VKB')!.locationId },
  { key: 'Bea', locationId: VENUES.find((v) => v.short === 'BEA')!.locationId },
]
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const r2 = (n: number) => Math.round(n * 100) / 100
const r1 = (n: number) => Math.round(n * 10) / 10

function weekday (ymd: string): (typeof WD)[number] {
  return WD[new Date(`${ymd}T12:00:00Z`).getUTCDay()]!
}
function mondayOf (ymd: string): string {
  const dow = new Date(`${ymd}T12:00:00Z`).getUTCDay()
  return addCalendarDaysYmd(ymd, -((dow + 6) % 7))
}
function datesBetween (start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end; d = addCalendarDaysYmd(d, 1)) out.push(d)
  return out
}
function monthRange (y: number, m: number): [string, string] {
  const start = `${y}-${String(m).padStart(2, '0')}-01`
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [start, `${y}-${String(m).padStart(2, '0')}-${String(last).padStart(2, '0')}`]
}
function minusYear (ymd: string): string {
  const y = Number(ymd.slice(0, 4)) - 1
  const md = ymd.slice(5)
  return md === '02-29' ? `${y}-02-28` : `${y}-${md}`
}
const rangeLabel = (s: string, e: string) => `${s} → ${e}`

function teamBucket (team: string): Bucket {
  const t = team.toLowerCase()
  if (t.includes('keuken')) return 'k'
  if (t.includes('bediening')) return 's'
  if (t.includes('afwas')) return 'afwas'
  if (t.includes('algemeen')) return 'alg'
  return 'mgmt'
}
function contractClass (contractType: unknown): Contract {
  const c = String(contractType ?? '').toLowerCase()
  if (c.startsWith('uren contract')) return 'ft'
  if (c.startsWith('zzp')) return 'zzp'
  return 'pt'
}

type LaborDoc = {
  userId?: string
  user_name?: string
  team_name?: string
  locationId?: string
  period?: string
  total_hours?: number
  total_cost_loaded?: number
}

/** One day × venue labour accumulation for plan (P) or actual (A). */
type LaborAcc = {
  hours: Record<Bucket, number>
  cost: Record<Bucket, number>
  ksByContract: Record<'k' | 's', Record<Contract, { h: number; c: number }>>
  names: Record<'k' | 's', Record<'ft' | 'fx', Map<string, number>>>
  workers: Record<'k' | 's' | 'all', Set<string>>
}
function emptyAcc (): LaborAcc {
  const bc = () => ({ k: 0, s: 0, afwas: 0, mgmt: 0, alg: 0 })
  const cc = () => ({ ft: { h: 0, c: 0 }, pt: { h: 0, c: 0 }, zzp: { h: 0, c: 0 } })
  return {
    hours: bc(),
    cost: bc(),
    ksByContract: { k: cc(), s: cc() },
    names: { k: { ft: new Map(), fx: new Map() }, s: { ft: new Map(), fx: new Map() } },
    workers: { k: new Set(), s: new Set(), all: new Set() },
  }
}

function namesLabel (m: Map<string, number>): string {
  if (m.size === 0) return '—'
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([n, h]) => `${n} ${r2(h)}h`).join(', ')
}

/** Flatten an accumulator into the snapshot's per-day field names (suffix P or A). */
function laborFields (acc: LaborAcc, sfx: 'P' | 'A', leaveHours: number): Row {
  const out: Row = {}
  const kc = acc.ksByContract.k
  const sc = acc.ksByContract.s
  const kFt = kc.ft.h
  const kFx = kc.pt.h + kc.zzp.h
  const sFt = sc.ft.h
  const sFx = sc.pt.h + sc.zzp.h
  // Planned rows in DAY_PLANS use kFt/kFx; PLAN_VS_ACTUAL uses kFtP/kFxP and kFtA/kFxA.
  out[`kFt${sfx}`] = r2(kFt)
  out[`kFx${sfx}`] = r2(kFx)
  out[`sFt${sfx}`] = r2(sFt)
  out[`sFx${sfx}`] = r2(sFx)
  out[`kCost${sfx}`] = r2(acc.cost.k)
  out[`sCost${sfx}`] = r2(acc.cost.s)
  out[`cost${sfx}`] = r2(acc.cost.k + acc.cost.s + acc.cost.afwas + acc.cost.mgmt + acc.cost.alg)
  for (const c of ['ft', 'pt', 'zzp'] as const) {
    const C = c === 'ft' ? 'Ft' : c === 'pt' ? 'Pt' : 'Zzp'
    out[`${c}H${sfx}`] = r2(kc[c].h + sc[c].h)
    out[`${c}C${sfx}`] = r2(kc[c].c + sc[c].c)
    out[`k${C}H${sfx}`] = r2(kc[c].h)
    out[`s${C}H${sfx}`] = r2(sc[c].h)
    out[`k${C}C${sfx}`] = r2(kc[c].c)
    out[`s${C}C${sfx}`] = r2(sc[c].c)
  }
  out[`workers${sfx}`] = acc.workers.all.size
  out[`kWorkers${sfx}`] = acc.workers.k.size
  out[`sWorkers${sfx}`] = acc.workers.s.size
  out[`kFt${sfx}N`] = namesLabel(acc.names.k.ft)
  out[`kFx${sfx}N`] = namesLabel(acc.names.k.fx)
  out[`sFt${sfx}N`] = namesLabel(acc.names.s.ft)
  out[`sFx${sfx}N`] = namesLabel(acc.names.s.fx)
  out[`afwasCost${sfx}`] = r2(acc.cost.afwas)
  out[`afwasH${sfx}`] = r2(acc.hours.afwas)
  out[`mgmtCost${sfx}`] = r2(acc.cost.mgmt)
  out[`mgmtH${sfx}`] = r2(acc.hours.mgmt)
  out[`algCost${sfx}`] = r2(acc.cost.alg)
  out[`algH${sfx}`] = r2(acc.hours.alg)
  out[`ziekCost${sfx}`] = 0
  out[`ziekH${sfx}`] = 0
  out[`verlofCost${sfx}`] = 0
  out[`verlofH${sfx}`] = r2(leaveHours)
  return out
}

async function loadContractClasses (db: Db, userIds: string[]): Promise<Map<string, Contract>> {
  const ids = [...new Set(userIds.filter(Boolean))]
  const numeric = ids.map(Number).filter(Number.isFinite)
  const out = new Map<string, Contract>()
  if (ids.length === 0) return out
  const members = await db.collection('members')
    .find({ $or: [{ support_id: { $in: ids } }, { eitje_id: { $in: [...ids, ...numeric] } }, { eitje_ids: { $in: [...ids, ...numeric] } }] })
    .project({ support_id: 1, eitje_id: 1, eitje_ids: 1, contract_type: 1 })
    .toArray()
  for (const m of members) {
    const cls = contractClass(m.contract_type)
    const keys = [m.support_id, m.eitje_id, ...(Array.isArray(m.eitje_ids) ? m.eitje_ids : [])]
    for (const k of keys) if (k != null && k !== '' && !out.has(String(k))) out.set(String(k), cls)
  }
  return out
}

type DayLabor = Map<string, { P: LaborAcc; A: LaborAcc; leaveHours: number }> // key `${loc}|${date}`

async function loadLabor (db: Db, dates: string[], locationIds: string[]): Promise<DayLabor> {
  const out: DayLabor = new Map()
  if (dates.length === 0) return out
  const q = { period_type: 'day', period: { $in: dates }, locationId: { $in: locationIds } }
  const proj = { userId: 1, user_name: 1, team_name: 1, locationId: 1, period: 1, total_hours: 1, total_cost_loaded: 1 }
  const [plan, actual, leave] = await Promise.all([
    db.collection('eitje_planning_registration_aggregation').find(q).project(proj).toArray() as Promise<LaborDoc[]>,
    db.collection('eitje_time_registration_aggregation').find(q).project(proj).toArray() as Promise<LaborDoc[]>,
    db.collection('eitje_leave_requests_aggregation')
      .find({ ...q, status: { $in: ['approved', 'accepted'] } })
      .project({ locationId: 1, period: 1, total_leave_hours: 1 })
      .toArray(),
  ])
  const contracts = await loadContractClasses(db, [...plan, ...actual].map((d) => String(d.userId ?? '')))
  const slot = (loc: string, date: string) => {
    const key = `${loc}|${date}`
    let s = out.get(key)
    if (!s) { s = { P: emptyAcc(), A: emptyAcc(), leaveHours: 0 }; out.set(key, s) }
    return s
  }
  const ingest = (docs: LaborDoc[], which: 'P' | 'A') => {
    for (const d of docs) {
      const loc = String(d.locationId ?? '')
      const date = String(d.period ?? '')
      const hours = Number(d.total_hours ?? 0) || 0
      const cost = Number(d.total_cost_loaded ?? 0) || 0
      if (!loc || !date || (hours <= 0 && cost <= 0)) continue
      const acc = slot(loc, date)[which]
      const bucket = teamBucket(String(d.team_name ?? ''))
      const user = String(d.userId ?? '')
      const name = String(d.user_name ?? '').trim() || user
      acc.hours[bucket] += hours
      acc.cost[bucket] += cost
      acc.workers.all.add(user)
      if (bucket === 'k' || bucket === 's') {
        const cls = contracts.get(user) ?? 'pt'
        acc.ksByContract[bucket][cls].h += hours
        acc.ksByContract[bucket][cls].c += cost
        acc.workers[bucket].add(user)
        const nm = acc.names[bucket][cls === 'ft' ? 'ft' : 'fx']
        nm.set(name, (nm.get(name) ?? 0) + hours)
      }
    }
  }
  ingest(plan, 'P')
  ingest(actual, 'A')
  for (const l of leave) {
    slot(String(l.locationId), String(l.period)).leaveHours += Number(l.total_leave_hours ?? 0) || 0
  }
  return out
}

async function loadRevenue (db: Db, start: string, end: string, locationIds: string[]): Promise<Map<string, DailyOpsPeriodNode>> {
  const rows = await db.collection('daily_ops_period_cache')
    .find({ level: 'day', locationId: { $in: locationIds }, periodKey: { $gte: start, $lte: end } })
    .project({ locationId: 1, periodKey: 1, 'revenue.exVat': 1, 'revenue.food': 1, 'revenue.beverage': 1 })
    .toArray()
  return new Map(rows.map((r) => [`${r.locationId}|${r.periodKey}`, r as unknown as DailyOpsPeriodNode]))
}

function sumRows (rows: Row[]): Row {
  const out: Row = {}
  for (const r of rows) {
    for (const [k, v] of Object.entries(r)) {
      if (typeof v === 'number') out[k] = r2(Number(out[k] ?? 0) + v)
      else if (k.endsWith('N')) out[k] = [out[k], v].filter((x) => x && x !== '—').join(', ') || '—'
      else out[k] = v
    }
  }
  return out
}

export type BriefingSnapshot = Record<string, unknown>

export async function buildBriefingSnapshot (db: Db, now = new Date()): Promise<BriefingSnapshot> {
  const today = amsterdamOpenRegisterBusinessDateYmd(now)
  const thisMon = mondayOf(today)
  const nextMon = addCalendarDaysYmd(thisMon, 7)
  const ty = Number(today.slice(0, 4))
  const tm = Number(today.slice(5, 7))
  const lmY = tm === 1 ? ty - 1 : ty
  const lmM = tm === 1 ? 12 : tm - 1
  const [monthStart, monthEnd] = monthRange(lmY, lmM)
  const [yearStart, yearEnd] = monthRange(lmY - 1, lmM)

  const periods: Array<{ key: string; label: string; start: string; end: string }> = [
    ...[1, 2, 3, 4].map((i) => {
      const start = addCalendarDaysYmd(thisMon, -7 * i)
      return { key: `w${i}`, label: i === 1 ? 'Last week' : `${i} weeks ago`, start, end: addCalendarDaysYmd(start, 6) }
    }),
    { key: 'month', label: 'Last month', start: monthStart, end: monthEnd },
    { key: 'year', label: `Last year (${MONTHS[lmM - 1]} '${String(lmY - 1).slice(2)})`, start: yearStart, end: yearEnd },
  ]
  const plans = [
    { key: 'this', label: 'This week', start: thisMon, end: addCalendarDaysYmd(thisMon, 6) },
    { key: 'next', label: 'Next week', start: nextMon, end: addCalendarDaysYmd(nextMon, 6) },
  ]

  const locIds = BRIEFING_VENUES.map((v) => v.locationId)
  const allDates = new Set<string>()
  for (const p of [...periods, ...plans]) for (const d of datesBetween(p.start, p.end)) allDates.add(d)
  const sorted = [...allDates].sort()
  const yaDates = periods.flatMap((p) => datesBetween(minusYear(p.start), minusYear(p.end)))
  const [labor, revenue, revenueYa] = await Promise.all([
    loadLabor(db, sorted, locIds),
    loadRevenue(db, sorted[0]!, sorted[sorted.length - 1]!, locIds),
    loadRevenue(db, yaDates.sort()[0]!, yaDates[yaDates.length - 1]!, locIds),
  ])

  const dayRow = (loc: string, date: string): Row => {
    const n = revenue.get(`${loc}|${date}`)
    const l = labor.get(`${loc}|${date}`)
    return {
      date,
      wd: weekday(date),
      rev: r2(n?.revenue.exVat ?? 0),
      food: r2(n?.revenue.food ?? 0),
      bev: r2(n?.revenue.beverage ?? 0),
      ...laborFields(l?.P ?? emptyAcc(), 'P', l?.leaveHours ?? 0),
      ...laborFields(l?.A ?? emptyAcc(), 'A', l?.leaveHours ?? 0),
    }
  }

  const PLAN_VS_ACTUAL: Record<string, Record<string, Row[]>> = {}
  const PERIODS: Array<Record<string, unknown>> = []
  const YEAR_AGO: Record<string, Record<string, unknown>> = {}

  for (const p of periods) {
    const dates = datesBetween(p.start, p.end)
    const block: Record<string, Row[]> = {}
    for (const v of BRIEFING_VENUES) block[v.key] = dates.map((d) => dayRow(v.locationId, d))
    block.All = dates.map((_, i) => ({ ...sumRows(BRIEFING_VENUES.map((v) => block[v.key]![i]!)), date: dates[i]!, wd: weekday(dates[i]!) }))
    PLAN_VS_ACTUAL[p.key] = block

    const summary = (key: string, locs: string[]) => {
      const rows = block[key]!
      const rev = rows.reduce((s, r) => s + Number(r.rev), 0)
      const food = rows.reduce((s, r) => s + Number(r.food), 0)
      const bev = rows.reduce((s, r) => s + Number(r.bev), 0)
      const team = (t: 'k' | 's') => {
        const ft = new Map<string, number>()
        const flex = new Map<string, number>()
        let ftH = 0
        let flexH = 0
        for (const loc of locs) {
          for (const d of dates) {
            const acc = labor.get(`${loc}|${d}`)?.A
            if (!acc) continue
            ftH += acc.ksByContract[t].ft.h
            flexH += acc.ksByContract[t].pt.h + acc.ksByContract[t].zzp.h
            for (const [n, h] of acc.names[t].ft) ft.set(n, (ft.get(n) ?? 0) + h)
            for (const [n, h] of acc.names[t].fx) flex.set(n, (flex.get(n) ?? 0) + h)
          }
        }
        const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).map(([n, h]) => ({ n, h: r1(h) }))
        return { ftH: r1(ftH), flexH: r1(flexH), ft: top(ft), flex: top(flex) }
      }
      let hours = 0
      for (const loc of locs) {
        for (const d of dates) {
          const acc = labor.get(`${loc}|${d}`)?.A
          if (acc) hours += Object.values(acc.hours).reduce((s, h) => s + h, 0)
        }
      }
      return { rev: Math.round(rev), food: Math.round(food), bev: Math.round(bev), hours: r1(hours), prod: hours > 0 ? Math.round(rev / hours) : 0, k: team('k'), s: team('s') }
    }
    const entry: Record<string, unknown> = { key: p.key, label: p.label, range: rangeLabel(p.start, p.end) }
    entry.All = summary('All', locIds)
    for (const v of BRIEFING_VENUES) entry[v.key] = summary(v.key, [v.locationId])
    PERIODS.push(entry)

    const yaStart = minusYear(p.start)
    const yaEnd = minusYear(p.end)
    const ya: Record<string, unknown> = {}
    const yaFor = (locs: string[]) => {
      let rev = 0; let food = 0; let bev = 0; let n = 0
      for (const loc of locs) {
        for (const d of datesBetween(yaStart, yaEnd)) {
          const node = revenueYa.get(`${loc}|${d}`)
          if (!node) continue
          n += 1
          rev += node.revenue.exVat ?? 0
          food += node.revenue.food ?? 0
          bev += node.revenue.beverage ?? 0
        }
      }
      return { rev: r2(rev), food: r2(food), bev: r2(bev), range: rangeLabel(yaStart, yaEnd), n }
    }
    ya.All = yaFor(locIds)
    for (const v of BRIEFING_VENUES) ya[v.key] = yaFor([v.locationId])
    YEAR_AGO[p.key] = ya
  }

  const AVG4: Record<string, Record<string, { rev: number; food: number; bev: number }>> = {}
  for (const v of BRIEFING_VENUES) {
    const byWd: Record<string, { rev: number; food: number; bev: number; n: number }> = {}
    for (const key of ['w1', 'w2', 'w3', 'w4']) {
      for (const r of PLAN_VS_ACTUAL[key]![v.key]!) {
        if (!(Number(r.rev) > 0)) continue
        const w = (byWd[String(r.wd)] ??= { rev: 0, food: 0, bev: 0, n: 0 })
        w.rev += Number(r.rev); w.food += Number(r.food); w.bev += Number(r.bev); w.n += 1
      }
    }
    AVG4[v.key] = Object.fromEntries(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => {
      const w = byWd[wd]
      return [wd, w ? { rev: Math.round(w.rev / w.n), food: Math.round(w.food / w.n), bev: Math.round(w.bev / w.n) } : { rev: 0, food: 0, bev: 0 }]
    }))
  }

  const DAY_PLANS: Record<string, Record<string, Row[]>> = {}
  for (const p of plans) {
    DAY_PLANS[p.key] = {}
    for (const v of BRIEFING_VENUES) {
      DAY_PLANS[p.key]![v.key] = datesBetween(p.start, p.end).map((date) => {
        const l = labor.get(`${v.locationId}|${date}`)
        const f = laborFields(l?.P ?? emptyAcc(), 'P', l?.leaveHours ?? 0)
        // DAY_PLANS uses unsuffixed team-hour and name fields.
        return {
          date,
          wd: weekday(date),
          ...f,
          kFt: f.kFtP!, kFx: f.kFxP!, sFt: f.sFtP!, sFx: f.sFxP!,
          kFtN: f.kFtPN!, kFxN: f.kFxPN!, sFtN: f.sFtPN!, sFxN: f.sFxPN!,
        }
      })
    }
  }

  return {
    target: 75,
    generatedAt: new Date().toISOString(),
    registerDate: today,
    PERIODS,
    PLAN_VS_ACTUAL,
    PLANS: plans.map((p) => ({ key: p.key, label: p.label, range: rangeLabel(p.start, p.end) })),
    DAY_PLANS,
    AVG4,
    YEAR_AGO,
  }
}

const cache = new Map<string, { at: number; value: BriefingSnapshot }>()
const TTL_MS = 10 * 60 * 1000

/** Cached per register day for 10 minutes; one build serves all briefing components. */
export async function getBriefingSnapshot (db: Db): Promise<BriefingSnapshot> {
  const key = amsterdamOpenRegisterBusinessDateYmd()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value
  const value = await buildBriefingSnapshot(db)
  cache.clear()
  cache.set(key, { at: Date.now(), value })
  return value
}
