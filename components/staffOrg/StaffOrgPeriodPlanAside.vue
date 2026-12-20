<template>
  <div class="flex flex-col rounded-lg border-2 border-indigo-400 bg-white p-3">
    <div class="mb-2 min-w-0">
      <h3 class="text-sm font-semibold text-gray-900">
        Period plan
        <span class="font-normal text-gray-600">· {{ venueLabel }}</span>
      </h3>
      <p class="text-xs text-gray-600">
        Pick sealed months as forecast base → growth → averages feed board budget.
      </p>
    </div>

    <div class="mb-2 flex flex-wrap items-end gap-2">
      <label class="text-[10px] text-gray-600">
        Default growth %
        <input
          v-model.number="defaultGrowth"
          type="number"
          step="0.5"
          class="mt-0.5 w-20 rounded border border-gray-300 px-1.5 py-1 text-xs tabular-nums"
          title="Used when adding new months"
        >
      </label>
      <label class="text-[10px] text-gray-600">
        Min Prod €/h
        <input
          v-model.number="defaultProd"
          type="number"
          min="1"
          step="1"
          class="mt-0.5 w-16 rounded border border-gray-300 px-1.5 py-1 text-xs tabular-nums"
          title="Roster Prod/hr floor + new months"
        >
      </label>
      <label class="text-[10px] text-gray-600">
        Cost % great &lt;
        <input
          v-model.number="laborPctGreat"
          type="number"
          min="1"
          max="100"
          step="0.5"
          class="mt-0.5 w-14 rounded border border-gray-300 px-1.5 py-1 text-xs tabular-nums"
          title="Labor cost % of rev — below = green"
        >
      </label>
      <label class="text-[10px] text-gray-600">
        Cost % bad &gt;
        <input
          v-model.number="laborPctBad"
          type="number"
          min="1"
          max="100"
          step="0.5"
          class="mt-0.5 w-14 rounded border border-gray-300 px-1.5 py-1 text-xs tabular-nums"
          title="Labor cost % of rev — above = red"
        >
      </label>
      <button
        type="button"
        class="rounded border border-indigo-200 px-2 py-1 text-[10px] font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-40"
        :disabled="!local.months.length"
        title="Set every month’s growth to default and recalc targets"
        @click="applyDefaultGrowthToAll"
      >
        Set all growth
      </button>
      <button
        type="button"
        class="rounded border border-indigo-200 px-2 py-1 text-[10px] font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-40"
        :disabled="!local.months.length"
        title="Set every month’s €/h to Min Prod"
        @click="applyDefaultProdToAll"
      >
        Set all €/h
      </button>
      <span
        v-if="saving"
        class="text-[10px] text-indigo-600"
      >Saving…</span>
    </div>

    <p class="mb-1 text-[10px] font-medium uppercase tracking-wide text-gray-500">Months</p>
    <div class="mb-2 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
      <button
        v-for="m in pickerMonths"
        :key="m"
        type="button"
        class="rounded border px-1.5 py-0.5 text-[10px] tabular-nums"
        :class="selectedSet.has(m)
          ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-900'
          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'"
        @click="toggleMonth(m)"
      >
        {{ formatPlanMonthLabel(m) }}
      </button>
    </div>

    <p
      v-if="loadingPrior"
      class="mb-2 text-[10px] text-amber-700"
    >
      Loading sealed Finance base…
    </p>
    <p
      v-else-if="priorError"
      class="mb-2 text-[10px] text-red-700"
    >
      {{ priorError }}
    </p>

    <div
      v-if="avg.selectedCount > 0"
      class="mb-2 grid grid-cols-2 gap-1 rounded border border-indigo-100 bg-indigo-50/60 px-2 py-1.5 text-[10px] tabular-nums sm:grid-cols-4"
    >
      <div>
        <p class="uppercase text-indigo-400">Avg target €</p>
        <p class="font-semibold text-indigo-950">€{{ formatEur(avg.avgTargetRevenue) }}</p>
      </div>
      <div>
        <p class="uppercase text-indigo-400">Avg €/h</p>
        <p class="font-semibold text-indigo-950">{{ avg.avgProdEurPerHour }}</p>
      </div>
      <div>
        <p class="uppercase text-indigo-400">Hours budget</p>
        <p class="font-semibold text-indigo-950">{{ avg.hoursBudget }}u</p>
      </div>
      <div>
        <p class="uppercase text-indigo-400">Avg growth</p>
        <p class="font-semibold text-indigo-950">{{ avg.avgGrowthPct }}%</p>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto md:max-h-[calc(100vh-22rem)]">
      <table
        v-if="local.months.length"
        class="w-full border-collapse text-[10px] tabular-nums"
      >
        <thead>
          <tr class="text-left text-gray-500">
            <th class="pb-1 font-medium">Month</th>
            <th class="pb-1 font-medium" title="Sealed Finance for that month (LY if unsealed)">Base €</th>
            <th class="pb-1 font-medium">Growth %</th>
            <th class="pb-1 font-medium">Target €</th>
            <th class="pb-1 font-medium">€/h</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in local.months"
            :key="row.month"
            class="border-t border-gray-100"
            :class="row.selected ? 'text-gray-900' : 'text-gray-400'"
          >
            <td class="py-1 pr-1">
              <label class="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  :checked="row.selected"
                  @change="setSelected(row.month, ($event.target as HTMLInputElement).checked)"
                >
                {{ formatPlanMonthLabel(row.month) }}
              </label>
            </td>
            <td class="py-1 pr-1">€{{ formatEur(row.priorRevenue) }}</td>
            <td class="py-1 pr-1">
              <input
                :value="row.growthPct"
                type="number"
                step="0.5"
                class="w-14 rounded border border-gray-200 px-1 py-0.5"
                @change="setGrowth(row.month, Number(($event.target as HTMLInputElement).value))"
              >
            </td>
            <td class="py-1 pr-1">
              <input
                :value="row.targetRevenue"
                type="number"
                step="1000"
                min="0"
                class="w-20 rounded border border-gray-200 px-1 py-0.5"
                @change="setTarget(row.month, Number(($event.target as HTMLInputElement).value))"
              >
            </td>
            <td class="py-1">
              <input
                :value="row.targetProdEurPerHour"
                type="number"
                step="1"
                min="1"
                class="w-14 rounded border border-gray-200 px-1 py-0.5"
                @change="setProd(row.month, Number(($event.target as HTMLInputElement).value))"
              >
            </td>
          </tr>
        </tbody>
      </table>
      <p
        v-else
        class="py-4 text-center text-[10px] text-gray-400"
      >
        Select months above to plan.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffOrgPeriodPlanAside
 * @created: 2026-11-24T16:50:00.000Z
 * @last-modified: 2026-12-01T15:50:00.000Z
 * @description: TeamBuilder aside — month pick + sealed base/growth/prod + cost % bands
 * @last-fix: [2026-12-01] Base € = sealed same-month; refresh wrong LY rows
 * @adr-ref: ADR-016
 */

