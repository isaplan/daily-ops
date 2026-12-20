<template>
  <DailyOpsPerformanceInsights embedded />
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyBriefingInsightsPage
 * @created: 2026-11-24T13:20:00.000Z
 * @last-modified: 2026-11-24T13:20:00.000Z
 * @description: Daily Briefing Insights — Performance + Personnel Trends tabs
 * @last-fix: [2026-11-24] Initial Briefing Insights page (embedded)
 * @adr-ref: ADR-004, ADR-019, ADR-022, ADR-023
 * @data-source: GET /api/daily-ops/insights + finance analytics
 * @exports-to:
 * ✓ layouts/briefing.vue
 */
import DailyOpsPerformanceInsights from '~/components/daily-ops/insights/DailyOpsPerformanceInsights.vue'

definePageMeta({
  layout: 'briefing',
})

useHead({
  title: 'Insights · Daily Briefing',
})
</script>
