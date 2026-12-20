<script setup lang="ts">
/**
 * @registry-id: dailyOpsStaffBriefingRedirect
 * @created: 2026-11-03T18:15:00.000Z
 * @last-modified: 2026-11-03T18:40:00.000Z
 * @description: Redirect old staff briefing URL → Daily Briefing environment
 * @last-fix: [2026-11-03] Move to /daily-briefing environment
 */
await navigateTo('/daily-briefing', { redirectCode: 301 })
</script>
