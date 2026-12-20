<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-gray-600">
        Open venues: Keuken / Bediening / Bar. Use + on a card for hours and multi-location pills.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          size="sm"
          variant="outline"
          color="neutral"
          class="cursor-pointer"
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
          class="cursor-pointer"
          icon="i-lucide-file-down"
          :loading="exportingKind === 'pdf'"
          :disabled="exportingKind != null"
          @click="exportPdf"
        >
          Download PDF
        </UButton>
        <button
          type="button"
          class="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
          @click="showAdd = !showAdd"
        >
          + New location
        </button>
      </div>
    </div>

    <div
      v-if="showAdd"
      class="flex flex-wrap items-end gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3"
    >
      <label class="text-xs text-gray-600">
        Name
        <input
          v-model="newName"
          type="text"
          class="mt-0.5 block w-40 rounded border border-gray-300 px-2 py-1 text-sm"
          placeholder="New venue"
        >
      </label>
      <label class="text-xs text-gray-600">
        Short
        <input
          v-model="newShort"
          type="text"
          maxlength="6"
          class="mt-0.5 block w-20 rounded border border-gray-300 px-2 py-1 text-sm uppercase"
          placeholder="NV"
        >
      </label>
      <button
        type="button"
        class="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
        :disabled="!newName.trim()"
        @click="addVenue"
      >
        Add
      </button>
      <button type="button" class="text-sm text-gray-500 hover:text-gray-800" @click="showAdd = false">
        Cancel
      </button>
    </div>

    <div ref="pdfRoot" data-staff-org-print class="space-y-4">
    <div class="rounded-lg border border-gray-400 bg-white p-3">
      <h3 class="mb-1 text-sm font-semibold text-gray-900">Executive staff</h3>
      <p class="mb-3 text-xs text-gray-600">
        Above all locations — responsible company-wide.
      </p>
      <div class="grid gap-2" :class="isExporting ? 'grid-cols-3' : 'sm:grid-cols-3'">
        <div
          v-for="area in executiveAreas"
          :key="area.id"
          class="rounded-md border border-dashed border-gray-400 bg-gray-50 p-2"
          @dragover.prevent
          @drop.prevent="onDropExecutive(area.id, $event)"
        >
          <p class="mb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
            {{ area.label }}
            <span class="font-normal text-gray-500">({{ membersInExecutive(area.id).length }})</span>
          </p>
          <div class="flex min-h-[2.5rem] flex-col gap-1">
            <StaffOrgStaffCard
              v-for="m in membersInExecutive(area.id)"
              :key="`e-${area.id}-${m.memberId}`"
              :member="m"
              compact
              hide-wage
            />
            <p v-if="!membersInExecutive(area.id).length" class="text-[10px] text-gray-500">
              Drop
            </p>
          </div>
        </div>
      </div>
    </div>

    <div
      data-pdf-venue-grid
      class="grid gap-3"
      :class="isExporting ? pdfVenueGridClass : venueGridClass"
    >
      <div
        v-for="venue in openVenues"
        :key="venue.locationId"
        class="flex flex-col rounded-lg border-2 border-gray-400 bg-white p-3 shadow-sm"
      >
        <div class="mb-2 flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900">{{ venue.short }}</h3>
            <p class="truncate text-xs text-gray-600">{{ venue.name }}</p>
          </div>
          <div
            v-show="!isExporting"
            class="inline-flex shrink-0 flex-wrap justify-end gap-1"
            role="tablist"
            :aria-label="`${venue.short} panels`"
          >
            <button
              v-for="tab in venuePanelTabs"
              :key="tab.value"
              type="button"
              role="tab"
              class="rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-colors"
              :class="getVenuePanel(venue.locationId) === tab.value
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-300 bg-white text-gray-600 hover:border-gray-900 hover:text-gray-900'"
              :aria-selected="getVenuePanel(venue.locationId) === tab.value"
              @click="setVenuePanel(venue.locationId, tab.value)"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div
          v-if="getVenuePanel(venue.locationId) === 'builder'"
          class="space-y-1.5"
        >
          <div
            v-if="venueTotalsFor(venue.locationId)"
            class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5 text-[11px] tabular-nums text-gray-700"
          >
            <span class="text-[10px] font-semibold uppercase tracking-wide text-gray-600">
              Venue total
            </span>
            <span>
              Labor
              <span class="font-semibold text-gray-900">
                €{{ formatEur(venueTotalsFor(venue.locationId)!.laborCostMonthly) }}
              </span>
              <span class="text-gray-500">/mo</span>
            </span>
            <span class="text-gray-300">·</span>
            <span>
              Hours
              <span class="font-semibold text-gray-900">
                {{ venueTotalsFor(venue.locationId)!.hoursAllocatedMonthly.toFixed(0) }}
              </span>
              <span class="text-gray-500">
                / {{ venueTotalsFor(venue.locationId)!.hoursAvailableMonthly.toFixed(0) }}u
              </span>
            </span>
            <span class="text-gray-300">·</span>
            <span
              v-if="venueTotalsFor(venue.locationId)!.budgetRemainingMonthly != null"
              :class="budgetClass(venueTotalsFor(venue.locationId)!.budgetRemainingMonthly!)"
            >
              <template v-if="venueTotalsFor(venue.locationId)!.budgetRemainingMonthly! > 50">
                €{{ formatEur(venueTotalsFor(venue.locationId)!.budgetRemainingMonthly!) }} left
              </template>
              <template v-else-if="venueTotalsFor(venue.locationId)!.budgetRemainingMonthly! < -50">
                €{{ formatEur(Math.abs(venueTotalsFor(venue.locationId)!.budgetRemainingMonthly!)) }} over
              </template>
              <template v-else>
                On budget
              </template>
            </span>
            <span
              v-else
              class="text-gray-500"
            >
              Set labor % target
            </span>
          </div>
          <div class="grid grid-cols-3 gap-1.5">
            <div
              v-for="teamCol in teamColumns"
              :key="`h-${venue.locationId}-${teamCol}`"
              class="min-w-0 text-center"
            >
              <p class="text-xs font-semibold uppercase tracking-wide text-gray-800">
                {{ teamCol === 'keuken' ? '1. Keuken' : teamCol === 'bediening' ? '2. Bediening' : '3. Bar' }}
              </p>
              <div
                v-if="teamMetricsFor(venue.locationId, teamCol)"
                class="mt-1 space-y-0.5 text-[11px] leading-snug tabular-nums text-gray-700"
              >
                <p>
                  Labor
                  <span class="font-semibold text-gray-900">
                    €{{ formatEur(teamMetricsFor(venue.locationId, teamCol)!.laborCostMonthly) }}
                  </span>
                  <span class="text-gray-500">/mo</span>
                </p>
                <p>
                  Hours
                  <span class="font-semibold text-gray-900">
                    {{ teamMetricsFor(venue.locationId, teamCol)!.hoursAllocatedMonthly.toFixed(0) }}
                  </span>
                  <span class="text-gray-500">
                    / {{ teamMetricsFor(venue.locationId, teamCol)!.hoursAvailableMonthly.toFixed(0) }}u
                  </span>
                </p>
                <p
                  v-if="teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly != null"
                  :class="budgetClass(teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly!)"
                >
                  <template v-if="teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly! > 50">
                    €{{ formatEur(teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly!) }} left in budget
                  </template>
                  <template v-else-if="teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly! < -50">
                    €{{ formatEur(Math.abs(teamMetricsFor(venue.locationId, teamCol)!.budgetRemainingMonthly!)) }} over budget
                  </template>
                  <template v-else>
                    On labor budget
                  </template>
                </p>
                <p v-else class="text-gray-500">Set labor % target for budget</p>
              </div>
            </div>
          </div>
          <div
            v-for="row in builderRows"
            :key="`${venue.locationId}-${row.key}`"
            class="grid grid-cols-3 gap-1.5"
          >
            <div
              v-for="teamCol in teamColumns"
              :key="`${venue.locationId}-${teamCol}-${row.key}`"
              class="min-w-0"
            >
              <!-- Bar has no top Manager — empty cell so Bar Hoofd aligns with Floor -->
              <div
                v-if="row.roles[teamCol] == null"
                class="mb-0 min-h-[4.5rem] rounded-md border border-transparent bg-transparent p-1.5"
                aria-hidden="true"
              />
              <div
                v-else
                class="rounded-md border border-dashed p-1.5"
                :class="isOpenVacancyLane(teamCol, row.roles[teamCol]!)
                  && !membersInLane(venue.locationId, teamCol, row.roles[teamCol]!).length
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-gray-400 bg-gray-50'"
                @dragover.prevent
                @drop.prevent="onDropRole(venue.locationId, teamCol, row.roles[teamCol]!, $event)"
              >
                <p class="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
                  {{ laneLabel(teamCol, row.roles[teamCol]!) }}
                  <span class="font-normal text-gray-600">
                    ({{ membersInLane(venue.locationId, teamCol, row.roles[teamCol]!).length }})
                  </span>
                  <span
                    v-if="isOpenVacancyLane(teamCol, row.roles[teamCol]!)
                      && !membersInLane(venue.locationId, teamCol, row.roles[teamCol]!).length"
                    class="ml-0.5 text-amber-800"
                  >open</span>
                </p>
                <p
                  v-if="laneMetricLine(venue.locationId, teamCol, row.roles[teamCol]!)"
                  class="mb-1 text-[10px] leading-snug tabular-nums"
                  :class="laneMetricClass(venue.locationId, teamCol, row.roles[teamCol]!)"
                >
                  {{ laneMetricLine(venue.locationId, teamCol, row.roles[teamCol]!) }}
                </p>
                <div class="flex min-h-[2rem] flex-col gap-1">
                  <StaffOrgStaffCard
                    v-for="m in membersInLane(venue.locationId, teamCol, row.roles[teamCol]!)"
                    :key="m.memberId"
                    :member="m"
                    compact
                    :editable-desired-hours="isPtHoursLane(row.roles[teamCol]!)"
                    editable-desired-days
                    :location-options="locationPillOptions"
                    :active-location-ids="activeLocationsFor(m.memberId)"
                    @update:desired-hours="onDesiredHours"
                    @update:desired-days="onDesiredDays"
                    @update:management-hours="onManagementHours"
                    @toggle:location="onToggleLocation"
                  />
                  <p
                    v-if="!membersInLane(venue.locationId, teamCol, row.roles[teamCol]!).length"
                    class="text-[10px] text-gray-500"
                  >
                    Drop
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          v-else-if="getVenuePanel(venue.locationId) === 'hours'"
          class="space-y-2 text-xs text-gray-700"
        >
          <p class="text-[10px] font-semibold uppercase tracking-wide text-teal-800">
            Day phases (u/w · sum of days)
          </p>
          <p class="text-[11px] text-gray-600">
            Edit Start / Open / Close / Clean per weekday in the Hours aside.
          </p>
          <ul class="space-y-1 tabular-nums">
            <li
              v-for="row in phasesFor(venue.locationId)"
              :key="row.kind"
              class="flex justify-between gap-2 rounded border border-teal-100 bg-teal-50/50 px-2 py-1"
            >
              <span class="font-medium text-gray-800">{{ dayPhaseLabel(row.kind) }}</span>
              <span class="text-gray-700">{{ phaseWeeklyTotal(row) }}u</span>
            </li>
          </ul>
        </div>
        <StaffOrgVenueBudgetCard
          v-else-if="targets && getVenuePanel(venue.locationId) === 'budget'"
          :location-id="venue.locationId"
          panel="budget"
          :targets="targets"
          :rules="rules ?? []"
          :roster="roster"
          :org-assignments="orgAssignments"
          :inactive-member-ids="inactiveMemberIds"
          :slot-hours="slotHours ?? []"
          :benchmark="benchmarkFor(venue.locationId)"
          :saving="savingTargets"
          :saving-rules="savingRules"
          @save="(t) => emit('save-targets', t)"
          @save-rules="(r) => emit('save-rules', r)"
        />
        <StaffOrgVenueBudgetCard
          v-else-if="targets && getVenuePanel(venue.locationId) === 'rules'"
          :location-id="venue.locationId"
          panel="rules"
          :targets="targets"
          :rules="rules ?? []"
          :roster="roster"
          :org-assignments="orgAssignments"
          :inactive-member-ids="inactiveMemberIds"
          :slot-hours="slotHours ?? []"
          :benchmark="benchmarkFor(venue.locationId)"
          :saving="savingTargets"
          :saving-rules="savingRules"
          @save="(t) => emit('save-targets', t)"
          @save-rules="(r) => emit('save-rules', r)"
        />
        <p
          v-else-if="getVenuePanel(venue.locationId) !== 'builder'"
          class="py-4 text-center text-xs text-gray-400"
        >
          No targets loaded for this venue.
        </p>
        <div v-show="!isExporting" class="mt-auto border-t border-gray-100 pt-3">
          <button
            type="button"
            class="w-full rounded-md border border-red-300 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
            title="Deactivate this location in the scenario"
            @click="requestCloseVenue(venue)"
          >
            Deactivate location
          </button>
        </div>
      </div>

      <!-- ≤2 venues: Hours / Period plan / Unassigned by active panel (hidden in PNG) -->
      <StaffOrgDayPhasesAside
        v-if="!pngOrganogramOnly && unassignedBesideVenues && hoursAsideVenue"
        :location-id="hoursAsideVenue.locationId"
        :venue-label="hoursAsideVenue.short"
        :phases="dayPhases"
        :slot-hours="slotHours ?? []"
        :saving="savingDayPhases"
        @update:phases="onDayPhasesUpdate"
      />
      <StaffOrgPeriodPlanAside
        v-else-if="!pngOrganogramOnly && unassignedBesideVenues && periodPlanVenue"
        :location-id="periodPlanVenue.locationId"
        :venue-label="periodPlanVenue.short"
        :plan="planFor(periodPlanVenue.locationId)"
        :saving="savingMonthPlans"
        @update:plan="onPeriodPlanUpdate"
      />
      <div
        v-else-if="!pngOrganogramOnly && unassignedBesideVenues"
        data-pdf-unassigned
        class="flex flex-col rounded-lg border-2 border-red-500 bg-white p-3"
        @dragover.prevent
        @drop.prevent="onDropUnassigned"
      >
        <div class="mb-2 min-w-0">
          <h3 class="text-sm font-semibold text-gray-900">
            Unassigned
            <span class="font-normal text-gray-600">({{ unassigned.length }})</span>
          </h3>
          <p class="text-xs text-gray-600">Includes staff from closed venues.</p>
        </div>
        <div class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto md:max-h-[calc(100vh-16rem)]">
          <StaffOrgStaffCard
            v-for="m in unassigned"
            :key="`u-${m.memberId}`"
            :member="m"
            compact
            :location-options="locationPillOptions"
            :active-location-ids="activeLocationsFor(m.memberId)"
            @toggle:location="onToggleLocation"
          />
          <p v-if="!unassigned.length" class="py-4 text-center text-[10px] text-gray-400">
            Drop staff here
          </p>
        </div>
      </div>
    </div>
    </div>

    <UModal
      :open="closeConfirmOpen"
      :ui="{ content: 'w-[calc(100vw-2rem)] max-w-md' }"
      @update:open="onCloseConfirmOpen"
    >
      <template #content>
        <div class="space-y-4 rounded-lg bg-white p-5">
          <div>
            <h2 class="text-base font-semibold text-gray-900">Deactivate location?</h2>
            <p class="mt-2 text-sm text-gray-600">
              Do you really want to close
              <span class="font-medium text-gray-900">{{ pendingCloseVenue?.name ?? 'this location' }}</span>?
              It means that all staff assigned here move to
              <span class="font-medium text-gray-900">Unassigned</span>,
              roster placements for this venue are removed, and the location moves to
              <span class="font-medium text-gray-900">Not active locations</span>
              (you can reopen later).
            </p>
          </div>
          <label class="block text-xs text-gray-600">
            Type <span class="font-semibold text-gray-900">close</span> to confirm
            <input
              v-model="closeConfirmText"
              type="text"
              autocomplete="off"
              class="mt-1 block w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
              placeholder="close"
              @keydown.enter.prevent="confirmCloseVenue"
            >
          </label>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
              @click="cancelCloseVenue"
            >
              Cancel
            </button>
            <button
              type="button"
              class="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40"
              :disabled="!canConfirmClose"
              @click="confirmCloseVenue"
            >
              Deactivate location
            </button>
          </div>
        </div>
      </template>
    </UModal>

    <div
      v-show="!pngOrganogramOnly"
      class="grid gap-3"
      :class="bottomGridClass"
    >
      <!-- ≥3 venues: Hours / Period plan / Unassigned below -->
      <StaffOrgDayPhasesAside
        v-if="!unassignedBesideVenues && hoursAsideVenue"
        :location-id="hoursAsideVenue.locationId"
        :venue-label="hoursAsideVenue.short"
        :phases="dayPhases"
        :slot-hours="slotHours ?? []"
        :saving="savingDayPhases"
        @update:phases="onDayPhasesUpdate"
      />
      <StaffOrgPeriodPlanAside
        v-else-if="!unassignedBesideVenues && periodPlanVenue"
        :location-id="periodPlanVenue.locationId"
        :venue-label="periodPlanVenue.short"
        :plan="planFor(periodPlanVenue.locationId)"
        :saving="savingMonthPlans"
        @update:plan="onPeriodPlanUpdate"
      />
      <div
        v-else-if="!unassignedBesideVenues"
        data-pdf-unassigned
        class="flex flex-col rounded-lg border-2 border-red-500 bg-white p-3"
        @dragover.prevent
        @drop.prevent="onDropUnassigned"
      >
        <div class="mb-2 min-w-0">
          <h3 class="text-sm font-semibold text-gray-900">
            Unassigned
            <span class="font-normal text-gray-600">({{ unassigned.length }})</span>
          </h3>
          <p class="text-xs text-gray-600">Includes staff from closed venues.</p>
        </div>
        <div class="flex max-h-40 flex-col gap-1 overflow-y-auto">
          <StaffOrgStaffCard
            v-for="m in unassigned"
            :key="`u-b-${m.memberId}`"
            :member="m"
            compact
            :location-options="locationPillOptions"
            :active-location-ids="activeLocationsFor(m.memberId)"
            @toggle:location="onToggleLocation"
          />
          <p v-if="!unassigned.length" class="py-4 text-center text-[10px] text-gray-400">
            Drop staff here
          </p>
        </div>
      </div>

      <div
        class="rounded-lg border border-dashed border-red-200 bg-red-50/40 p-3"
        @dragover.prevent
        @drop.prevent="onDropInactive"
      >
        <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-red-800">
          Not active ({{ inactiveMembers.length }})
        </h3>
        <p class="mb-2 text-[10px] text-red-700/80">Leaving / contract end. Hide = never show again.</p>
        <div class="flex max-h-40 flex-col gap-1 overflow-y-auto">
          <div
            v-for="m in inactiveMembers"
            :key="`i-${m.memberId}`"
            class="flex items-center gap-1"
          >
            <StaffOrgStaffCard :member="m" compact class="min-w-0 flex-1" />
            <button
              v-show="!isExporting"
              type="button"
              class="shrink-0 rounded px-1.5 py-1 text-[10px] font-medium text-red-800 hover:bg-red-100"
              @click="reactivate(m.memberId)"
            >
              Restore
            </button>
            <button
              v-show="!isExporting"
              type="button"
              class="shrink-0 rounded px-1.5 py-1 text-[10px] font-medium text-gray-600 hover:bg-gray-100"
              title="Hide permanently"
              @click="hideMember(m.memberId)"
            >
              Hide
            </button>
          </div>
        </div>
      </div>

      <div class="rounded-lg border border-dashed border-gray-300 bg-gray-50/80 p-3">
        <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600">
          Not active locations ({{ closedVenues.length }})
        </h3>
        <p class="mb-2 text-[10px] text-gray-500">Closed in this scenario — reopen anytime.</p>
        <div class="flex max-h-40 flex-col gap-1.5 overflow-y-auto">
          <div
            v-for="v in closedVenues"
            :key="v.locationId"
            class="flex items-center justify-between gap-2 rounded border border-gray-200 bg-white px-2 py-1.5"
          >
            <div class="min-w-0">
              <p class="truncate text-xs font-medium text-gray-800">{{ v.short }}</p>
              <p class="truncate text-[10px] text-gray-500">{{ v.name }}</p>
            </div>
            <button
              v-show="!isExporting"
              type="button"
              class="shrink-0 text-[10px] font-medium text-gray-800 hover:underline"
              @click="reopenVenue(v.locationId)"
            >
              Reopen
            </button>
          </div>
          <p v-if="!closedVenues.length" class="text-[10px] text-gray-400">
            No closed locations.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffOrgTeamBuilder
 * @created: 2026-07-23T01:10:00.000Z
 * @last-modified: 2026-12-01T17:20:00.000Z
 * @description: Organogram — Executive + venues + Hours day-phases tab/aside
 * @last-fix: [2026-12-01] PNG = Executive + venues only (no Unassigned)
 * @adr-ref: ADR-016
 */

