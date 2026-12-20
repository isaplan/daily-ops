<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1 rounded-md bg-gray-100 p-0.5">
        <button
          type="button"
          class="rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide"
          :class="planScope === 'all'
            ? 'bg-white text-gray-900 shadow-sm'
            : 'text-gray-600 hover:text-gray-900'"
          @click="planScope = 'all'"
        >
          All
        </button>
        <button
          type="button"
          class="rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide"
          :class="planScope === 'ft'
            ? 'bg-white text-gray-900 shadow-sm'
            : 'text-gray-600 hover:text-gray-900'"
          @click="planScope = 'ft'"
        >
          FT only
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          icon="i-lucide-image"
          :loading="exportingKind === 'png'"
          :disabled="exportingKind != null"
          @click="exportPng"
        >
          Download PNG
        </UButton>
        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          icon="i-lucide-file-down"
          :loading="exportingKind === 'pdf'"
          :disabled="exportingKind != null"
          @click="exportPdf"
        >
          Download PDF
        </UButton>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div
        ref="pdfRoot"
        class="min-w-0 space-y-4"
      >
        <div class="staff-org-print-metrics">
          <StaffOrgMetricsBar
            :open-hours="summary.openHours"
            :assigned-hours="summary.assignedHours"
            :labor-cost="summary.laborCost"
            :labor-cost-ft="summary.laborCostFt"
            :labor-cost-pt="summary.laborCostPt"
            :labor-cost-zzp="summary.laborCostZzp"
            :headcount="summary.headcount"
            :productivity="productivity"
            :ft-only="planScope === 'ft'"
            :month-plan="venueMonthPlan"
          />
        </div>

        <div class="staff-org-print-board overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table class="w-full min-w-[72rem] table-fixed border-collapse text-sm">
            <colgroup>
              <col class="w-[8.5rem]">
              <col
                v-for="d in dayLabels"
                :key="`col-${d}`"
              >
            </colgroup>
            <thead>
              <tr class="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <th class="px-3 py-2 font-medium">
                  Team
                </th>
                <th
                  v-for="d in dayLabels"
                  :key="d"
                  class="px-2 py-2 font-medium"
                >
                  {{ d }}
                </th>
              </tr>
              <tr class="border-b border-gray-100 bg-gray-50/80 text-[10px] text-gray-600">
                <th class="px-3 py-1.5 align-top font-medium text-gray-500">
                  <div class="space-y-0.5 tabular-nums">
                    <p class="uppercase tracking-wide text-gray-400">Week plan</p>
                    <p>
                      Rev.Est €{{ formatEur(weekPlan.estRevenue) }}
                    </p>
                    <p :class="weekPlan.prodBelowMin ? 'font-semibold text-red-600' : 'text-gray-600'">
                      Prod/hr
                      <template v-if="weekPlan.productivityPerHour != null">
                        €{{ formatEur(weekPlan.productivityPerHour) }}/u
                      </template>
                      <template v-else>—</template>
                    </p>
                    <p :class="weekPlan.laborCostPctClass">
                      Cost €{{ formatEur(weekPlan.laborCostTotal) }}
                      <template v-if="weekPlan.laborCostPct != null">
                        · {{ weekPlan.laborCostPct.toFixed(1) }}%
                      </template>
                    </p>
                    <p>
                      FT {{ weekPlan.ftHours.toFixed(1) }}u
                      <span class="text-gray-500">· €{{ formatEur(weekPlan.laborCostFt) }}</span>
                    </p>
                    <template v-if="planScope === 'all'">
                      <p>
                        PT {{ weekPlan.ptHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(weekPlan.laborCostPt) }}</span>
                      </p>
                      <p>
                        Afwas {{ weekPlan.afwasHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(weekPlan.laborCostAfwas) }}</span>
                      </p>
                      <p>
                        ZZP {{ weekPlan.zzpHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(weekPlan.laborCostZzp) }}</span>
                      </p>
                    </template>
                  </div>
                </th>
                <th
                  v-for="weekday in weekdays"
                  :key="`plan-${weekday}`"
                  class="px-1.5 py-1.5 align-top"
                >
                  <div class="space-y-0.5 tabular-nums">
                    <p>
                      Rev.Est €{{ formatEur(dayPlan(weekday).estRevenue) }}
                      <span class="text-gray-400">({{ (dayPlan(weekday).share * 100).toFixed(0) }}%)</span>
                    </p>
                    <p :class="dayPlan(weekday).prodBelowMin ? 'font-semibold text-red-600' : 'text-gray-600'">
                      Prod/hr
                      <template v-if="dayPlan(weekday).productivityPerHour != null">
                        €{{ formatEur(dayPlan(weekday).productivityPerHour!) }}/u
                      </template>
                      <template v-else>—</template>
                    </p>
                    <p :class="dayPlan(weekday).laborCostPctClass">
                      Cost €{{ formatEur(dayPlan(weekday).laborCostTotal) }}
                      <template v-if="dayPlan(weekday).laborCostPct != null">
                        · {{ dayPlan(weekday).laborCostPct!.toFixed(1) }}%
                      </template>
                    </p>
                    <p>
                      FT {{ dayPlan(weekday).ftHours.toFixed(1) }}u
                      <span class="text-gray-500">· €{{ formatEur(dayPlan(weekday).laborCostFt) }}</span>
                    </p>
                    <template v-if="planScope === 'all'">
                      <p>
                        PT {{ dayPlan(weekday).ptHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(dayPlan(weekday).laborCostPt) }}</span>
                      </p>
                      <p>
                        Afwas {{ dayPlan(weekday).afwasHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(dayPlan(weekday).laborCostAfwas) }}</span>
                      </p>
                      <p>
                        ZZP {{ dayPlan(weekday).zzpHours.toFixed(1) }}u
                        <span class="text-gray-500">· €{{ formatEur(dayPlan(weekday).laborCostZzp) }}</span>
                      </p>
                    </template>
                    <p
                      v-if="dayPlan(weekday).leftoverHours > 0.2"
                      class="text-amber-700"
                    >
                      Gap {{ dayPlan(weekday).leftoverHours.toFixed(1) }}u
                    </p>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="teamRow in boardTeams"
                :key="teamRow.id"
                class="border-b border-gray-100 align-top"
              >
                <td class="px-3 py-2 text-xs font-semibold text-gray-700">
                  {{ teamRow.label }}
                </td>
                <td
                  v-for="weekday in weekdays"
                  :key="`${teamRow.id}-${weekday}`"
                  class="px-1.5 py-1.5"
                >
                  <StaffOrgSlotCell
                    :location-id="locationId"
                    :team="teamRow.id"
                    :weekday="weekday"
                    :slot="defaultSlotFor(teamRow.id, weekday)"
                    :members="membersInCell(teamRow.id, weekday)"
                    :open-hours="cellMeta(teamRow.id, weekday).openHours"
                    :headcount="cellMeta(teamRow.id, weekday).headcount"
                    :min-staff="cellMeta(teamRow.id, weekday).minStaff"
                    :max-staff="cellMeta(teamRow.id, weekday).maxStaff"
                    :under-min="cellMeta(teamRow.id, weekday).underMin"
                    :over-max="cellMeta(teamRow.id, weekday).overMax"
                    @drop="(payload) => onDrop(payload, teamRow.id, weekday)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <aside class="space-y-3">
        <div class="rounded-lg border border-gray-200 bg-white p-3">
          <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Active roster
          </h3>
          <div class="mb-2 flex gap-0.5 rounded-md bg-gray-100 p-0.5">
            <button
              v-for="tab in rosterTabs"
              :key="tab.id"
              type="button"
              class="flex-1 rounded px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide"
              :class="rosterTab === tab.id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'"
              @click="rosterTab = tab.id"
            >
              {{ tab.label }}
              <span class="tabular-nums text-gray-400">({{ tab.count }})</span>
            </button>
          </div>
          <p class="mb-2 text-[10px] text-gray-500">
            {{ rosterTabHint }}
          </p>
          <label
            v-if="rosterTab === 'ft'"
            class="mb-2 flex items-center gap-2 text-xs text-gray-600"
          >
            <input
              v-model="hideFullyScheduled"
              type="checkbox"
              class="rounded border-gray-300"
            >
            Hide fully scheduled
          </label>

          <div
            class="flex max-h-[20rem] flex-col gap-2 overflow-y-auto rounded-md border border-dashed border-gray-300 p-2"
            @dragover.prevent
            @drop.prevent="onDropUnassign"
          >
            <template v-if="rosterTab === 'zzp'">
              <StaffOrgStaffCard
                :member="needMember('zzp')"
                compact
                placeholder
                hide-wage
              />
              <div
                v-if="zzpRoster.length"
                class="flex flex-col gap-1.5"
              >
                <StaffOrgStaffCard
                  v-for="m in zzpRoster"
                  :key="`z-${m.memberId}`"
                  :member="m"
                  compact
                  editable-desired-days
                  :placed-days="daysPlaced(m.memberId)"
                  @update:desired-days="onDesiredDays"
                />
              </div>
              <p
                v-else
                class="text-[10px] text-gray-400"
              >
                No named ZZP — use Need ZZP (TBD) above.
              </p>
            </template>

            <template v-else-if="rosterTab === 'pt'">
              <StaffOrgStaffCard
                :member="needMember('pt')"
                compact
                placeholder
                hide-wage
              />
              <div
                v-if="ptFlexRoster.length"
                class="flex flex-col gap-1.5"
              >
                <StaffOrgStaffCard
                  v-for="m in ptFlexRoster"
                  :key="`pt-${m.memberId}`"
                  :member="m"
                  compact
                  editable-desired-days
                  editable-desired-hours
                  :placed-days="daysPlaced(m.memberId)"
                  @update:desired-days="onDesiredDays"
                  @update:desired-hours="onDesiredHours"
                />
              </div>
              <p
                v-else
                class="text-[10px] text-gray-400"
              >
                No named PT — use Need PT (TBD) above.
              </p>
            </template>

            <template v-else>
              <StaffOrgStaffCard
                :member="needMember('ft')"
                compact
                placeholder
                hide-wage
              />
              <div v-if="unassignedRoster.length">
                <p class="mb-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                  Not on board ({{ unassignedRoster.length }})
                </p>
                <div class="flex flex-col gap-1.5">
                  <StaffOrgStaffCard
                    v-for="m in unassignedRoster"
                    :key="`u-${m.memberId}`"
                    :member="m"
                    compact
                    editable-desired-days
                    :placed-days="0"
                    @update:desired-days="onDesiredDays"
                    @update:management-hours="onManagementHours"
                  />
                </div>
              </div>
              <div v-if="partialRoster.length">
                <p class="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                  On board — add days ({{ partialRoster.length }})
                </p>
                <div class="flex flex-col gap-1.5">
                  <StaffOrgStaffCard
                    v-for="m in partialRoster"
                    :key="`p-${m.memberId}`"
                    :member="m"
                    compact
                    editable-desired-days
                    :placed-days="daysPlaced(m.memberId)"
                    @update:desired-days="onDesiredDays"
                    @update:management-hours="onManagementHours"
                  />
                </div>
              </div>
              <div v-if="fullRoster.length && !hideFullyScheduled">
                <p class="mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                  Fully scheduled ({{ fullRoster.length }})
                </p>
                <div class="flex flex-col gap-1.5 opacity-60">
                  <StaffOrgStaffCard
                    v-for="m in fullRoster"
                    :key="`f-${m.memberId}`"
                    :member="m"
                    compact
                    editable-desired-days
                    :placed-days="daysPlaced(m.memberId)"
                    @update:desired-days="onDesiredDays"
                    @update:management-hours="onManagementHours"
                  />
                </div>
              </div>
              <p
                v-if="!unassignedRoster.length && !partialRoster.length && (!fullRoster.length || hideFullyScheduled)"
                class="text-[10px] text-gray-400"
              >
                No named FT — use Need FT (TBD) above.
              </p>
            </template>
          </div>
        </div>
      </aside>
    </div>

    <div
      class="rounded-lg border border-dashed border-red-200 bg-red-50/40 p-3"
      @dragover.prevent="onInactiveDragOver"
      @drop.prevent="onDropInactive"
    >
      <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-red-800">
        Not active ({{ inactiveMembers.length }})
      </h3>
      <p class="mb-2 text-[10px] text-red-700/80">
        Leaving / long sick — cleared from board. Hide = never show again in this scenario.
      </p>
      <div class="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div
          v-for="m in inactiveMembers"
          :key="`i-${m.memberId}`"
          class="flex items-center gap-1 rounded border border-red-100 bg-white/80 px-1.5 py-1"
        >
          <StaffOrgStaffCard
            :member="m"
            compact
            class="min-w-0 flex-1"
          />
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-[10px] font-medium text-red-800 hover:bg-red-100"
            title="Back to active roster"
            @click="reactivateMember(m.memberId)"
          >
            Restore
          </button>
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-1 text-[10px] font-medium text-gray-600 hover:bg-gray-100"
            title="Hide permanently — will never work here again"
            @click="hideMember(m.memberId)"
          >
            Hide
          </button>
        </div>
        <p
          v-if="!inactiveMembers.length"
          class="col-span-full text-[10px] text-red-600/70"
        >
          Drop staff here to deactivate.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffOrgBoard
 * @created: 2026-07-22T18:00:00.000Z
 * @last-modified: 2026-12-01T16:50:00.000Z
 * @description: Team × Mon–Sun board — Afwas/Keuken/Bar/Bediening rows
 * @last-fix: [2026-12-01] PNG page = PDF margins + same JPEG frame
 * @adr-ref: ADR-016
 */

