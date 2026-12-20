/**
 * @registry-id: dailyBriefingPersonnelTypes
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:55:00.000Z
 * @description: DTOs for Daily Briefing Workforce planned vs actual
 * @last-fix: [2026-11-08] Open-day started/active fields; sealed actual mode
 * @adr-ref: ADR-004, ADR-010, ADR-013, ADR-020, ADR-023, ADR-024
 *
 * @exports-to:
 * ✓ server/utils/dailyBriefing/buildPersonnelSchedule.ts
 * ✓ server/utils/dailyBriefing/buildPersonnelHours.ts
 * ✓ server/api/daily-briefing/personnel/schedule.get.ts
 * ✓ components/staffBriefing/personnel/PersonnelWorkerTable.vue
 * ✓ pages/daily-briefing/workforce.vue
 */

export type PersonnelLocationFilter = 'all' | string

/** Open day: planned/active. Sealed day: sealed actual. */
export type PersonnelRowStatus = 'planned' | 'active' | 'sealed'

export type PersonnelWorkerRow = {
  memberId: string | null
  userId: string
  employeeName: string
  teamName: string
  locationId: string
  locationName: string
  /** Worked / live-elapsed / sealed actual hours. */
  hours: number
  plannedHours: number
  plannedLoadedCost: number
  actualLoadedCost: number
  hoursDelta: number
  costDelta: number
  /** Open day: Amsterdam start clock (HH:mm). Sealed: null. */
  startedLabel: string | null
  /** Open day: currently clocked in via check_ins. */
  active: boolean
  status: PersonnelRowStatus
}

export type PersonnelSheetTotals = {
  plannedHours: number
  actualHours: number
  hoursDelta: number
  plannedLoadedCost: number
  actualLoadedCost: number
  costDelta: number
  headcount: number
  /** Open-day clocked-in count. */
  activeCount: number
}

export type PersonnelSheetMeta = {
  businessDate: string
  locationId: PersonnelLocationFilter
  source: 'warm-planning-agg' | 'period-cache' | 'open-day-time-agg' | 'schedule-compare'
  actualSource: 'period-cache' | 'open-day-time-agg' | 'open-day-check-ins' | 'none'
  /** True when businessDate is open register day (live Started/Active). */
  liveOpenDay: boolean
  dataGap: boolean
  gapNote: string | null
}

export type PersonnelSheetResponse = {
  ok: true
  meta: PersonnelSheetMeta
  totals: PersonnelSheetTotals
  rows: PersonnelWorkerRow[]
  pagination: { skip: number; limit: number; total: number }
}
