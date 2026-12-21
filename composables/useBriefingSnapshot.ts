/**
 * @registry-id: useBriefingSnapshot
 * @created: 2026-12-21T00:00:00.000Z
 * @last-modified: 2026-12-21T00:00:00.000Z
 * @description: Shared live briefing snapshot for components/staffBriefing/* (one fetch, keyed)
 * @last-fix: [2026-12-21] Replaces the static staffBriefingSnapshot.json import
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 * ✓ components/staffBriefing/StaffBriefingSummary.vue
 * ✓ components/staffBriefing/StaffBriefingForecastSummary.vue
 * ✓ components/staffBriefing/StaffBriefingApp.vue
 * ✓ components/staffBriefing/StaffBriefingWeatherCard.vue
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BriefingSnapshotPayload = {
  target: number
  generatedAt: string
  registerDate?: string
  PERIODS: any[]
  PLAN_VS_ACTUAL: Record<string, Record<string, any[]>>
  PLANS: Array<{ key: string; label: string; range: string }>
  DAY_PLANS: Record<string, Record<string, any[]>>
  AVG4: Record<string, Record<string, { rev: number; food: number; bev: number }>>
  YEAR_AGO: Record<string, Record<string, any>>
}

const EMPTY: BriefingSnapshotPayload = {
  target: 75,
  generatedAt: '',
  PERIODS: [],
  PLAN_VS_ACTUAL: {},
  PLANS: [],
  DAY_PLANS: { this: { VKB: [], Bea: [] }, next: { VKB: [], Bea: [] } },
  AVG4: {},
  YEAR_AGO: {},
}

/** Await in <script setup>; every briefing component shares the same request via the key. */
export async function useBriefingSnapshot (): Promise<BriefingSnapshotPayload> {
  const { data } = await useFetch<BriefingSnapshotPayload>('/api/daily-briefing/snapshot', {
    key: 'daily-briefing-snapshot',
  })
  return data.value ?? EMPTY
}
