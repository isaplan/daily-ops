<script setup lang="ts">
/**
 * @registry-id: dailyBriefingPersonnelRedirect
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:40:00.000Z
 * @description: Legacy /personnel → /workforce
 * @last-fix: [2026-11-08] Redirect to Workforce single page
 * @adr-ref: ADR-023, ADR-024
 */
const route = useRoute()
await navigateTo(
  {
    path: '/daily-briefing/workforce',
    query: { ...route.query, period: String(route.query.period ?? 'today'), location: String(route.query.location ?? 'all'), team: String(route.query.team ?? 'all') },
  },
  { redirectCode: 301, replace: true },
)
</script>