import type {
  StaffOrgAssignment,
  StaffOrgCellMetrics,
  StaffOrgLocationDayPhases,
  StaffOrgLocationTargets,
  StaffOrgPlacement,
  StaffOrgRosterMember,
  StaffOrgSlot,
  StaffOrgSlotHours,
  StaffOrgTeam,
  StaffOrgVenueMonthPlan,
  StaffOrgWeekday,
} from '~/types/staff-org'
import { applyPlannerDayNameDefaults, rebalanceContractHours, suggestedDaysForMember } from '~/utils/staffOrg/contractHours'
import { phaseDayTotalFor } from '~/utils/staffOrg/dayPhases'
import { buildProductivityView, weeklyRevenueFromMonthly } from '~/utils/staffOrg/productivity'
import {
  DEFAULT_LABOR_PCT_BAD_MIN,
  DEFAULT_LABOR_PCT_GREAT_MAX,
} from '~/utils/staffOrg/locationTargets'
import { classifyStaffContractType } from '~/utils/dailyOpsStaffContractBuckets'
import { isContractFtMember } from '~/utils/staffOrg/contractLabor'
import {
  createNeedInstanceId,
  isNeedInstanceId,
  isNeedMemberId,
  isNeedTemplateId,
  needBucketFromMemberId,
  needTemplateId,
  syntheticNeedMember,
  type StaffOrgNeedBucket,
} from '~/utils/staffOrg/rosterPlaceholders'

