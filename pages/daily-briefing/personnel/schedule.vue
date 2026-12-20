<script setup lang="ts">
/**
 * @registry-id: dailyBriefingPersonnelScheduleRedirect
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:40:00.000Z
 * @description: Legacy schedule sheet → Workforce
 * @last-fix: [2026-11-08] Redirect to /workforce
 * @adr-ref: ADR-023, ADR-024
 */
const route = useRoute()
await navigateTo(
  { path: '/daily-briefing/workforce', query: { ...route.query } },
  { redirectCode: 301, replace: true },
)
</script>