import type { StaffOrgMonthPlanRow, StaffOrgVenueMonthPlan } from '~/types/staff-org'
import {
  DEFAULT_LABOR_PCT_BAD_MIN,
  DEFAULT_LABOR_PCT_GREAT_MAX,
  DEFAULT_MIN_LABOR_PRODUCTIVITY,
} from '~/utils/staffOrg/locationTargets'
import {
  averageSelectedMonths,
  buildMonthPickerOptions,
  computeTargetFromPrior,
  formatPlanMonthLabel,
  normalizeVenueMonthPlan,
} from '~/utils/staffOrg/monthPlan'

const props = defineProps<{
  locationId: string
  venueLabel: string
  plan: StaffOrgVenueMonthPlan | null
  saving?: boolean
}>()

const emit = defineEmits<{
  'update:plan': [plan: StaffOrgVenueMonthPlan]
}>()

const pickerMonths = buildMonthPickerOptions('2025-01', '2026-12')
const local = ref<StaffOrgVenueMonthPlan>(
  normalizeVenueMonthPlan(props.plan, props.locationId),
)
const loadingPrior = ref(false)
const priorError = ref('')
/** Skip prop→local sync while our own save round-trips. */
const syncLock = ref(false)

const defaultGrowth = computed({
  get: () => local.value.defaultGrowthPct,
  set: (v: number) => {
    pushLocal({
      ...local.value,
      defaultGrowthPct: Number.isFinite(v) ? v : 0,
    })
  },
})

const defaultProd = computed({
  get: () => local.value.defaultProdEurPerHour,
  set: (v: number) => {
    pushLocal({
      ...local.value,
      defaultProdEurPerHour: Math.max(
        1,
        Number.isFinite(v) ? v : DEFAULT_MIN_LABOR_PRODUCTIVITY,
      ),
    })
  },
})

const laborPctGreat = computed({
  get: () => local.value.laborPctGreatMax,
  set: (v: number) => {
    const great = Math.max(1, Number.isFinite(v) ? v : DEFAULT_LABOR_PCT_GREAT_MAX)
    const bad = Math.max(great, local.value.laborPctBadMin)
    pushLocal({
      ...local.value,
      laborPctGreatMax: Math.round(great * 10) / 10,
      laborPctBadMin: Math.round(bad * 10) / 10,
    })
  },
})

const laborPctBad = computed({
  get: () => local.value.laborPctBadMin,
  set: (v: number) => {
    const bad = Math.max(1, Number.isFinite(v) ? v : DEFAULT_LABOR_PCT_BAD_MIN)
    const great = Math.min(local.value.laborPctGreatMax, bad)
    pushLocal({
      ...local.value,
      laborPctGreatMax: Math.round(great * 10) / 10,
      laborPctBadMin: Math.round(bad * 10) / 10,
    })
  },
})

const selectedSet = computed(() => new Set(
  local.value.months.filter((m) => m.selected).map((m) => m.month),
))

const avg = computed(() => averageSelectedMonths(local.value))