export type StaffOrgWeekdayShareRow = {
  weekday: StaffOrgWeekday
  share: number
}

const props = defineProps<{
  locationId: string
  roster: StaffOrgRosterMember[]
  /** Full scenario roster for FT productivity (board roster is filtered). */
  fullRoster?: StaffOrgRosterMember[]
  orgAssignments?: StaffOrgAssignment[]
  placements: StaffOrgPlacement[]
  metrics: StaffOrgCellMetrics[]
  slotHours: StaffOrgSlotHours[]
  /** Hours planning — Afwas available/needed u/day from kind=afwas. */
  dayPhases?: StaffOrgLocationDayPhases[]
  locationTargets: StaffOrgLocationTargets[]
  inactiveMemberIds: string[]
  /** Permanently hidden — excluded from Not active list. */
  hiddenMemberIds?: string[]
  weekdayShares?: StaffOrgWeekdayShareRow[]
  /** Period plans — metrics bar shows selected months as roster period. */
  monthPlans?: StaffOrgVenueMonthPlan[]
  /** PDF header — scenario name */
  printTitle?: string
  /** PDF header — venue short label */
  locationLabel?: string
}>()

const venueMonthPlan = computed(() =>
  (props.monthPlans ?? []).find((p) => p.locationId === props.locationId) ?? null,
)

const pdfRoot = ref<HTMLElement | null>(null)
const exportingKind = ref<'pdf' | 'png' | null>(null)
/** Day/week plan + metrics: all labor buckets vs FT contract only. */
const planScope = ref<'all' | 'ft'>('all')
const toast = useToast()

/** Min width so Ma–Zo columns fit without horizontal scroll. */
const PDF_EXPORT_MIN_WIDTH_PX = 1500

const pdfHeading = computed(() => {
  const parts = [props.printTitle?.trim(), props.locationLabel?.trim()].filter(Boolean)
  const base = parts.length ? parts.join(' · ') : 'Staff Org roster'
  return planScope.value === 'ft' ? `${base} · FT only` : base
})

function safePdfFilename (label: string): string {
  const base = label.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'staff_org'
  return `${base}_roster`
}

type RosterCapture = {
  dataUrl: string
  widthPx: number
  heightPx: number
  cleanup: () => void
}

