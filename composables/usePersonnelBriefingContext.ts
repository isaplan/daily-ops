/**
 * @registry-id: usePersonnelBriefingContext
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:40:00.000Z
 * @description: Workforce page context — day periods + venue + team filters
 * @last-fix: [2026-11-08] Single Workforce page (no sheet child routes)
 * @adr-ref: ADR-010, ADR-023, ADR-024
 *
 * @exports-to:
 * ✓ components/staffBriefing/personnel/PersonnelSharedChrome.vue
 * ✓ pages/daily-briefing/workforce.vue
 * ✓ layouts/briefing.vue
 */

import type { DailyOpsPeriodId } from '~/types/daily-ops-dashboard'
import { DAILY_OPS_DAY_PERIOD_IDS } from '~/types/daily-ops-dashboard'
import {
  addCalendarDaysYmd,
  amsterdamOpenRegisterBusinessDateYmd,
} from '~/utils/dailyOpsBusinessDate'
import { resolveDailyOpsPeriod } from '~/utils/dailyOpsPeriod'
import { weekdayShortForYmd } from '~/utils/inbox/importTableQuickDates'
import { DAILY_OPS_PROFIT_VENUE_LOCATIONS } from '~/utils/dailyOpsProfitIntervals'
import {
  isPersonnelTeamFilter,
  PERSONNEL_TEAM_OPTIONS,
  type PersonnelTeamFilter,
} from '~/utils/personnelTeamFilter'

const DAY_SET = new Set<string>(DAILY_OPS_DAY_PERIOD_IDS)
const VENUE_SET = new Set<string>(DAILY_OPS_PROFIT_VENUE_LOCATIONS.map((v) => v.locationId))

export type PersonnelDayPeriodId = (typeof DAILY_OPS_DAY_PERIOD_IDS)[number]

export const PERSONNEL_LOCATION_OPTIONS = [
  { id: 'all' as const, label: 'Total' },
  ...DAILY_OPS_PROFIT_VENUE_LOCATIONS.map((v) => ({ id: v.locationId, label: v.label })),
]

function isDayPeriod (v: unknown): v is PersonnelDayPeriodId {
  return typeof v === 'string' && DAY_SET.has(v)
}

export function usePersonnelBriefingContext () {
  const route = useRoute()

  const period = computed<PersonnelDayPeriodId>(() => {
    const raw = route.query.period
    if (isDayPeriod(raw)) return raw
    return 'today'
  })

  const businessDate = computed(() => resolveDailyOpsPeriod(period.value).startDate)

  const locationId = computed(() => {
    const raw = route.query.location
    if (typeof raw === 'string' && (raw === 'all' || VENUE_SET.has(raw))) return raw
    return 'all'
  })

  const team = computed<PersonnelTeamFilter>(() => {
    const raw = route.query.team
    if (isPersonnelTeamFilter(raw)) return raw
    return 'all'
  })

  const memberId = computed(() => {
    const raw = route.query.member
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null
  })

  const periodOptions = computed((): Array<{ id: PersonnelDayPeriodId; label: string }> => {
    const open = amsterdamOpenRegisterBusinessDateYmd()
    const rolling = ([2, 3, 4, 5, 6, 7] as const).map((off) => ({
      id: `d${off}` as PersonnelDayPeriodId,
      label: weekdayShortForYmd(addCalendarDaysYmd(open, -off), 'en-GB'),
    }))
    return [
      { id: 'today', label: 'Today' },
      { id: 'yesterday', label: 'Yesterday' },
      ...rolling,
    ]
  })

  function personnelQuery (extra?: Record<string, string | undefined>): Record<string, string> {
    const q: Record<string, string> = {
      period: period.value,
      location: locationId.value,
      team: team.value,
    }
    if (memberId.value) q.member = memberId.value
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        if (v == null || v === '') delete q[k]
        else q[k] = v
      }
    }
    return q
  }

  async function setPersonnelContext (patch: {
    period?: PersonnelDayPeriodId | DailyOpsPeriodId
    location?: string
    team?: PersonnelTeamFilter
    member?: string | null
  }) {
    const next = personnelQuery({
      period: patch.period,
      location: patch.location,
      team: patch.team,
    })
    if (patch.member === null) {
      delete next.member
    } else if (typeof patch.member === 'string' && patch.member.trim()) {
      next.member = patch.member.trim()
    }
    await navigateTo({ path: route.path, query: next }, { replace: true })
  }

  return {
    period,
    businessDate,
    locationId,
    team,
    memberId,
    periodOptions,
    locationOptions: PERSONNEL_LOCATION_OPTIONS,
    teamOptions: PERSONNEL_TEAM_OPTIONS,
    personnelQuery,
    setPersonnelContext,
  }
}