import type {
  StaffOrgAssignment,
  StaffOrgDayPhaseKind,
  StaffOrgExecutiveArea,
  StaffOrgExecutiveAssignment,
  StaffOrgLaborBenchmark,
  StaffOrgLocationDayPhases,
  StaffOrgLocationRule,
  StaffOrgLocationTargets,
  StaffOrgRole,
  StaffOrgRosterMember,
  StaffOrgSlotHours,
  StaffOrgTeam,
  StaffOrgVenue,
  StaffOrgVenueMonthPlan,
} from '~/types/staff-org'
import {
  applyMonthPlanAveragesToTargets,
  normalizeMonthPlans,
} from '~/utils/staffOrg/monthPlan'
import {
  dayPhasesForLocation,
  normalizeLocationDayPhases,
  phaseWeeklyTotal,
  STAFF_ORG_DAY_PHASE_LABELS,
} from '~/utils/staffOrg/dayPhases'
import { isZzpRole, roleFromContractType } from '~/utils/staffOrg/seedOrgAssignments'
import {
  buildTeamColumnMetrics,
  type StaffOrgTeamColumnMetrics,
} from '~/utils/staffOrg/teamOrgMetrics'

const props = defineProps<{
  venues: StaffOrgVenue[]
  roster: StaffOrgRosterMember[]
  orgAssignments: StaffOrgAssignment[]
  executiveAssignments: StaffOrgExecutiveAssignment[]
  inactiveMemberIds: string[]
  hiddenMemberIds?: string[]
  targets?: StaffOrgLocationTargets[]
  monthPlans?: StaffOrgVenueMonthPlan[]
  dayPhases?: StaffOrgLocationDayPhases[]
  rules?: StaffOrgLocationRule[]
  slotHours?: StaffOrgSlotHours[]
  benchmarks?: StaffOrgLaborBenchmark[]
  savingTargets?: boolean
  savingRules?: boolean
  savingMonthPlans?: boolean
  savingDayPhases?: boolean
  scenarioName?: string
}>()

