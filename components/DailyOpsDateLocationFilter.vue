<template>
  <div class="space-y-4">
    <!-- Location Buttons -->
    <div class="space-y-2">
      <label class="text-sm font-medium">Locations</label>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="loc in locationOptions"
          :key="loc.value"
          :variant="modelValue.locationId === loc.value ? 'solid' : 'outline'"
          :class="modelValue.locationId === loc.value ? '!bg-gray-900 !text-white' : ''"
          @click="updateFilter({ locationId: loc.value })"
        >
          {{ loc.label }}
        </UButton>
      </div>
    </div>

    <!-- Quick Date Selectors -->
    <div class="space-y-2">
      <label class="text-sm font-medium">Quick Date Selection</label>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="preset in datePresets"
          :key="preset.value"
          :variant="isDatePresetSelected(preset) ? 'solid' : 'outline'"
          :class="isDatePresetSelected(preset) ? '!bg-gray-900 !text-white' : ''"
          size="sm"
          @click="applyDatePreset(preset)"
        >
          <div class="text-center">
            <div class="font-medium">{{ preset.label }}</div>
            <div class="text-xs opacity-75">{{ preset.dayName }}</div>
            <div class="text-xs opacity-75">{{ preset.dateStr }}</div>
          </div>
        </UButton>
      </div>
    </div>

    <!-- Manual Date Range -->
    <div class="space-y-2">
      <label class="text-sm font-medium">or specify date range</label>
      <div class="flex gap-2 items-end">
        <div class="space-y-1 flex-1">
          <label class="text-xs text-gray-600">Start Date</label>
          <UInput 
            :model-value="modelValue.startDate" 
            type="date" 
            @update:model-value="updateFilter({ startDate: $event })" 
          />
        </div>
        <div class="space-y-1 flex-1">
          <label class="text-xs text-gray-600">End Date</label>
          <UInput 
            :model-value="modelValue.endDate" 
            type="date" 
            @update:model-value="updateFilter({ endDate: $event })" 
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: DailyOpsDateLocationFilter
 * @last-modified: 2026-09-16T12:30:00.000Z
 * @description: Shared location + quick-date filter for Hours/Sales overview
 * @last-fix: [2026-09-16] Use Amsterdam register-day presets (no UTC toISOString off-by-one)
 *
 * @exports-to:
 * ✓ pages/daily-ops/hours.vue
 * ✓ pages/daily-ops/sales/index.vue
 */
import { computed } from 'vue'
import {
  AMSTERDAM_TZ,
  addCalendarDaysYmd,
  amsterdamOpenRegisterBusinessDateYmd,
} from '~/utils/dailyOpsBusinessDate'

type FilterValue = {
  locationId: string
  startDate: string
  endDate: string
}

type DatePreset = {
  label: string
  dayName: string
  dateStr: string
  value: string
  daysOffset: number
}

const props = defineProps<{
  modelValue: FilterValue
  locations: { _id: string; name: string }[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Partial<FilterValue>]
}>()

const locationOptions = computed(() => [
  { label: 'All Locations', value: 'all' },
  ...props.locations.map((l: { _id: string; name: string }) => ({ label: l.name, value: l._id })),
])

function weekdayLongForBusinessYmd(ymd: string): string {
  const parts = ymd.split('-').map((x) => Number(x))
  const y = parts[0] ?? 0
  const m = parts[1] ?? 1
  const d = parts[2] ?? 1
  const ref = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-GB', { timeZone: AMSTERDAM_TZ, weekday: 'long' }).format(ref)
}

/** Last 7 register business days (i=0 = open register today). */
const datePresets = computed(() => {
  const registerToday = amsterdamOpenRegisterBusinessDateYmd()
  return Array.from({ length: 7 }, (_, i) => {
    const dateStr = addCalendarDaysYmd(registerToday, -i)
    const label = i === 0 ? 'Today' : i === 1 ? 'Yesterday' : `${i}d ago`
    return {
      label,
      dayName: weekdayLongForBusinessYmd(dateStr),
      dateStr,
      value: dateStr,
      daysOffset: i,
    }
  })
})

function updateFilter(updates: Partial<FilterValue>) {
  emit('update:modelValue', updates)
}

function applyDatePreset(preset: DatePreset) {
  emit('update:modelValue', {
    startDate: preset.dateStr,
    endDate: preset.dateStr,
  })
}

function isDatePresetSelected(preset: DatePreset): boolean {
  return props.modelValue.startDate === preset.dateStr && props.modelValue.endDate === preset.dateStr
}
</script>
