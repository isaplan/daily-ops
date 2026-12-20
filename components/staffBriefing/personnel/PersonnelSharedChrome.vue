<template>
  <div class="flex w-full min-w-0 flex-col gap-3">
    <nav
      aria-label="Workforce period"
      class="scrollbar-hide inline-flex w-fit max-w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-md border-2 border-gray-900 bg-white p-1"
    >
      <button
        v-for="opt in periodOptions"
        :key="opt.id"
        type="button"
        class="inline-flex shrink-0 rounded px-3 py-1.5 text-sm font-semibold transition-colors"
        :class="period === opt.id
          ? 'bg-gray-900 text-white'
          : 'text-gray-700 hover:bg-gray-100'"
        :aria-current="period === opt.id ? 'page' : undefined"
        @click="setPersonnelContext({ period: opt.id })"
      >
        {{ opt.label }}
      </button>
    </nav>
    <div class="flex w-full min-w-0 flex-wrap items-center gap-2">
      <nav
        aria-label="Workforce location"
        class="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-md border-2 border-gray-900 bg-white p-1"
      >
        <button
          v-for="opt in locationOptions"
          :key="opt.id"
          type="button"
          class="rounded px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="locationId === opt.id
            ? 'bg-gray-900 text-white'
            : 'text-gray-700 hover:bg-gray-100'"
          :aria-current="locationId === opt.id ? 'page' : undefined"
          @click="setPersonnelContext({ location: opt.id })"
        >
          {{ opt.label }}
        </button>
      </nav>
      <nav
        aria-label="Workforce team"
        class="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-md border-2 border-gray-900 bg-white p-1"
      >
        <button
          v-for="opt in teamOptions"
          :key="opt.id"
          type="button"
          class="rounded px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="team === opt.id
            ? 'bg-gray-900 text-white'
            : 'text-gray-700 hover:bg-gray-100'"
          :aria-current="team === opt.id ? 'page' : undefined"
          @click="setPersonnelContext({ team: opt.id })"
        >
          {{ opt.label }}
        </button>
      </nav>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: personnelSharedChrome
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:40:00.000Z
 * @description: Workforce chrome — day period + venue + team filters (single page)
 * @last-fix: [2026-11-08] Drop sheet child bar; Workforce single-page chrome
 * @adr-ref: ADR-023, ADR-024
 * @exports-to:
 * ✓ pages/daily-briefing/workforce.vue
 */
const {
  period,
  periodOptions,
  locationId,
  locationOptions,
  team,
  teamOptions,
  setPersonnelContext,
} = usePersonnelBriefingContext()
</script>