/** Snapshot metrics + board (period / labor / rev cards included via pdfRoot). */
async function captureRosterImage (format: 'jpeg' | 'png'): Promise<RosterCapture> {
  const root = pdfRoot.value
  if (!root) throw new Error('Roster root missing.')

  await nextTick()
  await new Promise<void>((r) => requestAnimationFrame(() => r()))

  const heading = document.createElement('h1')
  heading.dataset.pdfTempHeading = '1'
  heading.style.cssText = 'margin:0 0 12px;font-size:20px;font-weight:700;color:#111827;font-family:system-ui,sans-serif'
  heading.textContent = pdfHeading.value
  root.insertBefore(heading, root.firstChild)

  const prevWidth = root.style.width
  const prevMinWidth = root.style.minWidth
  const prevMaxWidth = root.style.maxWidth
  const prevOverflow = root.style.overflow

  const expandBackups: Array<{
    el: HTMLElement
    maxHeight: string
    overflow: string
    overflowX: string
    overflowY: string
  }> = []
  for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
    const cs = getComputedStyle(el)
    const needsExpand =
      cs.maxHeight !== 'none'
      || cs.overflow !== 'visible'
      || cs.overflowX !== 'visible'
      || cs.overflowY !== 'visible'
    if (!needsExpand) continue
    expandBackups.push({
      el,
      maxHeight: el.style.maxHeight,
      overflow: el.style.overflow,
      overflowX: el.style.overflowX,
      overflowY: el.style.overflowY,
    })
    el.style.maxHeight = 'none'
    el.style.overflow = 'visible'
    el.style.overflowX = 'visible'
    el.style.overflowY = 'visible'
  }

  root.style.minWidth = `${PDF_EXPORT_MIN_WIDTH_PX}px`
  root.style.maxWidth = 'none'
  root.style.width = `${PDF_EXPORT_MIN_WIDTH_PX}px`
  root.style.overflow = 'visible'

  await nextTick()
  await new Promise<void>((r) => requestAnimationFrame(() => r()))

  const board = root.querySelector<HTMLElement>('.staff-org-print-board')
  const table = root.querySelector<HTMLElement>('.staff-org-print-board table')
  const widthPx = Math.ceil(Math.max(
    PDF_EXPORT_MIN_WIDTH_PX,
    root.scrollWidth,
    board?.scrollWidth ?? 0,
    table?.scrollWidth ?? 0,
  )) + 8
  root.style.width = `${widthPx}px`
  root.style.minWidth = `${widthPx}px`

  await nextTick()
  await new Promise<void>((r) => requestAnimationFrame(() => r()))

  const heightPx = Math.ceil(Math.max(root.scrollHeight, root.offsetHeight))
  if (heightPx < 40) {
    throw new Error('Export content height is empty — wait for the page to finish loading.')
  }

  // Always rasterize with toJpeg — same path as the working PDF export.
  // Separate toPng() often differs (CSS/canvas); PNG = convert that JPEG.
  const { toJpeg } = await import('html-to-image')
  const jpegUrl = await toJpeg(root, {
    quality: 0.98,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    width: widthPx,
    height: heightPx,
    style: {
      transform: 'none',
      margin: '0',
      width: `${widthPx}px`,
      maxWidth: `${widthPx}px`,
      overflow: 'visible',
    },
  })
  const dataUrl = format === 'png'
    ? await jpegToPdfLikePng(jpegUrl, widthPx, heightPx, 2)
    : jpegUrl

  const cleanup = () => {
    for (const b of expandBackups) {
      b.el.style.maxHeight = b.maxHeight
      b.el.style.overflow = b.overflow
      b.el.style.overflowX = b.overflowX
      b.el.style.overflowY = b.overflowY
    }
    root.querySelectorAll('[data-pdf-temp-heading]').forEach((el) => el.remove())
    root.style.width = prevWidth
    root.style.minWidth = prevMinWidth
    root.style.maxWidth = prevMaxWidth
    root.style.overflow = prevOverflow
  }

  return { dataUrl, widthPx, heightPx, cleanup }
}

/**
 * Compose PNG like the PDF page: same JPEG content box + 8mm white margins
 * and a light frame so borders/widths match the PDF export.
 */
function jpegToPdfLikePng (
  jpegDataUrl: string,
  widthCssPx: number,
  heightCssPx: number,
  pixelRatio: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        const marginCssPx = 8 * (96 / 25.4) // same 8mm as jsPDF margin
        const margin = Math.round(marginCssPx * pixelRatio)
        const contentW = Math.round(widthCssPx * pixelRatio)
        const contentH = Math.round(heightCssPx * pixelRatio)
        const canvas = document.createElement('canvas')
        canvas.width = contentW + margin * 2
        canvas.height = contentH + margin * 2
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas unavailable for PNG export'))
          return
        }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        // Force draw into the same content box PDF uses (fixes width drift)
        ctx.drawImage(img, margin, margin, contentW, contentH)
        ctx.strokeStyle = '#e5e7eb'
        ctx.lineWidth = Math.max(1, Math.round(pixelRatio))
        ctx.strokeRect(
          margin + ctx.lineWidth / 2,
          margin + ctx.lineWidth / 2,
          contentW - ctx.lineWidth,
          contentH - ctx.lineWidth,
        )
        resolve(canvas.toDataURL('image/png'))
      } catch (e) {
        reject(e instanceof Error ? e : new Error('PNG export failed'))
      }
    }
    img.onerror = () => reject(new Error('PNG export failed to load capture frame'))
    img.src = jpegDataUrl
  })
}