const emit = defineEmits<{
  'update:org': [orgAssignments: StaffOrgAssignment[]]
  'update:executive': [executiveAssignments: StaffOrgExecutiveAssignment[]]
  'update:inactive': [inactiveMemberIds: string[]]
  'update:hidden': [hiddenMemberIds: string[]]
  'update:venues': [venues: StaffOrgVenue[]]
  'update:desiredHours': [memberId: string, hours: number | null]
  'update:desiredDays': [memberId: string, days: number | null]
  'update:managementHours': [memberId: string, hours: number | null]
  'save-targets': [targets: StaffOrgLocationTargets[]]
  'save-rules': [rules: StaffOrgLocationRule[]]
  'save-month-plans': [
    payload: { monthPlans: StaffOrgVenueMonthPlan[]; locationTargets: StaffOrgLocationTargets[] },
  ]
  'save-day-phases': [phases: StaffOrgLocationDayPhases[]]
}>()

/** Re-seed open from schedule when stored open is still untouched zeros. */
const dayPhases = computed(() =>
  normalizeLocationDayPhases(
    props.dayPhases,
    props.venues.map((v) => v.locationId),
    props.slotHours ?? [],
  ),
)

function benchmarkFor(locationId: string): StaffOrgLaborBenchmark | null {
  return props.benchmarks?.find((b) => b.locationId === locationId) ?? null
}

