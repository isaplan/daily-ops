/**
 * @registry-id: useDailyOpsStaffSeconded
 * @created: 2026-09-03T17:26:00.000Z
 * @last-modified: 2026-09-03T17:26:00.000Z
 * @description: FT seconded staff month fetch + month nav
 * @last-fix: [2026-09-03] Phase 2 composable for Seconded page
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 * @imports-data-from: GET /api/daily-ops/staff/seconded
 *
 * @exports-to:
 * ✓ components/daily-ops/staff/StaffSecondedTab.vue
 * ✓ pages/daily-ops/staff/seconded.vue
 */

import type {
  DailyOpsStaffSecondedDto,
  DailyOpsStaffSecondedTeamDaysDto,
} from '~/types/daily-ops-staff'
import { amsterdamOpenRegisterBusinessDateYmd } from '~/utils/dailyOpsBusinessDate'

function shiftMonth (month: string, delta: number): string {
  const [ys, ms] = month.split('-').map(Number)
  const d = new Date(Date.UTC(ys!, (ms! - 1) + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthLabel (month: string): string {
  const [ys, ms] = month.split('-').map(Number)
  const d = new Date(Date.UTC(ys!, (ms! - 1), 1))
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
}

export function useDailyOpsStaffSeconded () {
  const route = useRoute()
  const router = useRouter()
  const { anchor } = useDailyOpsDashboardRoute()

  const month = computed(() => {
    const q = route.query.month
    if (typeof q === 'string' && /^\d{4}-\d{2}$/.test(q)) return q
    const a = typeof route.query.anchor === 'string' ? route.query.anchor : anchor.value
    return (a || amsterdamOpenRegisterBusinessDateYmd()).slice(0, 7)
  })

  const apiQuery = computed(() => ({ month: month.value }))
  const qs = computed(() => new URLSearchParams(apiQuery.value).toString())

  const { data, pending, error, refresh } = useAsyncData(
    () => `staff-seconded-${qs.value}`,
    () =>
      $fetch<DailyOpsStaffSecondedDto>('/api/daily-ops/staff/seconded', {
        query: apiQuery.value,
      }),
    { watch: [qs] },
  )

  function setMonth (next: string) {
    if (!/^\d{4}-\d{2}$/.test(next)) return
    const q = { ...route.query } as Record<string, string | string[] | null | undefined>
    q.month = next
    router.replace({ path: route.path, query: q })
  }

  function prevMonth () {
    setMonth(shiftMonth(month.value, -1))
  }

  function nextMonth () {
    setMonth(shiftMonth(month.value, 1))
  }

  async function fetchTeamDays (input: {
    userId: string
    locationId: string
    teamName: string
  }): Promise<DailyOpsStaffSecondedTeamDaysDto> {
    return $fetch<DailyOpsStaffSecondedTeamDaysDto>('/api/daily-ops/staff/seconded/days', {
      query: {
        month: month.value,
        userId: input.userId,
        locationId: input.locationId,
        teamName: input.teamName,
      },
    })
  }

  return {
    payload: computed(() => data.value ?? null),
    month,
    monthLabel: computed(() => monthLabel(month.value)),
    pending,
    error,
    refresh,
    prevMonth,
    nextMonth,
    setMonth,
    fetchTeamDays,
  }
}
