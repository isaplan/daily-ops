<template>
  <div class="space-y-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm">
    <!-- Period / forecast seed (from Period plan selected months) -->
    <div class="rounded-md border border-indigo-100 bg-indigo-50/50 px-3 py-2">
      <p class="text-[10px] font-semibold uppercase tracking-wide text-indigo-500">
        Roster period
      </p>
      <div class="mt-1 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p class="text-xs text-indigo-700/80">Based on</p>
          <p class="text-sm font-semibold tabular-nums text-indigo-950">
            {{ periodLabel || 'No months selected in Period plan' }}
          </p>
        </div>
        <div v-if="planAvg && planAvg.selectedCount > 0">
          <p class="text-xs text-indigo-700/80">Sealed base (avg)</p>
          <p class="text-sm font-semibold tabular-nums text-indigo-950">
            €{{ formatEur(planAvg.avgPriorRevenue) }}
          </p>
        </div>
        <div v-if="planAvg && planAvg.selectedCount > 0">
          <p class="text-xs text-indigo-700/80">Projected (avg target)</p>
          <p class="text-sm font-semibold tabular-nums text-indigo-950">
            €{{ formatEur(planAvg.avgTargetRevenue) }}
            <span
              v-if="planAvg.avgGrowthPct !== 0"
              class="ml-1 text-xs font-medium text-indigo-700"
            >({{ planAvg.avgGrowthPct > 0 ? '+' : '' }}{{ planAvg.avgGrowthPct }}%)</span>
          </p>
        </div>
        <div v-else-if="productivity && productivity.monthlyRevenue > 0">
          <p class="text-xs text-indigo-700/80">Est. monthly rev</p>
          <p class="text-sm font-semibold tabular-nums text-indigo-950">
            €{{ formatEur(productivity.monthlyRevenue) }}
          </p>
        </div>
      </div>

      <table
        v-if="selectedMonthRows.length"
        class="mt-2 w-full border-collapse text-[11px] tabular-nums"
      >
        <thead>
          <tr class="text-left text-indigo-500">
            <th class="pb-1 pr-3 font-medium">Month</th>
            <th class="pb-1 pr-3 font-medium">Real €</th>
            <th class="pb-1 pr-3 font-medium">% chg</th>
            <th class="pb-1 font-medium">Projected €</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in selectedMonthRows"
            :key="row.month"
            class="border-t border-indigo-100/80 text-indigo-950"
          >
            <td class="py-1 pr-3 font-medium">{{ formatPlanMonthLabel(row.month) }}</td>
            <td class="py-1 pr-3">€{{ formatEur(row.priorRevenue) }}</td>
            <td class="py-1 pr-3">
              {{ row.growthPct > 0 ? '+' : '' }}{{ row.growthPct }}%
            </td>
            <td class="py-1 font-semibold">€{{ formatEur(row.targetRevenue) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2">
      <p class="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
        Labor &amp; headcount
      </p>
      <div class="mt-1 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p class="text-xs text-gray-500">Open hours</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">{{ openHours.toFixed(1) }}u</p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Assigned (FT)</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">{{ assignedHours.toFixed(1) }}u</p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Est. labor</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">€{{ laborCost.toFixed(0) }}</p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Cost FT /w</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">€{{ (laborCostFt ?? 0).toFixed(0) }}</p>
        </div>
        <div v-if="!ftOnly">
          <p class="text-xs text-gray-500">Cost PT /w</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">€{{ (laborCostPt ?? 0).toFixed(0) }}</p>
        </div>
        <div v-if="!ftOnly">
          <p class="text-xs text-gray-500">Cost ZZP /w</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">€{{ (laborCostZzp ?? 0).toFixed(0) }}</p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Headcount</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">{{ headcount }}</p>
        </div>
      </div>
    </div>

    <div
      v-if="productivity"
      class="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2"
    >
      <p class="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
        Revenue &amp; productivity
      </p>
      <div class="mt-1 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p class="text-xs text-gray-500">Est. monthly rev</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">
            €{{ formatEur(productivity.monthlyRevenue) }}
          </p>
        </div>
        <div v-if="productivity.teamMonthlyRevenue !== productivity.monthlyRevenue">
          <p class="text-xs text-gray-500">Team pot / mo</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">
            €{{ formatEur(productivity.teamMonthlyRevenue) }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Weekly (team)</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">
            €{{ formatEur(productivity.teamWeeklyRevenue) }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Min €/h (FT)</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">
            {{ productivity.minLaborProductivity > 0
              ? `€${productivity.minLaborProductivity.toFixed(0)}`
              : '—' }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Hour budget @ min</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900">
            {{ productivity.hourBudget != null ? `${productivity.hourBudget.toFixed(0)}u` : '—' }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-500">Implied €/h (week)</p>
          <p
            class="text-sm font-semibold tabular-nums"
            :class="impliedClass"
          >
            {{ productivity.impliedProductivity != null
              ? `€${productivity.impliedProductivity.toFixed(0)}`
              : '—' }}
          </p>
        </div>
        <div v-if="productivity.daysWithFtHours > 0">
          <p class="text-xs text-gray-500">Days ≥ min €/h</p>
          <p
            class="text-sm font-semibold tabular-nums"
            :class="productivity.daysBelowMinProductivity === 0 ? 'text-emerald-700' : 'text-red-600'"
          >
            {{ productivity.daysWithFtHours - productivity.daysBelowMinProductivity }}/{{ productivity.daysWithFtHours }}
          </p>
        </div>
      </div>

      <div
        v-if="underBudgetHireHours != null"
        class="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950"
      >
        <p class="font-medium">
          To achieve productivity of €{{ productivity.minLaborProductivity.toFixed(0) }}/u,
          hire <span class="tabular-nums">+{{ underBudgetHireHours.toFixed(0) }}u</span> PT/ZZP.
        </p>
        <p
          v-if="productivity.impliedProductivity != null"
          class="mt-0.5 text-xs text-amber-800"
        >
          Implied €{{ productivity.impliedProductivity.toFixed(0) }}/u this week is too high to sustain
          for multiple weeks — add flex hours so FT load drops toward €{{ productivity.minLaborProductivity.toFixed(0) }}/u.
          <span
            v-if="productivity.hoursOverDayBudgets > 0.5"
            class="text-amber-700"
          >
            (Also +{{ productivity.hoursOverDayBudgets.toFixed(0) }}u FT on overloaded days.)
          </span>
        </p>
      </div>
      <div
        v-else-if="productivity.hoursOverBudget != null && (productivity.hoursOverBudget ?? 0) > 0.5"
        class="mt-2 text-sm font-medium text-red-600"
      >
        +{{ productivity.hoursOverDayBudgets.toFixed(0) }}u over day budgets
        <span class="font-normal text-gray-600">
          (FT hours above Mon–Sun rev mix @ min €/h)
        </span>
      </div>
      <div
        v-else-if="productivity.hourBudget != null && productivity.minLaborProductivity > 0"
        class="mt-2 text-sm font-medium text-emerald-700"
      >
        On hour budget @ min €{{ productivity.minLaborProductivity.toFixed(0) }}/u
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffOrgMetricsBar
 * @created: 2026-07-22T18:00:00.000Z
 * @last-modified: 2026-12-01T16:50:00.000Z
 * @description: Metrics strip — period seed + labor + productivity guidance
 * @last-fix: [2026-12-01] Per-month real / % / projected under period
 * @adr-ref: ADR-016
 */

import type { StaffOrgVenueMonthPlan } from '~/types/staff-org'
import type { StaffOrgProductivityView } from '~/utils/staffOrg/productivity'
import {
  averageSelectedMonths,
  formatPlanMonthLabel,
} from '~/utils/staffOrg/monthPlan'

const props = defineProps<{
  openHours: number
  assignedHours: number
  laborCost: number
  laborCostFt?: number
  laborCostPt?: number
  laborCostZzp?: number
  headcount: number
  productivity?: StaffOrgProductivityView | null
  /** Hide flex cost buckets; Est. labor = FT only. */
  ftOnly?: boolean
  /** Period plan for this venue — selected months define roster period. */
  monthPlan?: StaffOrgVenueMonthPlan | null
}>()

function formatEur (n: number): string {
  return Math.round(n).toLocaleString('nl-NL')
}

function formatPlanPeriodLabel (months: string[]): string {
  const sorted = [...months].filter(Boolean).sort()
  if (!sorted.length) return ''
  if (sorted.length === 1) return formatPlanMonthLabel(sorted[0]!)
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const y1 = first.slice(0, 4)
  const y2 = last.slice(0, 4)
  if (y1 === y2) {
    const m1 = formatPlanMonthLabel(first).replace(` ${y1}`, '')
    const m2 = formatPlanMonthLabel(last).replace(` ${y2}`, '')
    return `${m1}–${m2} ${y1}`
  }
  return `${formatPlanMonthLabel(first)} – ${formatPlanMonthLabel(last)}`
}

const planAvg = computed(() => {
  if (!props.monthPlan) return null
  return averageSelectedMonths(props.monthPlan)
})

const selectedMonthRows = computed(() =>
  (props.monthPlan?.months ?? [])
    .filter((m) => m.selected)
    .slice()
    .sort((a, b) => a.month.localeCompare(b.month)),
)

const periodLabel = computed(() =>
  formatPlanPeriodLabel(selectedMonthRows.value.map((m) => m.month)),
)

/** Hours of PT/ZZP still needed so week FT plan hits min €/h. */
const underBudgetHireHours = computed(() => {
  const p = props.productivity
  if (!p || p.minLaborProductivity <= 0) return null
  const hire = p.hoursToMinProductivity
  if (hire != null && hire > 0.5) return hire
  if (p.hoursOverBudget != null && p.hoursOverBudget < -0.5) {
    return Math.abs(p.hoursOverBudget)
  }
  return null
})

const impliedClass = computed(() => {
  const p = props.productivity
  if (!p || p.impliedProductivity == null || p.minLaborProductivity <= 0) return 'text-gray-900'
  if (p.impliedProductivity < p.minLaborProductivity) return 'text-red-600'
  if (underBudgetHireHours.value != null) return 'text-amber-700'
  return 'text-emerald-700'
})
</script>
