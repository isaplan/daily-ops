<template>
  <div class="flex h-dvh w-screen flex-col overflow-hidden bg-[hsl(45,15%,97%)] text-gray-900">
    <header class="shrink-0 border-b border-gray-200 bg-white">
      <div class="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
        <NuxtLink to="/daily-briefing" class="flex items-center gap-2 shrink-0" aria-label="Daily Briefing home">
          <img src="/logo.svg" alt="Daily Briefing" class="h-8 w-8" width="32" height="32" />
          <span class="hidden text-sm font-semibold tracking-tight sm:inline">Daily Briefing</span>
        </NuxtLink>
        <nav class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-sm" aria-label="Briefing pages">
          <button
            v-for="item in pageNav"
            :key="item.id"
            type="button"
            class="rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors"
            :class="!isWorkforceRoute && !isPnlRoute && !isPeakDaysRoute && !isInsightsRoute && view === item.id
              ? 'bg-gray-900 text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
            @click="goBriefingView(item.id)"
          >
            {{ item.label }}
          </button>
        </nav>
        <div class="flex shrink-0 items-center gap-2 sm:gap-3">
          <NuxtLink
            to="/daily-briefing/pnl"
            class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors md:ml-2"
            :class="isPnlRoute
              ? 'bg-gray-900 text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
          >
            <span class="hidden sm:inline">Profit &amp; Losses</span>
            <span class="sm:hidden">PnL</span>
          </NuxtLink>
          <NuxtLink
            :to="{ path: '/daily-briefing/insights', query: { tab: 'personnel' } }"
            class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors"
            :class="isInsightsRoute
              ? 'bg-gray-900 text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
          >
            Insights
          </NuxtLink>
          <NuxtLink
            to="/daily-briefing/peak-days"
            class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors"
            :class="isPeakDaysRoute
              ? 'bg-gray-900 text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
          >
            Peak days
          </NuxtLink>
          <NuxtLink
            :to="{ path: '/daily-briefing/workforce', query: workforceDefaultQuery }"
            class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors"
            :class="isWorkforceRoute
              ? 'bg-gray-900 text-white'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
          >
            Workforce
          </NuxtLink>
          <NuxtLink
            to="/daily-ops"
            class="hidden shrink-0 text-xs text-gray-500 underline-offset-2 hover:text-gray-800 hover:underline sm:inline"
          >
            Daily Ops
          </NuxtLink>
        </div>
      </div>
    </header>
    <main id="briefing-scroll" class="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      <div class="mx-auto w-full min-w-0 max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: layoutBriefing
 * @created: 2026-11-03T18:15:00.000Z
 * @last-modified: 2026-11-24T13:20:00.000Z
 * @description: Daily Briefing shell — home + PnL + Insights + Peak days + Workforce
 * @last-fix: [2026-11-24] Nav link Insights (Performance / Personnel Trends tabs)
 * @adr-ref: ADR-023, ADR-024, ADR-022
 * @exports-to:
 * ✓ pages/daily-briefing/index.vue
 * ✓ pages/daily-briefing/workforce.vue
 * ✓ pages/daily-briefing/pnl.vue
 * ✓ pages/daily-briefing/insights.vue
 * ✓ pages/daily-briefing/peak-days.vue
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 * ✓ components/staffBriefing/StaffBriefingApp.vue
 * ✓ components/staffBriefing/StaffBriefingSummary.vue
 */

type BriefingView = 'landing' | 'results' | 'forecast'

const route = useRoute()
const view = useState<BriefingView>('dailyBriefingView', () => 'landing')

const isWorkforceRoute = computed(() =>
  route.path.startsWith('/daily-briefing/workforce')
  || route.path.startsWith('/daily-briefing/personnel'),
)

const isPnlRoute = computed(() => route.path.startsWith('/daily-briefing/pnl'))
const isPeakDaysRoute = computed(() => route.path.startsWith('/daily-briefing/peak-days'))
const isInsightsRoute = computed(() => route.path.startsWith('/daily-briefing/insights'))

const workforceDefaultQuery = { period: 'today', location: 'all', team: 'all' } as const

const pageNav: Array<{ id: BriefingView; label: string }> = [
  { id: 'landing', label: 'Daily Briefing' },
  { id: 'results', label: 'Results detail' },
  { id: 'forecast', label: 'Forecast detail' },
]

async function goBriefingView (id: BriefingView) {
  view.value = id
  if (isWorkforceRoute.value || isPnlRoute.value || isPeakDaysRoute.value || isInsightsRoute.value) {
    await navigateTo('/daily-briefing')
  }
}
</script>