function downloadDataUrl (dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

async function exportPdf (): Promise<void> {
  if (!pdfRoot.value || exportingKind.value || !import.meta.client) return
  toast.add({
    title: planScope.value === 'ft' ? 'Creating FT-only PDF.' : 'Creating your PDF.',
    icon: 'i-lucide-file-down',
    color: 'primary',
    duration: 4000,
  })
  exportingKind.value = 'pdf'
  let cleanup: (() => void) | null = null
  try {
    const shot = await captureRosterImage('jpeg')
    cleanup = shot.cleanup
    const { jsPDF } = await import('jspdf')
    const marginMm = 8
    const pxToMm = (px: number) => (px * 25.4) / 96
    const contentW = pxToMm(shot.widthPx)
    const contentH = pxToMm(shot.heightPx)
    const pageW = contentW + marginMm * 2
    const pageH = contentH + marginMm * 2
    const pdf = new jsPDF({
      orientation: pageW >= pageH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageW, pageH],
      compress: true,
    })
    pdf.addImage(shot.dataUrl, 'JPEG', marginMm, marginMm, contentW, contentH)
    pdf.save(`${safePdfFilename(pdfHeading.value)}.pdf`)
    toast.add({
      title: 'PDF downloaded.',
      icon: 'i-lucide-check',
      color: 'success',
      duration: 3000,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    toast.add({
      title: 'PDF failed.',
      description: msg,
      icon: 'i-lucide-alert-circle',
      color: 'error',
      duration: 8000,
    })
  } finally {
    cleanup?.()
    exportingKind.value = null
  }
}

async function exportPng (): Promise<void> {
  if (!pdfRoot.value || exportingKind.value || !import.meta.client) return
  toast.add({
    title: planScope.value === 'ft' ? 'Creating FT-only PNG.' : 'Creating your PNG.',
    icon: 'i-lucide-image',
    color: 'primary',
    duration: 4000,
  })
  exportingKind.value = 'png'
  let cleanup: (() => void) | null = null
  try {
    const shot = await captureRosterImage('png')
    cleanup = shot.cleanup
    downloadDataUrl(shot.dataUrl, `${safePdfFilename(pdfHeading.value)}.png`)
    toast.add({
      title: 'PNG downloaded.',
      icon: 'i-lucide-check',
      color: 'success',
      duration: 3000,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    toast.add({
      title: 'PNG failed.',
      description: msg,
      icon: 'i-lucide-alert-circle',
      color: 'error',
      duration: 8000,
    })
  } finally {
    cleanup?.()
    exportingKind.value = null
  }
}

const emit = defineEmits<{
  'update:placements': [placements: StaffOrgPlacement[]]
  'update:inactive': [inactiveMemberIds: string[]]
  'update:hidden': [hiddenMemberIds: string[]]
  'update:desiredDays': [memberId: string, days: number | null]
  'update:desiredHours': [memberId: string, hours: number | null]
  'update:managementHours': [memberId: string, hours: number | null]
}>()

const dayLabels = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo']
const weekdays = [0, 1, 2, 3, 4, 5, 6] as StaffOrgWeekday[]
const boardTeams: Array<{ id: StaffOrgTeam; label: string }> = [
  { id: 'afwas', label: 'Afwas' },
  { id: 'keuken', label: 'Keuken' },
  { id: 'bar', label: 'Bar' },
  { id: 'bediening', label: 'Bediening' },
]
const hideFullyScheduled = ref(true)
type RosterTabId = 'ft' | 'pt' | 'zzp'
const rosterTab = ref<RosterTabId>('zzp')

const enrichedRoster = computed(() => applyPlannerDayNameDefaults(props.roster))
const rosterById = computed(() => new Map(enrichedRoster.value.map((m) => [m.memberId, m])))

const inactiveSet = computed(() => new Set(props.inactiveMemberIds))
const hiddenSet = computed(() => new Set(props.hiddenMemberIds ?? []))

const boardPlacements = computed(() =>
  props.placements.filter(
    (p) => p.locationId === props.locationId && !inactiveSet.value.has(p.memberId),
  ),
)

const daysPlacedByMember = computed(() => {
  const map = new Map<string, Set<number>>()
  for (const p of props.placements) {
    if (inactiveSet.value.has(p.memberId)) continue
    const set = map.get(p.memberId) ?? new Set()
    set.add(p.weekday)
    map.set(p.memberId, set)
  }
  return map
})

function daysPlaced (memberId: string): number {
  return daysPlacedByMember.value.get(memberId)?.size ?? 0
}

const activeRoster = computed(() =>
  [...enrichedRoster.value]
    .filter((m) => !inactiveSet.value.has(m.memberId) && !hiddenSet.value.has(m.memberId))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

const inactiveMembers = computed(() =>
  enrichedRoster.value
    .filter((m) => inactiveSet.value.has(m.memberId) && !hiddenSet.value.has(m.memberId))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

const zzpRoster = computed(() =>
  activeRoster.value
    .filter((m) => classifyStaffContractType(m.contractType) === 'zzp')
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

/** PT flex — always listed; drop onto many days to fill gaps (like ZZP). */
const ptFlexRoster = computed(() =>
  activeRoster.value
    .filter((m) => isPtFlexMember(m.memberId))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

const fixedRoster = computed(() =>
  activeRoster.value.filter(
    (m) =>
      classifyStaffContractType(m.contractType) !== 'zzp'
      && !isPtFlexMember(m.memberId),
  ),
)

const unassignedRoster = computed(() =>
  fixedRoster.value.filter((m) => daysPlaced(m.memberId) === 0),
)

const partialRoster = computed(() =>
  fixedRoster.value.filter((m) => {
    const d = daysPlaced(m.memberId)
    if (d <= 0) return false
    const suggested = suggestedDaysForMember(m) ?? 5
    return d < suggested
  }),
)

const fullRoster = computed(() =>
  fixedRoster.value.filter((m) => {
    const d = daysPlaced(m.memberId)
    if (d <= 0) return false
    const suggested = suggestedDaysForMember(m) ?? 5
    return d >= suggested
  }),
)

const rosterTabs = computed(() => [
  { id: 'ft' as const, label: 'FT', count: fixedRoster.value.length },
  { id: 'pt' as const, label: 'PT', count: ptFlexRoster.value.length },
  { id: 'zzp' as const, label: 'ZZP', count: zzpRoster.value.length },
])

const rosterTabHint = computed(() => {
  if (rosterTab.value === 'zzp') {
    return 'Need ZZP (TBD) = unknown person. Named ZZP stay in list — drop onto each day.'
  }
  if (rosterTab.value === 'pt') {
    return 'Need PT (TBD) = unknown person. Named PT stay in list — drop onto many days.'
  }
  return 'Need FT (TBD) = unknown person. Named FT: drop onto each day until day target, then leaves Active roster.'
})

function slotHoursFor (team: StaffOrgTeam, weekday: StaffOrgWeekday, slot: StaffOrgSlot) {
  return props.slotHours.find(
    (x) =>
      x.locationId === props.locationId
      && x.team === team
      && x.weekday === weekday
      && x.slot === slot,
  )
}

/** Prefer day when open; otherwise evening. */
function defaultSlotFor (team: StaffOrgTeam, weekday: StaffOrgWeekday): StaffOrgSlot {
  const dayH = slotHoursFor(team, weekday, 'day')?.openHours
  if (dayH != null && dayH > 0) return 'day'
  const eveH = slotHoursFor(team, weekday, 'evening')?.openHours
  if (eveH != null && eveH > 0) return 'evening'
  return 'day'
}

function needMember (bucket: StaffOrgNeedBucket) {
  return syntheticNeedMember(needTemplateId(bucket))!
}

function resolveMember (memberId: string) {
  return rosterById.value.get(memberId) ?? syntheticNeedMember(memberId)
}

function hasDayLocationConflict (memberId: string, weekday: StaffOrgWeekday): boolean {
  if (isNeedMemberId(memberId)) return false
  return props.placements.some(
    (p) =>
      p.memberId === memberId
      && p.weekday === weekday
      && p.locationId !== props.locationId,
  )
}

function isFtForPlanScope (
  memberId: string,
  team: StaffOrgTeam,
  member: StaffOrgRosterMember | null | undefined,
): boolean {
  if (team === 'afwas') return false
  if (isNeedMemberId(memberId)) return needBucketFromMemberId(memberId) === 'ft'
  if (!member) return false
  const role = (props.orgAssignments ?? []).find(
    (a) =>
      a.memberId === memberId
      && a.locationId === props.locationId
      && a.team === team,
  )?.role
  return isContractFtMember(member, role)
}

function membersInCell (team: StaffOrgTeam, weekday: StaffOrgWeekday) {
  const seen = new Set<string>()
  const out: Array<{
    member: StaffOrgRosterMember
    hours?: number
    placedDays: number
    slot: StaffOrgSlot
    dayConflict: boolean
    placeholder: boolean
  }> = []
  const ftOnly = planScope.value === 'ft'
  for (const p of boardPlacements.value) {
    if (p.team !== team || p.weekday !== weekday) continue
    if (seen.has(p.memberId)) continue
    seen.add(p.memberId)
    const member = resolveMember(p.memberId)
    if (!member) continue
    if (ftOnly && !isFtForPlanScope(p.memberId, team, member)) continue
    const stamped = typeof p.hours === 'number' && Number.isFinite(p.hours) && p.hours > 0
      ? p.hours
      : null
    // Afwas needed u/day = Hours AFWAS block (Start+Open+Clean) — SSOT over stamped.
    const afwasHours = team === 'afwas'
      ? phaseDayTotalFor(props.dayPhases ?? [], props.locationId, 'afwas', weekday)
      : null
    out.push({
      member,
      hours: team === 'afwas' ? afwasHours : (stamped ?? p.hours),
      placedDays: daysPlaced(p.memberId),
      slot: p.slot,
      dayConflict: hasDayLocationConflict(p.memberId, weekday),
      placeholder: isNeedMemberId(p.memberId),
    })
  }
  return out
}

function cellMeta (team: StaffOrgTeam, weekday: StaffOrgWeekday) {
  const dayM = props.metrics.find(
    (x) =>
      x.locationId === props.locationId
      && x.team === team
      && x.weekday === weekday
      && x.slot === 'day',
  )
  const eveM = props.metrics.find(
    (x) =>
      x.locationId === props.locationId
      && x.team === team
      && x.weekday === weekday
      && x.slot === 'evening',
  )
  // Afwas available = Hours tab AFWAS block (Start+Open+Clean) for that weekday.
  const openHours = team === 'afwas'
    ? phaseDayTotalFor(props.dayPhases ?? [], props.locationId, 'afwas', weekday)
    : (() => {
        const dayH = dayM?.openHours ?? slotHoursFor(team, weekday, 'day')?.openHours ?? null
        const eveH = eveM?.openHours ?? slotHoursFor(team, weekday, 'evening')?.openHours ?? null
        const openParts = [dayH, eveH].filter((h): h is number => h != null)
        return openParts.length ? openParts.reduce((a, b) => a + b, 0) : null
      })()
  const headcount = membersInCell(team, weekday).length
  const minStaff = (dayM?.minStaff ?? 0) + (eveM?.minStaff ?? 0)
  const maxStaff = (dayM?.maxStaff ?? 0) + (eveM?.maxStaff ?? 0) || 8
  const underMin = openHours != null && headcount < minStaff
  const overMax = headcount > maxStaff
  return {
    openHours,
    headcount,
    minStaff,
    maxStaff,
    underMin,
    overMax,
  }
}

const summary = computed(() => {
  const cells = props.metrics.filter((m) => m.locationId === props.locationId)
  const roster = props.fullRoster ?? props.roster
  const byId = new Map(roster.map((m) => [m.memberId, m]))
  const ftOnly = planScope.value === 'ft'
  let laborCostFt = 0
  let laborCostPt = 0
  let laborCostZzp = 0
  let laborCostAfwas = 0
  let ftHours = 0
  let ftHeadcount = 0
  const seenFt = new Set<string>()
  for (const p of boardPlacements.value) {
    const m = byId.get(p.memberId)
    const hours = placementHoursForCost(p)
    const rate = m?.costPerHour ?? 0
    const cost = hours * rate
    if (p.team === 'afwas') {
      laborCostAfwas += cost
      continue
    }
    const bucket = classifyStaffContractType(m?.contractType ?? '')
      || needBucketFromMemberId(p.memberId)
    if (bucket === 'pt') laborCostPt += cost
    else if (bucket === 'zzp') laborCostZzp += cost
    else {
      laborCostFt += cost
      ftHours += hours
      if (!seenFt.has(p.memberId)) {
        seenFt.add(p.memberId)
        ftHeadcount += 1
      }
    }
  }
  const round2 = (n: number) => Math.round(n * 100) / 100
  const laborAll = laborCostFt + laborCostPt + laborCostZzp + laborCostAfwas
  return {
    openHours: cells.reduce((s, c) => s + (c.openHours ?? 0), 0),
    assignedHours: ftOnly
      ? Math.round(ftHours * 10) / 10
      : cells.reduce((s, c) => s + c.assignedHours, 0),
    laborCost: round2(ftOnly ? laborCostFt : laborAll),
    laborCostFt: round2(laborCostFt),
    laborCostPt: round2(ftOnly ? 0 : laborCostPt),
    laborCostZzp: round2(ftOnly ? 0 : laborCostZzp + laborCostAfwas),
    headcount: ftOnly ? ftHeadcount : boardPlacements.value.length,
    underMinCount: cells.filter((c) => c.underMin && c.openHours != null).length,
    overMaxCount: cells.filter((c) => c.overMax).length,
  }
})

const productivity = computed(() =>
  buildProductivityView({
    locationId: props.locationId,
    targets: props.locationTargets,
    placements: props.placements,
    roster: props.fullRoster ?? props.roster,
    orgAssignments: props.orgAssignments,
    weekdayShares: props.weekdayShares,
  }),
)

const weeklyRevenue = computed(() => {
  const t = props.locationTargets.find((x) => x.locationId === props.locationId)
  return weeklyRevenueFromMonthly(t?.estimatedMonthlyRevenue ?? 0)
})

const shareByWeekday = computed(() => {
  const map = new Map<number, number>()
  for (const s of props.weekdayShares ?? []) map.set(s.weekday, s.share)
  return map
})

function placementHoursForCost (
  p: StaffOrgPlacement,
): number {
  const stamped = typeof p.hours === 'number' && Number.isFinite(p.hours) && p.hours > 0
    ? p.hours
    : null
  const afwasHours = p.team === 'afwas'
    ? phaseDayTotalFor(props.dayPhases ?? [], props.locationId, 'afwas', p.weekday)
    : null
  if (afwasHours != null && afwasHours > 0) return afwasHours
  return stamped ?? 8
}

const venueTargets = computed(() =>
  props.locationTargets.find((x) => x.locationId === props.locationId),
)

/** Labor % of Rev.Est bands from Period plan (great / ok / bad). */
function laborCostPctClass (pct: number | null): string {
  if (pct == null) return 'text-gray-600'
  const great = venueTargets.value?.laborPctGreatMax ?? DEFAULT_LABOR_PCT_GREAT_MAX
  const bad = venueTargets.value?.laborPctBadMin ?? DEFAULT_LABOR_PCT_BAD_MIN
  if (pct > bad) return 'font-semibold text-red-600'
  if (pct >= great) return 'text-amber-700'
  return 'font-semibold text-emerald-700'
}

type DayPlanRow = ReturnType<typeof dayPlan>

const weekPlan = computed(() => {
  const days = weekdays.map((wd) => dayPlan(wd))
  const sum = (pick: (d: DayPlanRow) => number) =>
    Math.round(days.reduce((a, d) => a + pick(d), 0) * 10) / 10
  const sumInt = (pick: (d: DayPlanRow) => number) =>
    Math.round(days.reduce((a, d) => a + pick(d), 0))
  const ftHours = sum((d) => d.ftHours)
  const ptHours = sum((d) => d.ptHours)
  const afwasHours = sum((d) => d.afwasHours)
  const zzpHours = sum((d) => d.zzpHours)
  const ftOnly = planScope.value === 'ft'
  const covered = ftOnly ? ftHours : ftHours + ptHours + afwasHours + zzpHours
  const estRevenue = sumInt((d) => d.estRevenue)
  const laborCostFt = sumInt((d) => d.laborCostFt)
  const laborCostPt = sumInt((d) => d.laborCostPt)
  const laborCostAfwas = sumInt((d) => d.laborCostAfwas)
  const laborCostZzp = sumInt((d) => d.laborCostZzp)
  const laborCostTotal = ftOnly
    ? laborCostFt
    : laborCostFt + laborCostPt + laborCostAfwas + laborCostZzp
  const laborCostPct = estRevenue > 0
    ? Math.round((laborCostTotal / estRevenue) * 1000) / 10
    : null
  const minProd = venueTargets.value?.minLaborProductivity ?? 0
  const productivityPerHour = covered > 0.05
    ? Math.round(estRevenue / covered)
    : null
  return {
    estRevenue,
    ftHours,
    ptHours,
    afwasHours,
    zzpHours,
    laborCostFt,
    laborCostPt,
    laborCostAfwas,
    laborCostZzp,
    laborCostTotal,
    laborCostPct,
    laborCostPctClass: laborCostPctClass(laborCostPct),
    productivityPerHour,
    prodBelowMin: productivityPerHour != null && minProd > 0 && productivityPerHour < minProd,
  }
})

function dayPlan (weekday: StaffOrgWeekday) {
  const share = shareByWeekday.value.get(weekday) ?? 0
  const estRevenue = weeklyRevenue.value * share
  const open = props.slotHours
    .filter(
      (s) =>
        s.locationId === props.locationId
        && s.weekday === weekday
        && s.openHours != null,
    )
    .reduce((sum, s) => sum + (s.openHours ?? 0), 0)
  const roster = props.fullRoster ?? props.roster
  const byId = new Map(roster.map((m) => [m.memberId, m]))
  const minProd = venueTargets.value?.minLaborProductivity ?? 0
  let ftHours = 0
  let ptHours = 0
  let afwasHours = 0
  let zzpHours = 0
  let laborCostFt = 0
  let laborCostPt = 0
  let laborCostAfwas = 0
  let laborCostZzp = 0
  for (const p of boardPlacements.value) {
    if (p.weekday !== weekday) continue
    const m = byId.get(p.memberId)
    const hours = placementHoursForCost(p)
    const stamped = typeof p.hours === 'number' && Number.isFinite(p.hours) ? p.hours : hours
    const rate = m?.costPerHour ?? 0
    const cost = hours * rate
    // Afwas lane is its own cost bucket (often ZZP contract — don't mix into ZZP line)
    if (p.team === 'afwas') {
      afwasHours += stamped
      laborCostAfwas += cost
      continue
    }
    const bucket = classifyStaffContractType(m?.contractType ?? '')
      || needBucketFromMemberId(p.memberId)
    if (bucket === 'pt') {
      ptHours += stamped
      laborCostPt += cost
    } else if (bucket === 'zzp') {
      zzpHours += stamped
      laborCostZzp += cost
    } else {
      ftHours += stamped
      laborCostFt += cost
    }
  }
  const ftOnly = planScope.value === 'ft'
  const covered = ftOnly ? ftHours : ftHours + ptHours + afwasHours + zzpHours
  const leftoverHours = Math.max(0, Math.round((open - covered) * 10) / 10)
  const round1 = (n: number) => Math.round(n * 10) / 10
  const rev = Math.round(estRevenue)
  const productivityPerHour = covered > 0.05
    ? Math.round(rev / covered)
    : null
  const laborCostTotal = Math.round(
    ftOnly ? laborCostFt : laborCostFt + laborCostPt + laborCostAfwas + laborCostZzp,
  )
  const laborCostPct = rev > 0
    ? Math.round((laborCostTotal / rev) * 1000) / 10
    : null
  return {
    share,
    estRevenue: rev,
    openHours: open,
    ftHours: round1(ftHours),
    ptHours: round1(ptHours),
    afwasHours: round1(afwasHours),
    zzpHours: round1(zzpHours),
    leftoverHours,
    laborCostFt: Math.round(laborCostFt),
    laborCostPt: Math.round(laborCostPt),
    laborCostAfwas: Math.round(laborCostAfwas),
    laborCostZzp: Math.round(laborCostZzp),
    laborCostTotal,
    laborCostPct,
    laborCostPctClass: laborCostPctClass(laborCostPct),
    productivityPerHour,
    prodBelowMin: productivityPerHour != null && minProd > 0 && productivityPerHour < minProd,
  }
}

function formatEur (n: number): string {
  return Math.round(n).toLocaleString('nl-NL')
}

function isZzpMember (memberId: string): boolean {
  if (needBucketFromMemberId(memberId) === 'zzp') return true
  const m = resolveMember(memberId)
  return classifyStaffContractType(m?.contractType ?? '') === 'zzp'
}

/** Nul-uren / org role PT — flex hours to fill gaps; stay copyable. */
function isPtFlexMember (memberId: string): boolean {
  if (isZzpMember(memberId)) return false
  if (needBucketFromMemberId(memberId) === 'pt') return true
  const m = resolveMember(memberId)
  if (classifyStaffContractType(m?.contractType ?? '') === 'pt') return true
  return (props.orgAssignments ?? []).some(
    (a) =>
      a.memberId === memberId
      && a.locationId === props.locationId
      && (a.role === 'pt' || a.role === 'pt_sr'),
  )
}

function isFlexCopyMember (memberId: string): boolean {
  if (isNeedTemplateId(memberId) || isNeedInstanceId(memberId)) {
    const b = needBucketFromMemberId(memberId)
    return b === 'pt' || b === 'zzp'
  }
  return isZzpMember(memberId) || isPtFlexMember(memberId)
}

function emitPlacements (next: StaffOrgPlacement[], memberId: string) {
  emit('update:placements', rebalanceContractHours(next, props.roster, [memberId]))
}

function onDrop (
  payload: {
    memberId: string
    sourceWeekday?: StaffOrgWeekday
    sourceSlot?: StaffOrgSlot
    sourceTeam?: StaffOrgTeam
    copy?: boolean
  },
  team: StaffOrgTeam,
  weekday: StaffOrgWeekday,
) {
  let { memberId, sourceWeekday, sourceSlot, sourceTeam, copy } = payload
  const slot = defaultSlotFor(team, weekday)

  if (isNeedTemplateId(memberId)) {
    const bucket = needBucketFromMemberId(memberId)
    if (!bucket) return
    memberId = createNeedInstanceId(bucket)
    sourceWeekday = undefined
    sourceSlot = undefined
    sourceTeam = undefined
    copy = true
  }

  if (isNeedMemberId(memberId) === false && inactiveSet.value.has(memberId)) {
    emit(
      'update:inactive',
      props.inactiveMemberIds.filter((id) => id !== memberId),
    )
  }

  let next = [...props.placements]

  /**
   * Copy onto another weekday while under day target (FT multi-day fill).
   * Cross-team cell drag = MOVE (3× bar stay when 1 goes to bediening) unless Alt/⌥.
   * PT/ZZP still copy to fill gaps.
   */
  const member = resolveMember(memberId)
  const dayTarget = member ? (suggestedDaysForMember(member) ?? 5) : 5
  const placedBefore = daysPlaced(memberId)
  const hasSourceCell = sourceWeekday != null && Boolean(sourceSlot) && Boolean(sourceTeam)
  const isCrossTeam = Boolean(hasSourceCell && sourceTeam !== team)
  const alreadyOnTargetDay = next.some(
    (p) =>
      p.memberId === memberId
      && p.locationId === props.locationId
      && p.team === team
      && p.weekday === weekday,
  )
  const underDayTarget = placedBefore < dayTarget
  const shouldCopy =
    Boolean(copy)
    || (!isCrossTeam && isFlexCopyMember(memberId))
    || (!isCrossTeam && underDayTarget && !alreadyOnTargetDay)

  if (!shouldCopy && hasSourceCell) {
    next = next.filter(
      (p) => !(
        p.memberId === memberId
        && p.locationId === props.locationId
        && p.team === sourceTeam
        && p.weekday === sourceWeekday
        && p.slot === sourceSlot
      ),
    )
  }

  const already = next.some(
    (p) =>
      p.memberId === memberId
      && p.locationId === props.locationId
      && p.team === team
      && p.weekday === weekday
      && p.slot === slot,
  )
  if (!already) {
    // FT: one cell per weekday×team. PT/ZZP: still one per weekday×team×slot, but keep other days.
    if (!isFlexCopyMember(memberId)) {
      next = next.filter(
        (p) => !(
          p.memberId === memberId
          && p.locationId === props.locationId
          && p.team === team
          && p.weekday === weekday
        ),
      )
    }
    next.push({
      memberId,
      locationId: props.locationId,
      team,
      weekday,
      slot,
    })
  }

  emitPlacements(next, memberId)
}

function onDropUnassign (e: DragEvent) {
  const memberId = e.dataTransfer?.getData('application/x-staff-org-member')
  if (!memberId) return
  const raw = e.dataTransfer?.getData('application/x-staff-org-source')
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { weekday?: number; slot?: string; team?: string }
      if (
        typeof parsed.weekday === 'number'
        && (parsed.slot === 'day' || parsed.slot === 'evening')
        && (parsed.team === 'afwas'
          || parsed.team === 'keuken'
          || parsed.team === 'bediening'
          || parsed.team === 'bar')
      ) {
        const next = props.placements.filter(
          (p) => !(
            p.memberId === memberId
            && p.locationId === props.locationId
            && p.team === parsed.team
            && p.weekday === parsed.weekday
            && p.slot === parsed.slot
          ),
        )
        emitPlacements(next, memberId)
        return
      }
    } catch {
      // fall through
    }
  }
  emitPlacements(
    props.placements.filter((p) => p.memberId !== memberId),
    memberId,
  )
}

function onInactiveDragOver (e: DragEvent) {
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
}

function onDropInactive (e: DragEvent) {
  const memberId = e.dataTransfer?.getData('application/x-staff-org-member')
  if (!memberId || isNeedMemberId(memberId)) return
  emit('update:inactive', [...new Set([...props.inactiveMemberIds, memberId])])
}

function reactivateMember (memberId: string) {
  emit(
    'update:inactive',
    props.inactiveMemberIds.filter((id) => id !== memberId),
  )
}

function hideMember (memberId: string) {
  const nextHidden = [...new Set([...(props.hiddenMemberIds ?? []), memberId])]
  emit('update:hidden', nextHidden)
  if (!props.inactiveMemberIds.includes(memberId)) {
    emit('update:inactive', [...props.inactiveMemberIds, memberId])
  }
}

function onDesiredDays (memberId: string, days: number | null) {
  emit('update:desiredDays', memberId, days)
}

function onDesiredHours (memberId: string, hours: number | null) {
  emit('update:desiredHours', memberId, hours)
}

function onManagementHours (memberId: string, hours: number | null) {
  emit('update:managementHours', memberId, hours)
}
</script>
