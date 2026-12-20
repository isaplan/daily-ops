/**
 * @registry-id: memberCompensationRevisions
 * @created: 2026-05-16T12:00:00.000Z
 * @last-modified: 2026-11-30T17:30:00.000Z
 * @description: Open/close compensation revision intervals on members (forward-only, idempotent)
 * @last-fix: [2026-11-30] PT/nul-uren cost = hourly × 1.05 (payroll fee)
 *
 * @architecture-ref: ARCHITECTURE.md#5-business-rules
 * @adr-ref: ADR-001, ADR-002, ADR-005, ADR-020
 *
 * @exports-to:
 * ✓ server/services/dataMappingService.ts
 * ✓ server/api/members/[id].put.ts
 * ✓ server/utils/staffOrg/seedRosterFromMembers.ts
 */

import { ObjectId, type Db } from 'mongodb'
import type {
  CompensationCostModel,
  CompensationMaterialFields,
  CompensationRevision,
  CompensationRevisionSource,
  CompensationStatus,
} from '../../types/member-compensation'
import { resolveLeerlingInboxWages } from '../../utils/dailyOpsLeerlingWageFallback'

/** PT / nul-uren: payrolled — bureau fee only (not FT employer load). */
export const NUL_UREN_PAYROLL_RATIO = 1.05

export function isNulUrenContract(contractType: string): boolean {
  return /nul\s*uren/i.test(String(contractType ?? ''))
}

export function isZzpContract(contractType: string): boolean {
  return /zzp/i.test(String(contractType ?? ''))
}

