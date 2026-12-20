<template>
  <DailyOpsPerformanceInsights />
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyOpsInsightsPage
 * @last-modified: 2026-11-24T13:15:00.000Z
 * @description: Performance insights page (+ Personnel Trends tab)
 * @last-fix: [2026-11-24] Personnel Trends tab via ?tab=personnel
 * @adr-ref: ADR-004, ADR-010, ADR-013, ADR-019, ADR-022
 * @data-source: read-cache
 * @read-cache-json: insights (via GET /api/daily-ops/insights)
 * @imports-data-from: composables/useDailyOpsInsightsMetrics.ts (via DailyOpsPerformanceInsights)
 */
import DailyOpsPerformanceInsights from '~/components/daily-ops/insights/DailyOpsPerformanceInsights.vue'

definePageMeta({ keepalive: true })
</script>
