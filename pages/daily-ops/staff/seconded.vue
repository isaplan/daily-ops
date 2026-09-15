<template>
  <StaffSecondedTab />
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyOpsStaffSecondedPage
 * @created: 2026-09-03T17:26:00.000Z
 * @last-modified: 2026-09-03T17:26:00.000Z
 * @description: Staff Seconded tab — FT multi-venue month overview
 * @last-fix: [2026-09-03] Phase 2 Seconded page
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 * @imports-data-from: composables/useDailyOpsStaffSeconded.ts
 */
import StaffSecondedTab from '~/components/daily-ops/staff/StaffSecondedTab.vue'

definePageMeta({ keepalive: false })
</script>