function formatEur(n: number): string {
  return Math.round(n).toLocaleString('nl-NL')
}

function budgetClass(remaining: number): string {
  if (remaining > 50) return 'font-medium text-emerald-700'
  if (remaining < -50) return 'font-medium text-red-600'
  return 'font-medium text-gray-700'
}

const teamMetricsByVenue = computed(() => {
  const map = new Map<string, Map<StaffOrgTeam, StaffOrgTeamColumnMetrics>>()
  if (!props.targets?.length) return map
  for (const v of props.venues.filter((x) => x.status === 'open')) {
    const rows = buildTeamColumnMetrics({
      locationId: v.locationId,
      targets: props.targets,
      roster: props.roster,
      orgAssignments: props.orgAssignments,
      inactiveMemberIds: props.inactiveMemberIds,
      slotHours: props.slotHours ?? [],
      dayPhases: dayPhases.value,
    })
    map.set(v.locationId, new Map(rows.map((r) => [r.team, r])))
  }
  return map
})

function teamMetricsFor(
  locationId: string,
  team: StaffOrgTeam,
): StaffOrgTeamColumnMetrics | null {
  return teamMetricsByVenue.value.get(locationId)?.get(team) ?? null
}

type VenueBudgetTotals = {
  laborCostMonthly: number
  hoursAllocatedMonthly: number
  hoursAvailableMonthly: number
  budgetRemainingMonthly: number | null
}