export function toNum(v: unknown): number | null {
  if (v == null) return null
  if (typeof v === 'number' && Number.isFinite(v)) return v
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function resolveCostModel(
  contractType: string,
  hourlyRate: number | null,
  costPerHour: number | null
): CompensationCostModel {
  if (isZzpContract(contractType) && hourlyRate != null) return 'zzp_invoice'
  if (isNulUrenContract(contractType) && hourlyRate != null) return 'nul_uren_payroll_1_05'
  if (costPerHour != null) return 'stored_cph'
  return 'manual'
}

export function resolveCostPerHour(
  contractType: string,
  hourlyRate: number | null,
  costPerHour: number | null
): number | null {
  if (isZzpContract(contractType)) return hourlyRate
  // PT / nul-uren: always wage + 5% payroll fee (ignore legacy ×1.56 stored cph).
  if (isNulUrenContract(contractType) && hourlyRate != null) {
    return Math.round(hourlyRate * NUL_UREN_PAYROLL_RATIO * 100) / 100
  }
  if (costPerHour != null) return costPerHour
  return hourlyRate
}

export function compensationStatusFromFields(
  contractType: string,
  hourlyRate: number | null,
  costPerHour: number | null
): CompensationStatus {
  const ct = contractType.trim()
  if (!ct) return 'missing'
  const resolved = resolveCostPerHour(contractType, hourlyRate, costPerHour)
  if (resolved == null) return 'missing'
  return 'ok'
}

export function materialFieldsChanged(
  prev: CompensationMaterialFields | null,
  next: CompensationMaterialFields
): boolean {
  if (!prev) return true
  if (prev.contract_type.trim() !== next.contract_type.trim()) return true
  const prevHr = prev.hourly_rate
  const nextHr = next.hourly_rate
  if (prevHr !== nextHr && !(prevHr != null && nextHr != null && Math.abs(prevHr - nextHr) < 0.001)) {
    return true
  }
  const prevCph = prev.cost_per_hour
  const nextCph = next.cost_per_hour
  if (prevCph !== nextCph && !(prevCph != null && nextCph != null && Math.abs(prevCph - nextCph) < 0.001)) {
    return true
  }
  return false
}

function latestOpenRevision(history: CompensationRevision[] | undefined): CompensationRevision | null {
  if (!history?.length) return null
  const open = history.filter((r) => r.effective_to == null)
  if (!open.length) return history[history.length - 1] ?? null
  return open.sort((a, b) => b.effective_from.getTime() - a.effective_from.getTime())[0] ?? null
}

export function effectiveFromFromInboxRow(row: Record<string, unknown>, importedAt: Date): Date {
  const candidates = [
    row.start_date,
    row.contract_start_date,
    row.startdatum,
  ]
  for (const c of candidates) {
    if (c instanceof Date && !Number.isNaN(c.getTime())) return c
    if (typeof c === 'string' && c.trim()) {
      const d = new Date(c)
      if (!Number.isNaN(d.getTime())) return d
    }
  }
  return importedAt
}

export type OpenRevisionInput = CompensationMaterialFields & {
  cost_model?: CompensationCostModel
}

export async function openNewRevision(
  db: Db,
  memberId: ObjectId,
  next: OpenRevisionInput,
  source: CompensationRevisionSource,
  asOf: Date,
  sourceRef?: string
): Promise<{ changed: boolean; revision: CompensationRevision | null }> {
  const member = await db.collection('members').findOne({ _id: memberId })
  if (!member) return { changed: false, revision: null }

  const history = (member.compensationHistory as CompensationRevision[] | undefined) ?? []
  const prevOpen = latestOpenRevision(history)
  const contractType = String(next.contract_type ?? '').trim() || '—'
  const hourlyRate = toNum(next.hourly_rate)
  const rawCph = toNum(next.cost_per_hour)
  const costPerHour = resolveCostPerHour(contractType, hourlyRate, rawCph)
  const costModel = next.cost_model ?? resolveCostModel(contractType, hourlyRate, rawCph)

  const material: CompensationMaterialFields = {
    contract_type: contractType,
    hourly_rate: hourlyRate,
    cost_per_hour: costPerHour,
  }

  if (prevOpen && !materialFieldsChanged(
    {
      contract_type: prevOpen.contract_type,
      hourly_rate: prevOpen.hourly_rate,
      cost_per_hour: prevOpen.cost_per_hour,
    },
    material
  )) {
    return { changed: false, revision: prevOpen }
  }

  const now = new Date()
  const revision: CompensationRevision = {
    effective_from: asOf,
    effective_to: null,
    contract_type: contractType,
    hourly_rate: hourlyRate,
    cost_per_hour: costPerHour,
    cost_model: costModel,
    source,
    source_ref: sourceRef,
    created_at: now,
  }

  const status = compensationStatusFromFields(contractType, hourlyRate, costPerHour)

  const setFields: Record<string, unknown> = {
    contract_type: contractType,
    compensation_status: status,
    updated_at: now,
  }
  if (hourlyRate != null) setFields.hourly_rate = hourlyRate
  if (costPerHour != null) setFields.cost_per_hour = costPerHour

  if (prevOpen) {
    await db.collection('members').updateOne(
      { _id: memberId },
      { $set: { 'compensationHistory.$[open].effective_to': asOf } },
      { arrayFilters: [{ 'open.effective_to': null }] },
    )
  }

  await db.collection('members').updateOne(
    { _id: memberId },
    {
      $set: setFields,
      $push: { compensationHistory: revision },
    },
  )

  return { changed: true, revision }
}

export function hasCompensationBaseline(history: CompensationRevision[] | undefined, sourceRef: string): boolean {
  return (history ?? []).some((r) => r.source_ref === sourceRef)
}

/**
 * Insert a closed baseline revision (e.g. CSV export rate) without changing member headline fields.
 * Ensures an open revision exists for current headline rates after the baseline window.
 */
export async function seedCompensationBaseline(
  db: Db,
  memberId: ObjectId,
  opts: {
    baseline: CompensationMaterialFields
    effectiveFrom: Date
    effectiveTo: Date
    sourceRef: string
    source?: CompensationRevisionSource
  },
): Promise<{ inserted: boolean; reason?: string }> {
  const member = await db.collection('members').findOne({ _id: memberId })
  if (!member) return { inserted: false, reason: 'member_not_found' }

  const history = (member.compensationHistory as CompensationRevision[] | undefined) ?? []
  if (hasCompensationBaseline(history, opts.sourceRef)) {
    return { inserted: false, reason: 'already_seeded' }
  }

  const headlineType = String(member.contract_type ?? '').trim() || '—'
  const headlineRate = toNum(member.hourly_rate)
  const headlineCph = resolveCostPerHour(
    headlineType,
    headlineRate,
    toNum(member.cost_per_hour),
  )

  const baselineType = String(opts.baseline.contract_type ?? '').trim() || headlineType
  const baselineRate = toNum(opts.baseline.hourly_rate)
  const baselineCph = resolveCostPerHour(
    baselineType,
    baselineRate,
    toNum(opts.baseline.cost_per_hour),
  )

  if (baselineRate == null && baselineCph == null) {
    return { inserted: false, reason: 'no_baseline_rate' }
  }

  let effectiveFrom = opts.effectiveFrom
  let effectiveTo = opts.effectiveTo
  if (effectiveTo.getTime() <= effectiveFrom.getTime()) {
    effectiveTo = new Date(effectiveFrom.getTime() + 86400000)
  }

  const now = new Date()
  const source = opts.source ?? 'inbox_eitje_contract'
  const baselineRevision: CompensationRevision = {
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    contract_type: baselineType,
    hourly_rate: baselineRate,
    cost_per_hour: baselineCph,
    cost_model: resolveCostModel(baselineType, baselineRate, baselineCph),
    source,
    source_ref: opts.sourceRef,
    created_at: now,
  }

  const openRev = latestOpenRevision(history)
  const openMatchesHeadline =
    openRev &&
    !materialFieldsChanged(
      {
        contract_type: openRev.contract_type,
        hourly_rate: openRev.hourly_rate,
        cost_per_hour: openRev.cost_per_hour,
      },
      {
        contract_type: headlineType,
        hourly_rate: headlineRate,
        cost_per_hour: headlineCph,
      },
    )

  const currentRevisionStart = new Date(effectiveTo.getTime() + 86400000)
  const currentRevision: CompensationRevision = {
    effective_from: currentRevisionStart,
    effective_to: null,
    contract_type: headlineType,
    hourly_rate: headlineRate,
    cost_per_hour: headlineCph,
    cost_model: resolveCostModel(headlineType, headlineRate, headlineCph),
    source: openRev?.source ?? 'manual_ui',
    source_ref: openRev?.source_ref,
    created_at: now,
  }

  if (openRev && openMatchesHeadline) {
    await db.collection('members').updateOne(
      { _id: memberId },
      {
        $push: { compensationHistory: baselineRevision },
        $set: { updated_at: now },
      },
    )
    await db.collection('members').updateOne(
      { _id: memberId },
      {
        $set: {
          'compensationHistory.$[open].effective_from': currentRevisionStart,
          updated_at: now,
        },
      },
      { arrayFilters: [{ 'open.effective_to': null }] },
    )
    return { inserted: true }
  }

  if (openRev && !openMatchesHeadline) {
    await db.collection('members').updateOne(
      { _id: memberId },
      {
        $push: { compensationHistory: baselineRevision },
        $set: { updated_at: now },
      },
    )
    return { inserted: true }
  }

  await db.collection('members').updateOne(
    { _id: memberId },
    {
      $push: {
        compensationHistory: { $each: [baselineRevision, currentRevision] },
      },
      $set: { updated_at: now },
    },
  )
  return { inserted: true }
}

export async function findMemberIdBySupportId(db: Db, supportId: string): Promise<ObjectId | null> {
  const sid = supportId.trim()
  if (!sid) return null
  const m = await db.collection('members').findOne(
    { support_id: sid },
    { projection: { _id: 1 } }
  )
  return m?._id instanceof ObjectId ? m._id : null
}

export async function applyContractInboxRowToMember(
  db: Db,
  row: Record<string, unknown>
): Promise<{ memberId: ObjectId | null; changed: boolean }> {
  const supportId = row.support_id != null ? String(row.support_id).trim() : ''
  let memberId = supportId ? await findMemberIdBySupportId(db, supportId) : null

  if (!memberId) {
    const name = String(row.employee_name ?? '').trim()
    if (name) {
      const byName = await db.collection('members').findOne(
        { name: { $regex: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
        { projection: { _id: 1 } }
      )
      if (byName?._id instanceof ObjectId) memberId = byName._id
    }
  }

  if (!memberId) return { memberId: null, changed: false }

  const importedAt = row.importedAt instanceof Date ? row.importedAt : new Date()
  const asOf = effectiveFromFromInboxRow(row, importedAt)
  const employeeName = String(row.employee_name ?? '')
  const contractType = String(row.contract_type ?? '').trim()
  let hourlyRate = toNum(row.hourly_rate)
  let costPerHour = toNum(row.cost_per_hour)

  const overig = row.overig != null ? String(row.overig).trim() : null
  const leerling = resolveLeerlingInboxWages(employeeName, contractType, hourlyRate, costPerHour, overig)
  if (leerling) {
    hourlyRate = leerling.hourly_rate
    costPerHour = leerling.cost_per_hour
  }

  const sourceRef = row._id != null ? String(row._id) : undefined

  const { changed } = await openNewRevision(
    db,
    memberId,
    { contract_type: contractType, hourly_rate: hourlyRate, cost_per_hour: costPerHour },
    'inbox_eitje_contract',
    asOf,
    sourceRef
  )

  if (overig) {
    await db.collection('members').updateOne({ _id: memberId }, { $set: { overig } })
  }

  return { memberId, changed }
}
