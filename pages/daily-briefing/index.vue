<template>
  <StaffBriefingLanding v-if="view === 'landing'" />
  <div v-else class="space-y-10">
    <StaffBriefingSummary v-if="view === 'results'" embedded />
    <StaffBriefingForecastSummary v-else embedded />
    <StaffBriefingApp hide-kpis />
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyBriefingHomePage
 * @created: 2026-11-03T18:40:00.000Z
 * @last-modified: 2026-11-07T15:35:00.000Z
 * @description: Daily Briefing — landing home; detail = Summary graphs + tables
 * @last-fix: [2026-11-07] Merge Summary into Results/Forecast; drop Summary nav
 * @adr-ref: ADR-023
 * @exports-to:
 * ✓ layouts/briefing.vue
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 * ✓ components/staffBriefing/StaffBriefingSummary.vue
 * ✓ components/staffBriefing/StaffBriefingForecastSummary.vue
 * ✓ components/staffBriefing/StaffBriefingApp.vue
 */
type BriefingView = 'landing' | 'results' | 'forecast'

definePageMeta({
  layout: 'briefing',
})

const view = useState<BriefingView>('dailyBriefingView', () => 'landing')

useHead({
  title: 'Daily Briefing',
})
</script>