function venueTotalsFor (locationId: string): VenueBudgetTotals | null {
  const map = teamMetricsByVenue.value.get(locationId)
  if (!map?.size) return null
  let laborCostMonthly = 0
  let hoursAllocatedMonthly = 0
  let hoursAvailableMonthly = 0
  let budgetSum = 0
  let budgetCount = 0
  for (const team of teamColumns) {
    const m = map.get(team)
    if (!m) continue
    laborCostMonthly += m.laborCostMonthly
    hoursAllocatedMonthly += m.hoursAllocatedMonthly
    hoursAvailableMonthly += m.hoursAvailableMonthly
    if (m.budgetRemainingMonthly != null) {
      budgetSum += m.budgetRemainingMonthly
      budgetCount += 1
    }
  }
  return {
    laborCostMonthly,
    hoursAllocatedMonthly,
    hoursAvailableMonthly,
    budgetRemainingMonthly: budgetCount > 0 ? budgetSum : null,
  }
}

function laneMetricLine(
  locationId: string,
  team: StaffOrgTeam,
  role: StaffOrgRole,
): string | null {
  const m = teamMetricsFor(locationId, team)
  if (!m) return null

  if (role === 'pt_sr' || role === 'pt' || role === 'zzp') {
    const hours = m.flexHoursRemainingMonthly
    const budget = m.flexBudgetRemainingMonthly
    const own = m.byRole[role]
    const ownBits: string[] = []
    if (own && own.headcount > 0) {
      ownBits.push(`€${formatEur(own.laborCostMonthly)}`)
      ownBits.push(`${own.hoursAllocatedMonthly.toFixed(0)}u`)
    }
    const remain = budget != null
      ? `left ${hours.toFixed(0)}u · €${formatEur(budget)}`
      : `left ${hours.toFixed(0)}u`
    return ownBits.length ? `${ownBits.join(' · ')} · ${remain}` : remain
  }

  const slice = m.byRole[role]
  if (!slice) return null
  return `€${formatEur(slice.laborCostMonthly)} · ${slice.hoursAllocatedMonthly.toFixed(0)}u/mo`
}

function laneMetricClass(
  locationId: string,
  team: StaffOrgTeam,
  role: StaffOrgRole,
): string {
  if (role !== 'pt_sr' && role !== 'pt' && role !== 'zzp') return 'text-gray-700'
  const m = teamMetricsFor(locationId, team)
  const budget = m?.flexBudgetRemainingMonthly
  if (budget == null) return 'text-gray-700'
  if (budget > 50) return 'text-emerald-700'
  if (budget < -50) return 'text-red-600'
  return 'text-gray-700'
}

type VenuePanel = 'builder' | 'budget' | 'hours' | 'rules'
const venuePanelTabs: Array<{ value: VenuePanel; label: string }> = [
  { value: 'builder', label: 'Builder' },
  { value: 'budget', label: 'Budget' },
  { value: 'hours', label: 'Hours' },
  { value: 'rules', label: 'Min / max FT' },
]
const venuePanels = ref<Record<string, VenuePanel>>({})

function getVenuePanel(locationId: string): VenuePanel {
  return venuePanels.value[locationId] ?? 'builder'
}

function setVenuePanel(locationId: string, panel: VenuePanel) {
  venuePanels.value = {
    ...venuePanels.value,
    [locationId]: panel,
  }
  if (panel === 'hours') {
    hoursFocusId.value = locationId
  }
  if (panel === 'budget' || panel === 'rules') {
    periodPlanFocusId.value = locationId
  }
}

/** Venue whose Hours panel is active — drives Hours aside. */
const hoursFocusId = ref<string | null>(null)

const hoursAsideVenue = computed(() => {
  const open = openVenues.value
  const focused = hoursFocusId.value
  if (focused) {
    const v = open.find((x) => x.locationId === focused)
    if (v && getVenuePanel(v.locationId) === 'hours') return v
  }
  return open.find((v) => getVenuePanel(v.locationId) === 'hours') ?? null
})

function phasesFor (locationId: string): StaffOrgLocationDayPhases[] {
  return dayPhasesForLocation(dayPhases.value, locationId)
}

function dayPhaseLabel (kind: StaffOrgDayPhaseKind): string {
  return STAFF_ORG_DAY_PHASE_LABELS[kind]
}

let dayPhasesSaveTimer: ReturnType<typeof setTimeout> | null = null

function onDayPhasesUpdate (venueRows: StaffOrgLocationDayPhases[]) {
  if (!venueRows.length) return
  const lid = venueRows[0]!.locationId
  const others = dayPhases.value.filter((p) => p.locationId !== lid)
  const next = [...others, ...venueRows]
  if (dayPhasesSaveTimer) clearTimeout(dayPhasesSaveTimer)
  dayPhasesSaveTimer = setTimeout(() => {
    dayPhasesSaveTimer = null
    emit('save-day-phases', next)
  }, 450)
}

/** Venue whose Budget/Rules panel is active — drives Period plan aside. */
const periodPlanFocusId = ref<string | null>(null)

const periodPlanVenue = computed(() => {
  // Hours aside wins when Hours tab is active
  if (hoursAsideVenue.value) return null
  const open = openVenues.value
  const focused = periodPlanFocusId.value
  if (focused) {
    const v = open.find((x) => x.locationId === focused)
    if (v && (getVenuePanel(v.locationId) === 'budget' || getVenuePanel(v.locationId) === 'rules')) {
      return v
    }
  }
  return open.find((v) => {
    const p = getVenuePanel(v.locationId)
    return p === 'budget' || p === 'rules'
  }) ?? null
})

function planFor (locationId: string): StaffOrgVenueMonthPlan | null {
  return props.monthPlans?.find((p) => p.locationId === locationId) ?? null
}

function mergePlans (next: StaffOrgVenueMonthPlan): StaffOrgVenueMonthPlan[] {
  const ids = props.venues.map((v) => v.locationId)
  const base = normalizeMonthPlans(props.monthPlans, ids)
  const others = base.filter((p) => p.locationId !== next.locationId)
  return normalizeMonthPlans([...others, next], ids)
}