watch(
  () => [props.locationId, props.plan] as const,
  async () => {
    if (syncLock.value) return
    local.value = normalizeVenueMonthPlan(props.plan, props.locationId)
    priorError.value = ''
    await refreshBasesFromFinance()
  },
  { deep: true },
)

watch(
  () => props.saving,
  (saving, was) => {
    if (was && !saving) syncLock.value = false
  },
)

onMounted(() => {
  void refreshBasesFromFinance()
})

function formatEur (n: number): string {
  return Math.round(n).toLocaleString('nl-NL')
}

function pushLocal (next: StaffOrgVenueMonthPlan) {
  local.value = next
  syncLock.value = true
  emit('update:plan', next)
}

function applyDefaultGrowthToAll () {
  const g = local.value.defaultGrowthPct
  const months = local.value.months.map((row) => ({
    ...row,
    growthPct: g,
    targetRevenue: computeTargetFromPrior(row.priorRevenue, g),
  }))
  pushLocal({ ...local.value, months })
}

function applyDefaultProdToAll () {
  const prod = local.value.defaultProdEurPerHour
  const months = local.value.months.map((row) => ({
    ...row,
    targetProdEurPerHour: prod,
  }))
  pushLocal({ ...local.value, months })
}

async function fetchPrior (months: string[]): Promise<Record<string, number>> {
  if (!months.length) return {}
  loadingPrior.value = true
  priorError.value = ''
  try {
    const q = months.join(',')
    const res = await $fetch<{
      success: boolean
      data: {
        byLocation: Record<string, Record<string, { priorRevenue: number }>>
      }
    }>('/api/staff-org/prior-revenue', {
      query: { months: q, locationId: props.locationId },
    })
    const loc = res.data?.byLocation?.[props.locationId] ?? {}
    const out: Record<string, number> = {}
    for (const m of months) {
      out[m] = loc[m]?.priorRevenue ?? 0
    }
    return out
  } catch (e) {
    priorError.value = e instanceof Error ? e.message : 'Failed to load sealed base revenue'
    return {}
  } finally {
    loadingPrior.value = false
  }
}

/** Re-seed base € from Finance (fixes LY-wrong rows already saved on the scenario). */
async function refreshBasesFromFinance () {
  const keys = local.value.months.map((m) => m.month)
  if (!keys.length) return
  const map = await fetchPrior(keys)
  let changed = false
  const months = local.value.months.map((row) => {
    const priorRevenue = map[row.month]
    if (priorRevenue == null || priorRevenue === row.priorRevenue) return row
    changed = true
    return {
      ...row,
      priorRevenue,
      targetRevenue: computeTargetFromPrior(priorRevenue, row.growthPct),
    }
  })
  if (changed) pushLocal({ ...local.value, months })
}

async function toggleMonth (month: string) {
  const exists = local.value.months.find((m) => m.month === month)
  if (exists) {
    const months = local.value.months.map((m) =>
      m.month === month ? { ...m, selected: !m.selected } : m,
    )
    // Drop fully deselected rows that were never needed? Keep for re-toggle without refetch.
    pushLocal({ ...local.value, months })
    return
  }
  const priorMap = await fetchPrior([month])
  const priorRevenue = priorMap[month] ?? 0
  const growthPct = local.value.defaultGrowthPct
  const row: StaffOrgMonthPlanRow = {
    month,
    priorRevenue,
    growthPct,
    targetRevenue: computeTargetFromPrior(priorRevenue, growthPct),
    targetProdEurPerHour: local.value.defaultProdEurPerHour || DEFAULT_MIN_LABOR_PRODUCTIVITY,
    selected: true,
  }
  const months = [...local.value.months, row].sort((a, b) => a.month.localeCompare(b.month))
  pushLocal({ ...local.value, months })
}

function setSelected (month: string, selected: boolean) {
  const months = local.value.months.map((m) =>
    m.month === month ? { ...m, selected } : m,
  )
  pushLocal({ ...local.value, months })
}

function setGrowth (month: string, growthPct: number) {
  const g = Number.isFinite(growthPct) ? growthPct : 0
  const months = local.value.months.map((m) => {
    if (m.month !== month) return m
    return {
      ...m,
      growthPct: g,
      targetRevenue: computeTargetFromPrior(m.priorRevenue, g),
    }
  })
  pushLocal({ ...local.value, months })
}

function setTarget (month: string, targetRevenue: number) {
  const months = local.value.months.map((m) =>
    m.month === month
      ? { ...m, targetRevenue: Math.max(0, Number.isFinite(targetRevenue) ? targetRevenue : 0) }
      : m,
  )
  pushLocal({ ...local.value, months })
}

function setProd (month: string, prod: number) {
  const months = local.value.months.map((m) =>
    m.month === month
      ? {
          ...m,
          targetProdEurPerHour: Math.max(
            1,
            Number.isFinite(prod) ? prod : DEFAULT_MIN_LABOR_PRODUCTIVITY,
          ),
        }
      : m,
  )
  pushLocal({ ...local.value, months })
}
</script>