let periodPlanSaveTimer: ReturnType<typeof setTimeout> | null = null

function onPeriodPlanUpdate (plan: StaffOrgVenueMonthPlan) {
  if (periodPlanSaveTimer) clearTimeout(periodPlanSaveTimer)
  periodPlanSaveTimer = setTimeout(() => {
    periodPlanSaveTimer = null
    const monthPlans = mergePlans(plan)
    const locationTargets = applyMonthPlanAveragesToTargets(
      props.targets ?? [],
      monthPlans,
    )
    emit('save-month-plans', { monthPlans, locationTargets })
  }, 450)
}

onBeforeUnmount(() => {
  if (periodPlanSaveTimer) clearTimeout(periodPlanSaveTimer)
  if (dayPhasesSaveTimer) clearTimeout(dayPhasesSaveTimer)
})

const executiveAreas: Array<{ id: StaffOrgExecutiveArea; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'keuken', label: 'Keuken' },
  { id: 'operations', label: 'Operations' },
]

const teamColumns: StaffOrgTeam[] = ['keuken', 'bediening', 'bar']

/**
 * Shared rows so Bar Hoofd aligns with Floor / Sous-Chef.
 * Bar has no top Manager cell (null spacer).
 */
const builderRows: Array<{
  key: string
  roles: Record<StaffOrgTeam, StaffOrgRole | null>
}> = [
  {
    key: 'lead',
    roles: { afwas: null, keuken: 'manager', bediening: 'manager', bar: null },
  },
  {
    key: 'floor',
    roles: {
      afwas: null,
      keuken: 'floor_manager',
      bediening: 'floor_manager',
      bar: 'floor_manager',
    },
  },
  {
    key: 'ft',
    roles: { afwas: null, keuken: 'ft', bediening: 'ft', bar: 'ft' },
  },
  {
    key: 'pt_sr',
    roles: { afwas: null, keuken: 'pt_sr', bediening: 'pt_sr', bar: 'pt_sr' },
  },
  {
    key: 'pt',
    roles: { afwas: null, keuken: 'pt', bediening: 'pt', bar: 'pt' },
  },
  {
    key: 'zzp',
    roles: { afwas: null, keuken: 'zzp', bediening: 'zzp', bar: 'zzp' },
  },
]

const LANE_LABELS: Record<StaffOrgTeam, Partial<Record<StaffOrgRole, string>>> = {
  afwas: {
    zzp: 'ZZP',
  },
  keuken: {
    manager: 'Chef',
    floor_manager: 'Sous-Chef',
    ft: 'FT',
    pt_sr: 'PT Sr',
    pt: 'PT',
    zzp: 'ZZP',
  },
  bediening: {
    manager: 'Bedrijfsleider',
    floor_manager: 'Floor',
    ft: 'FT',
    pt_sr: 'PT Sr',
    pt: 'PT',
    zzp: 'ZZP',
  },
  bar: {
    floor_manager: 'Bar Hoofd',
    ft: 'FT',
    pt_sr: 'PT Sr',
    pt: 'PT',
    zzp: 'ZZP',
  },
}

function laneLabel(team: StaffOrgTeam, role: StaffOrgRole): string {
  return LANE_LABELS[team][role] ?? role
}

function isPtHoursLane(role: StaffOrgRole): boolean {
  return role === 'pt_sr' || role === 'pt'
}

function onDesiredHours(memberId: string, hours: number | null) {
  emit('update:desiredHours', memberId, hours)
}

function onDesiredDays (memberId: string, days: number | null) {
  emit('update:desiredDays', memberId, days)
}

function onManagementHours (memberId: string, hours: number | null) {
  emit('update:managementHours', memberId, hours)
}

/** Toggle venue activation — copies team/role from an existing assignment (or roster hint). */
function onToggleLocation (memberId: string, locationId: string) {
  const atLocation = props.orgAssignments.filter(
    (a) => a.memberId === memberId && a.locationId === locationId,
  )
  if (atLocation.length) {
    emit(
      'update:org',
      props.orgAssignments.filter(
        (a) => !(a.memberId === memberId && a.locationId === locationId),
      ),
    )
    return
  }

  if (props.executiveAssignments.some((e) => e.memberId === memberId)) {
    emit(
      'update:executive',
      props.executiveAssignments.filter((e) => e.memberId !== memberId),
    )
  }

  const template = props.orgAssignments.find((a) => a.memberId === memberId)
  const member = rosterById.value.get(memberId)
  const team: StaffOrgTeam = template?.team ?? member?.teamHint ?? 'bediening'
  const role = template?.role ?? roleFromContractType(member?.contractType ?? '')
  emit('update:org', [
    ...props.orgAssignments,
    { memberId, locationId, team, role },
  ])
  if (inactiveSet.value.has(memberId)) {
    emit(
      'update:inactive',
      props.inactiveMemberIds.filter((id) => id !== memberId),
    )
  }
}

/** Empty vacancy highlight: Chef / Bedrijfsleider / Bar Hoofd / FT. */
function isOpenVacancyLane(team: StaffOrgTeam, role: StaffOrgRole): boolean {
  if (role === 'ft') return true
  if (team === 'bar') return role === 'floor_manager'
  return role === 'manager'
}

const showAdd = ref(false)
const newName = ref('')
const newShort = ref('')

const openVenues = computed(() => props.venues.filter((v) => v.status === 'open'))
const closedVenues = computed(() => props.venues.filter((v) => v.status === 'closed'))

const locationPillOptions = computed(() =>
  openVenues.value.map((v) => ({ locationId: v.locationId, short: v.short })),
)

function activeLocationsFor (memberId: string): string[] {
  const ids = new Set<string>()
  for (const a of props.orgAssignments) {
    if (a.memberId === memberId) ids.add(a.locationId)
  }
  return [...ids]
}

/** ≤2 open venues → Unassigned in venue row; ≥3 → Unassigned below next to Not active. */
const unassignedBesideVenues = computed(() => openVenues.value.length <= 2)

const pdfRoot = ref<HTMLElement | null>(null)
const exportingKind = ref<'pdf' | 'png' | null>(null)
/** True while PDF/PNG capture locks desktop layout and hides chrome. */
const isExporting = computed(() => exportingKind.value != null)
/** PNG organogram: Executive + open venues only (no Unassigned / Not active). */
const pngOrganogramOnly = computed(() => exportingKind.value === 'png')

/** Venue row only (Unassigned joins when ≤2). Cap at 3 columns. */
const venueGridClass = computed(() => {
  const cols = openVenues.value.length + (unassignedBesideVenues.value ? 1 : 0)
  if (cols >= 3) return 'xl:grid-cols-3 md:grid-cols-2'
  if (cols === 2) return 'md:grid-cols-2'
  return ''
})

/** Fixed desktop columns for PDF/PNG — max 3. PNG omits Unassigned column. */
const pdfVenueGridClass = computed(() => {
  const includeUnassigned = unassignedBesideVenues.value && !pngOrganogramOnly.value
  const cols = openVenues.value.length + (includeUnassigned ? 1 : 0)
  if (cols >= 3) return 'grid-cols-3'
  if (cols === 2) return 'grid-cols-2'
  return 'grid-cols-1'
})

const bottomGridClass = computed(() =>
  unassignedBesideVenues.value ? 'md:grid-cols-2' : 'md:grid-cols-3',
)

/** CSS width that matches the wide organogram layout users expect in PDF. */
const PDF_EXPORT_WIDTH_PX = 1280

const toast = useToast()

const EXPORT_PIXEL_RATIO = 2

function exportBasename (): string {
  return (props.scenarioName?.trim() || 'staff-org').replace(/[^a-z0-9]+/gi, '_')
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

/** Compose PNG like PDF page: JPEG content + 8mm white margins + light frame. */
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
        const marginCssPx = 8 * (96 / 25.4)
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

type TeamBuilderCapture = {
  jpegUrl: string
  widthPx: number
  heightPx: number
  cleanup: () => void
}

/** Snapshot TeamBuilder at fixed desktop width (same path PDF already uses). */
async function captureTeamBuilderJpeg (): Promise<TeamBuilderCapture> {
  if (!pdfRoot.value) throw new Error('TeamBuilder root missing.')

  const previousPanels = { ...venuePanels.value }
  const nextPanels: Record<string, VenuePanel> = { ...venuePanels.value }
  for (const v of openVenues.value) {
    nextPanels[v.locationId] = 'builder'
  }
  venuePanels.value = nextPanels
  await nextTick()

  const root = pdfRoot.value
  const prevWidth = root.style.width
  const prevMinWidth = root.style.minWidth
  const prevMaxWidth = root.style.maxWidth
  root.style.width = `${PDF_EXPORT_WIDTH_PX}px`
  root.style.minWidth = `${PDF_EXPORT_WIDTH_PX}px`
  root.style.maxWidth = `${PDF_EXPORT_WIDTH_PX}px`

  const expandBackups: Array<{ el: HTMLElement; maxHeight: string; overflow: string }> = []
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    const cs = getComputedStyle(el)
    if (cs.maxHeight === 'none' && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue
    expandBackups.push({
      el,
      maxHeight: el.style.maxHeight,
      overflow: el.style.overflow,
    })
    el.style.maxHeight = 'none'
    el.style.overflow = 'visible'
  }
  await nextTick()
  await new Promise<void>((r) => requestAnimationFrame(() => r()))

  const widthPx = PDF_EXPORT_WIDTH_PX
  const heightPx = Math.ceil(Math.max(root.scrollHeight, root.offsetHeight))
  if (heightPx < 40) {
    throw new Error('Export content height is empty — wait for the page to finish loading.')
  }

  const { toJpeg } = await import('html-to-image')
  const jpegUrl = await toJpeg(root, {
    quality: 0.98,
    pixelRatio: EXPORT_PIXEL_RATIO,
    backgroundColor: '#ffffff',
    cacheBust: true,
    width: widthPx,
    height: heightPx,
    style: {
      transform: 'none',
      margin: '0',
      width: `${widthPx}px`,
      maxWidth: `${widthPx}px`,
    },
  })

  const cleanup = () => {
    for (const b of expandBackups) {
      b.el.style.maxHeight = b.maxHeight
      b.el.style.overflow = b.overflow
    }
    root.style.width = prevWidth
    root.style.minWidth = prevMinWidth
    root.style.maxWidth = prevMaxWidth
    venuePanels.value = previousPanels
  }

  return { jpegUrl, widthPx, heightPx, cleanup }
}

async function exportPdf () {
  if (!pdfRoot.value || exportingKind.value || !import.meta.client) return
  toast.add({
    title: 'Creating your PDF.',
    icon: 'i-lucide-file-down',
    color: 'primary',
    duration: 4000,
  })
  exportingKind.value = 'pdf'
  let cleanup: (() => void) | null = null
  try {
    const shot = await captureTeamBuilderJpeg()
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
    pdf.addImage(shot.jpegUrl, 'JPEG', marginMm, marginMm, contentW, contentH)
    pdf.save(`${exportBasename()}.pdf`)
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

async function exportPng () {
  if (!pdfRoot.value || exportingKind.value || !import.meta.client) return
  toast.add({
    title: 'Creating your PNG.',
    icon: 'i-lucide-image',
    color: 'primary',
    duration: 4000,
  })
  exportingKind.value = 'png'
  let cleanup: (() => void) | null = null
  try {
    const shot = await captureTeamBuilderJpeg()
    cleanup = shot.cleanup
    const pngUrl = await jpegToPdfLikePng(
      shot.jpegUrl,
      shot.widthPx,
      shot.heightPx,
      EXPORT_PIXEL_RATIO,
    )
    downloadDataUrl(pngUrl, `${exportBasename()}.png`)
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

const rosterById = computed(() => new Map(props.roster.map((m) => [m.memberId, m])))
const inactiveSet = computed(() => new Set(props.inactiveMemberIds))
const hiddenSet = computed(() => new Set(props.hiddenMemberIds ?? []))

const assignedIds = computed(() => {
  const ids = new Set<string>()
  for (const a of props.orgAssignments) {
    if (!inactiveSet.value.has(a.memberId) && !hiddenSet.value.has(a.memberId)) ids.add(a.memberId)
  }
  for (const e of props.executiveAssignments) {
    if (!inactiveSet.value.has(e.memberId) && !hiddenSet.value.has(e.memberId)) ids.add(e.memberId)
  }
  return ids
})

function membersInExecutive(area: StaffOrgExecutiveArea): StaffOrgRosterMember[] {
  return props.executiveAssignments
    .filter((e) => e.area === area && !inactiveSet.value.has(e.memberId))
    .map((e) => rosterById.value.get(e.memberId))
    .filter((m): m is StaffOrgRosterMember => Boolean(m))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl'))
}

function membersInLane(
  locationId: string,
  team: StaffOrgTeam,
  role: StaffOrgRole,
): StaffOrgRosterMember[] {
  return props.orgAssignments
    .filter(
      (a) =>
        a.locationId === locationId
        && a.team === team
        && a.role === role
        && !inactiveSet.value.has(a.memberId),
    )
    .map((a) => rosterById.value.get(a.memberId))
    .filter((m): m is StaffOrgRosterMember => Boolean(m))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl'))
}

const unassigned = computed(() =>
  props.roster
    .filter((m) =>
      !inactiveSet.value.has(m.memberId)
      && !hiddenSet.value.has(m.memberId)
      && !assignedIds.value.has(m.memberId),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

const inactiveMembers = computed(() =>
  props.roster
    .filter((m) => inactiveSet.value.has(m.memberId) && !hiddenSet.value.has(m.memberId))
    .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
)

function readMemberId(e: DragEvent): string | null {
  return e.dataTransfer?.getData('application/x-staff-org-member') || null
}

function onDropExecutive(area: StaffOrgExecutiveArea, e: DragEvent) {
  const memberId = readMemberId(e)
  if (!memberId) return
  emit(
    'update:org',
    props.orgAssignments.filter((a) => a.memberId !== memberId),
  )
  const next = props.executiveAssignments.filter((x) => x.memberId !== memberId)
  next.push({ memberId, area })
  emit('update:executive', next)
  if (inactiveSet.value.has(memberId)) {
    emit(
      'update:inactive',
      props.inactiveMemberIds.filter((id) => id !== memberId),
    )
  }
}

function upsertAssignment(
  memberId: string,
  locationId: string,
  team: StaffOrgTeam,
  role: StaffOrgRole,
) {
  if (props.executiveAssignments.some((e) => e.memberId === memberId)) {
    emit(
      'update:executive',
      props.executiveAssignments.filter((e) => e.memberId !== memberId),
    )
  }

  let next: StaffOrgAssignment[]

  if (isZzpRole(role)) {
    // ZZP: keep other venues/teams; replace only this location×team
    next = props.orgAssignments.filter(
      (a) => !(a.memberId === memberId && a.locationId === locationId && a.team === team),
    )
  } else {
    // Non-ZZP: one team per venue; keep assignments at other venues
    next = props.orgAssignments.filter(
      (a) => !(a.memberId === memberId && a.locationId === locationId),
    )
  }

  if (role === 'manager') {
    next = next.map((a) =>
      a.locationId === locationId && a.team === team && a.role === 'manager'
        ? { ...a, role: 'ft' as const }
        : a,
    )
  }
  // Bar: only one Bar Hoofd (floor_manager)
  if (team === 'bar' && role === 'floor_manager') {
    next = next.map((a) =>
      a.locationId === locationId && a.team === 'bar' && a.role === 'floor_manager'
        ? { ...a, role: 'ft' as const }
        : a,
    )
  }

  next.push({ memberId, locationId, team, role })
  emit('update:org', next)
  if (inactiveSet.value.has(memberId)) {
    emit(
      'update:inactive',
      props.inactiveMemberIds.filter((id) => id !== memberId),
    )
  }
}

function onDropRole(
  locationId: string,
  team: StaffOrgTeam,
  role: StaffOrgRole,
  e: DragEvent,
) {
  const memberId = readMemberId(e)
  if (!memberId) return
  upsertAssignment(memberId, locationId, team, role)
}

function onDropUnassigned(e: DragEvent) {
  const memberId = readMemberId(e)
  if (!memberId) return
  emit(
    'update:org',
    props.orgAssignments.filter((a) => a.memberId !== memberId),
  )
  emit(
    'update:executive',
    props.executiveAssignments.filter((a) => a.memberId !== memberId),
  )
}

function onDropInactive(e: DragEvent) {
  const memberId = readMemberId(e)
  if (!memberId) return
  emit(
    'update:org',
    props.orgAssignments.filter((a) => a.memberId !== memberId),
  )
  emit(
    'update:executive',
    props.executiveAssignments.filter((a) => a.memberId !== memberId),
  )
  emit('update:inactive', [...new Set([...props.inactiveMemberIds, memberId])])
}

function reactivate(memberId: string) {
  emit(
    'update:inactive',
    props.inactiveMemberIds.filter((id) => id !== memberId),
  )
}

function hideMember (memberId: string) {
  emit('update:hidden', [...new Set([...(props.hiddenMemberIds ?? []), memberId])])
  if (!props.inactiveMemberIds.includes(memberId)) {
    emit('update:inactive', [...props.inactiveMemberIds, memberId])
  }
}

const closeConfirmOpen = ref(false)
const closeConfirmText = ref('')
const pendingCloseVenue = ref<StaffOrgVenue | null>(null)

const canConfirmClose = computed(
  () => closeConfirmText.value.trim().toLowerCase() === 'close',
)

function requestCloseVenue(venue: StaffOrgVenue) {
  pendingCloseVenue.value = venue
  closeConfirmText.value = ''
  closeConfirmOpen.value = true
}

function onCloseConfirmOpen(open: boolean) {
  closeConfirmOpen.value = open
  if (!open) {
    pendingCloseVenue.value = null
    closeConfirmText.value = ''
  }
}

function cancelCloseVenue() {
  onCloseConfirmOpen(false)
}

function confirmCloseVenue() {
  if (!canConfirmClose.value || !pendingCloseVenue.value) return
  closeVenue(pendingCloseVenue.value.locationId)
  onCloseConfirmOpen(false)
}

function closeVenue(locationId: string) {
  emit(
    'update:venues',
    props.venues.map((v) =>
      v.locationId === locationId ? { ...v, status: 'closed' as const } : v,
    ),
  )
}

function reopenVenue(locationId: string) {
  emit(
    'update:venues',
    props.venues.map((v) =>
      v.locationId === locationId ? { ...v, status: 'open' as const } : v,
    ),
  )
}

function addVenue() {
  const name = newName.value.trim()
  if (!name) return
  const short = (newShort.value.trim() || name.slice(0, 3)).toUpperCase()
  const locationId = `custom-${Date.now().toString(36)}`
  emit('update:venues', [
    ...props.venues,
    { locationId, name, short, status: 'open' as const },
  ])
  newName.value = ''
  newShort.value = ''
  showAdd.value = false
}
</script>
