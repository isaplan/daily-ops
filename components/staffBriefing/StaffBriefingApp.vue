<template>
  <div class="space-y-6">
    <div>
      <h1
        class="font-semibold tracking-tight text-gray-900"
        :class="hideKpis ? 'text-lg' : 'text-2xl'"
      >
        {{
          hideKpis
            ? 'Day tables'
            : `${tab === 'results' ? 'Results detail' : 'Forecast detail'} — €${target} / hour`
        }}
      </h1>
      <p class="mt-1 text-sm text-gray-600">
        Labor € = employer loaded cost. Snapshot {{ snapshotDate }}.
      </p>
    </div>

    <!-- In-page scroll nav -->
    <nav
      class="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-1 border-b border-gray-200 bg-[hsl(45,15%,97%)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
      aria-label="On this page"
    >
      <button
        v-for="item in sectionNav"
        :key="item.id"
        type="button"
        class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors"
        :class="activeSection === item.id ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-white hover:text-gray-900'"
        @click="scrollToSection(item.id)"
      >
        {{ item.label }}
      </button>
    </nav>

    <!-- Filters -->
    <div class="flex flex-wrap items-center gap-2">
      <template v-if="tab === 'results'">
        <PillBtn v-for="id in locFilters" :key="id" :active="loc === id" @click="loc = id">{{ id }}</PillBtn>
        <span class="text-gray-300">·</span>
        <PillBtn
          v-for="p in periods"
          :key="p.key"
          :active="periodKey === p.key"
          @click="periodKey = p.key"
        >
          {{ p.label }}
        </PillBtn>
      </template>
      <template v-else>
        <PillBtn :active="forecastLoc === 'VKB'" @click="forecastLoc = 'VKB'">VKB</PillBtn>
        <PillBtn :active="forecastLoc === 'Bea'" @click="forecastLoc = 'Bea'">Bea</PillBtn>
        <span class="text-gray-300">·</span>
        <PillBtn :active="weekKey === 'this'" @click="weekKey = 'this'">This week</PillBtn>
        <PillBtn :active="weekKey === 'next'" @click="weekKey = 'next'">Next week</PillBtn>
      </template>
      <span class="text-gray-300">·</span>
      <PillBtn :active="team === 'total'" @click="team = 'total'">Total</PillBtn>
      <PillBtn :active="team === 'kitchen'" @click="team = 'kitchen'">Kitchen</PillBtn>
      <PillBtn :active="team === 'service'" @click="team = 'service'">Service</PillBtn>
    </div>

    <!-- Column section selector -->
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium uppercase tracking-wide text-gray-500">Table columns</span>
      <PillBtn
        v-for="s in sectionOpts"
        :key="s.id"
        :active="tableSection === s.id"
        @click="tableSection = s.id"
      >
        {{ s.label }}
      </PillBtn>
    </div>

    <!-- KPI (hidden when Summary KPIs are embedded above) -->
    <section v-if="!hideKpis" id="kpi" class="scroll-mt-14 space-y-3">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          v-for="k in activeKpis"
          :key="k.label"
          :label="k.label"
          :value="k.value"
          :planned-value="k.plannedValue"
          :tone="k.tone"
        />
      </div>
      <div class="grid gap-3 sm:grid-cols-3">
        <KpiCard v-for="k in bandKpis" :key="k.label" :label="k.label" :value="k.value" />
      </div>
    </section>

    <!-- Day table -->
    <section id="day-table" class="scroll-mt-14 space-y-2">
      <h2 class="text-lg font-semibold text-gray-900">{{ tableTitle }}</h2>
      <div class="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table class="min-w-full border-collapse text-left text-xs sm:text-sm">
          <thead class="sticky top-0 bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
            <tr>
              <th
                v-for="h in visibleHeaders"
                :key="h.key"
                class="whitespace-nowrap border-b border-gray-200 px-3 py-2 font-medium"
                :class="h.align === 'right' ? 'text-right' : 'text-left'"
              >
                {{ h.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, i) in visibleRows"
              :key="i"
              class="border-b border-gray-100 last:border-0"
              :class="rowToneClass(rowTones[i], i)"
            >
              <td
                v-for="cell in row"
                :key="cell.key"
                class="px-3 py-2 align-top"
                :class="cell.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'text-left max-w-[14rem]'"
              >
                {{ cell.value }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-xs text-gray-500">{{ tableCaption }}</p>
    </section>

    <!-- More / scoreboard (results only) -->
    <section v-if="tab === 'results'" id="more" class="scroll-mt-14 space-y-3">
      <h2 class="text-lg font-semibold text-gray-900">Scoreboard — all periods</h2>
      <div class="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table class="min-w-full text-sm">
          <thead class="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
            <tr>
              <th class="px-3 py-2 text-left">Period</th>
              <th class="px-3 py-2 text-right">Revenue</th>
              <th class="px-3 py-2 text-right">Hours</th>
              <th class="px-3 py-2 text-right">€/h</th>
              <th class="px-3 py-2 text-right">Max @ €{{ target }}</th>
              <th class="px-3 py-2 text-right">Gap hours</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in scoreboard" :key="r.label" class="border-t border-gray-100">
              <td class="px-3 py-2">{{ r.label }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ r.rev }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ r.hours }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ r.prod }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ r.maxH }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ r.gap }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <div v-else id="more" class="scroll-mt-14 text-xs text-gray-500">
      Forecast uses 4-week weekday averages for projected revenue. Cut flex first when gap or labor % is high.
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingApp
 * @created: 2026-11-03T18:15:00.000Z
 * @last-modified: 2026-11-03T18:45:00.000Z
 * @description: Staff briefing Results/Forecast HTML with column-section selector
 * @last-fix: [2026-11-03] Header page nav + in-page scroll nav
 * @exports-to:
 * ✓ pages/daily-briefing/index.vue
 */
import snapshot from '~/utils/staffBriefing/staffBriefingSnapshot.json'
import {
  staffBriefingDayLabel,
  staffBriefingEur,
  staffBriefingHrs,
  staffBriefingJoinNames,
  staffBriefingPct,
} from '~/utils/staffBriefing/format'

type TabId = 'landing' | 'results' | 'forecast'

const props = withDefaults(defineProps<{ hideKpis?: boolean }>(), { hideKpis: false })
const hideKpis = computed(() => props.hideKpis)
type LocFilter = 'All' | 'VKB' | 'Bea'
type TeamFilter = 'total' | 'kitchen' | 'service'
type TableSection = 'overview' | 'hours' | 'labor' | 'people' | 'all'
type SectionId = 'kpi' | 'day-table' | 'more'
type Tone = 'danger' | 'warning' | 'success' | 'info' | undefined

type ColDef = { key: string; label: string; align: 'left' | 'right'; sections: TableSection[] }

const PillBtn = defineComponent({
  props: { active: { type: Boolean, default: false } },
  emits: ['click'],
  setup(props, { slots, emit }) {
    return () =>
      h(
        'button',
        {
          type: 'button',
          class: [
            'rounded-full px-2.5 py-1 text-xs font-medium',
            props.active ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50',
          ],
          onClick: () => emit('click'),
        },
        slots.default?.(),
      )
  },
})

const KpiCard = defineComponent({
  props: {
    label: { type: String, required: true },
    value: { type: String, required: true },
    plannedValue: { type: String, default: undefined },
    tone: { type: String as () => Tone, default: undefined },
  },
  setup(props) {
    return () =>
      h('div', { class: 'rounded-lg border border-gray-200 bg-white p-3 shadow-sm' }, [
        h(
          'div',
          {
            class: [
              'text-lg font-semibold tabular-nums',
              props.tone === 'danger'
                ? 'text-red-700'
                : props.tone === 'warning'
                  ? 'text-amber-700'
                  : props.tone === 'success'
                    ? 'text-emerald-700'
                    : props.tone === 'info'
                      ? 'text-sky-700'
                      : 'text-gray-900',
            ],
          },
          [
            h('span', props.value),
            props.plannedValue
              ? h('span', { class: 'ml-1.5 text-sm font-medium text-gray-400' }, `→ ${props.plannedValue}`)
              : null,
          ],
        ),
        h('div', { class: 'mt-0.5 text-xs text-gray-500' }, props.label),
      ])
  },
})

const target = snapshot.target as number
const periods = snapshot.PERIODS as Array<{
  key: string
  label: string
  range: string
  All: PeriodLoc
  VKB: PeriodLoc
  Bea: PeriodLoc
}>
type PeriodLoc = {
  rev: number
  food: number
  bev: number
  hours: number
  k: { ftH: number; flexH: number }
  s: { ftH: number; flexH: number }
}

const planVsActual = snapshot.PLAN_VS_ACTUAL as Record<string, Record<string, DayRow[]>>
const dayPlans = snapshot.DAY_PLANS as Record<'this' | 'next', Record<'VKB' | 'Bea', PlanDay[]>>
const avg4 = snapshot.AVG4 as Record<string, Record<string, { rev: number; food: number; bev: number }>>
const planMeta = snapshot.PLANS as Array<{ key: string; label: string; range: string }>

type DayRow = Record<string, number | string>
type PlanDay = Record<string, number | string>

const locFilters: LocFilter[] = ['All', 'VKB', 'Bea']
const sectionOpts: Array<{ id: TableSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'hours', label: 'Hours' },
  { id: 'labor', label: 'Labor €' },
  { id: 'people', label: 'People' },
  { id: 'all', label: 'All columns' },
]
const sectionNav = computed((): Array<{ id: SectionId; label: string }> => {
  const items: Array<{ id: SectionId; label: string }> = []
  if (!hideKpis.value) items.push({ id: 'kpi', label: 'KPI' })
  items.push({ id: 'day-table', label: 'Day table' }, { id: 'more', label: 'More' })
  return items
})

const tab = useState<TabId>('dailyBriefingView', () => 'landing')
const loc = ref<LocFilter>('All')
const periodKey = ref(periods[0]?.key ?? 'w1')
const forecastLoc = ref<'VKB' | 'Bea'>('VKB')
const weekKey = ref<'this' | 'next'>('this')
const team = ref<TeamFilter>('total')
const tableSection = ref<TableSection>('overview')
const activeSection = ref<SectionId>(hideKpis.value ? 'day-table' : 'kpi')

function scrollToSection(id: SectionId): void {
  activeSection.value = id
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

watch(tab, () => {
  activeSection.value = hideKpis.value ? 'day-table' : 'kpi'
  document.getElementById('briefing-scroll')?.scrollTo({ top: 0 })
})

const snapshotDate = computed(() => String(snapshot.generatedAt ?? '').slice(0, 10))
const teamLabel = computed(() =>
  team.value === 'total' ? 'Total' : team.value === 'kitchen' ? 'Kitchen' : 'Service',
)

function rowToneClass(tone: Tone, i: number): string {
  if (tone === 'danger') return 'bg-red-50/80'
  if (tone === 'warning') return 'bg-amber-50/70'
  if (tone === 'success') return 'bg-emerald-50/60'
  return i % 2 === 1 ? 'bg-gray-50/50' : ''
}

const resultsModel = computed(() => {
  const period = periods.find((p) => p.key === periodKey.value) ?? periods[0]
  const block = period[loc.value]
  const rev = team.value === 'kitchen' ? block.food : team.value === 'service' ? block.bev : block.rev
  const days = planVsActual[periodKey.value]?.[loc.value] ?? []
  const mapped = days.map((d) => mapResultsDay(d, team.value, rev))
  return { period, rev, days: mapped }
})

const forecastModel = computed(() => {
  const plan = planMeta.find((p) => p.key === weekKey.value)!
  const days = dayPlans[weekKey.value][forecastLoc.value]
  const avg = avg4[forecastLoc.value]
  const mapped = days.map((d) => mapForecastDay(d, team.value, avg))
  const weekRev = mapped.reduce((s, d) => s + d.dayRev, 0)
  return { plan, days: mapped, weekRev }
})

type MappedDay = {
  date: string
  wd: string
  dayRev: number
  planProd: number
  actProd: number
  planned: number
  actual: number
  costP: number
  costA: number
  laborPerH: number
  laborPct: number
  gapPA: number
  gapH: number
  workersP: number
  workersA: number
  maxH: number
  ftP: number
  fxP: number
  flexAllowed: number
  ftDetail: string
  fxDetail: string
  ftHP: number
  ptHP: number
  zzpHP: number
  ftHA: number
  ptHA: number
  zzpHA: number
  ftCP: number
  ptCP: number
  zzpCP: number
  ftCA: number
  ptCA: number
  zzpCA: number
  note: string
  tone: Tone
}

function n(v: number | string | undefined): number {
  return typeof v === 'number' ? v : Number(v) || 0
}
function s(v: number | string | undefined): string {
  return typeof v === 'string' ? v : '—'
}

function mapResultsDay(d: DayRow, teamF: TeamFilter, _weekRev: number): MappedDay {
  const dayRev = teamF === 'kitchen' ? n(d.food) : teamF === 'service' ? n(d.bev) : n(d.rev)
  const ftP = teamF === 'kitchen' ? n(d.kFtP) : teamF === 'service' ? n(d.sFtP) : n(d.kFtP) + n(d.sFtP)
  const fxP = teamF === 'kitchen' ? n(d.kFxP) : teamF === 'service' ? n(d.sFxP) : n(d.kFxP) + n(d.sFxP)
  const ftA = teamF === 'kitchen' ? n(d.kFtA) : teamF === 'service' ? n(d.sFtA) : n(d.kFtA) + n(d.sFtA)
  const fxA = teamF === 'kitchen' ? n(d.kFxA) : teamF === 'service' ? n(d.sFxA) : n(d.kFxA) + n(d.sFxA)
  const costP = teamF === 'kitchen' ? n(d.kCostP) : teamF === 'service' ? n(d.sCostP) : n(d.costP)
  const costA = teamF === 'kitchen' ? n(d.kCostA) : teamF === 'service' ? n(d.sCostA) : n(d.costA)
  const planned = ftP + fxP
  const actual = ftA + fxA
  const planProd = planned > 0 ? Math.round(dayRev / planned) : 0
  const actProd = actual > 0 ? Math.round(dayRev / actual) : 0
  const laborPerH = actual > 0 ? Math.round(costA / actual) : 0
  const laborPct = dayRev > 0 ? (costA / dayRev) * 100 : 0
  const gapPA = actual - planned
  const maxH = dayRev / target
  const workersP = teamF === 'kitchen' ? n(d.kWorkersP) : teamF === 'service' ? n(d.sWorkersP) : n(d.workersP)
  const workersA = teamF === 'kitchen' ? n(d.kWorkersA) : teamF === 'service' ? n(d.sWorkersA) : n(d.workersA)
  const bands =
    teamF === 'kitchen'
      ? {
          ftHP: n(d.kFtHP),
          ptHP: n(d.kPtHP),
          zzpHP: n(d.kZzpHP),
          ftHA: n(d.kFtHA),
          ptHA: n(d.kPtHA),
          zzpHA: n(d.kZzpHA),
          ftCP: n(d.kFtCP),
          ptCP: n(d.kPtCP),
          zzpCP: n(d.kZzpCP),
          ftCA: n(d.kFtCA),
          ptCA: n(d.kPtCA),
          zzpCA: n(d.kZzpCA),
        }
      : teamF === 'service'
        ? {
            ftHP: n(d.sFtHP),
            ptHP: n(d.sPtHP),
            zzpHP: n(d.sZzpHP),
            ftHA: n(d.sFtHA),
            ptHA: n(d.sPtHA),
            zzpHA: n(d.sZzpHA),
            ftCP: n(d.sFtCP),
            ptCP: n(d.sPtCP),
            zzpCP: n(d.sZzpCP),
            ftCA: n(d.sFtCA),
            ptCA: n(d.sPtCA),
            zzpCA: n(d.sZzpCA),
          }
        : {
            ftHP: n(d.ftHP),
            ptHP: n(d.ptHP),
            zzpHP: n(d.zzpHP),
            ftHA: n(d.ftHA),
            ptHA: n(d.ptHA),
            zzpHA: n(d.zzpHA),
            ftCP: n(d.ftCP),
            ptCP: n(d.ptCP),
            zzpCP: n(d.zzpCP),
            ftCA: n(d.ftCA),
            ptCA: n(d.ptCA),
            zzpCA: n(d.zzpCA),
          }
  const ftPN = teamF === 'kitchen' ? s(d.kFtPN) : teamF === 'service' ? s(d.sFtPN) : staffBriefingJoinNames(s(d.kFtPN), s(d.sFtPN))
  const fxPN = teamF === 'kitchen' ? s(d.kFxPN) : teamF === 'service' ? s(d.sFxPN) : staffBriefingJoinNames(s(d.kFxPN), s(d.sFxPN))
  const ftAN = teamF === 'kitchen' ? s(d.kFtAN) : teamF === 'service' ? s(d.sFtAN) : staffBriefingJoinNames(s(d.kFtAN), s(d.sFtAN))
  const fxAN = teamF === 'kitchen' ? s(d.kFxAN) : teamF === 'service' ? s(d.sFxAN) : staffBriefingJoinNames(s(d.kFxAN), s(d.sFxAN))
  const tone: Tone =
    laborPct > 35 || gapPA > 5 ? 'danger' : laborPct > 28 || gapPA > 1 ? 'warning' : gapPA < -1 ? 'success' : undefined
  const note =
    laborPct > 35
      ? `Labor heavy ${staffBriefingPct(laborPct)}`
      : gapPA > 1
        ? `Worked +${staffBriefingHrs(gapPA)} vs plan`
        : gapPA < -1
          ? `Under plan by ${staffBriefingHrs(-gapPA)}`
          : 'OK'
  return {
    date: s(d.date),
    wd: s(d.wd),
    dayRev,
    planProd,
    actProd,
    planned,
    actual,
    costP,
    costA,
    laborPerH,
    laborPct,
    gapPA,
    gapH: gapPA,
    workersP,
    workersA,
    maxH,
    ftP,
    fxP,
    flexAllowed: Math.max(0, maxH - ftP),
    ftDetail: ftPN === ftAN ? ftPN : `P: ${ftPN} → A: ${ftAN}`,
    fxDetail: fxPN === fxAN ? fxPN : `P: ${fxPN} → A: ${fxAN}`,
    ...bands,
    note,
    tone,
  }
}

function mapForecastDay(
  d: PlanDay,
  teamF: TeamFilter,
  avg: Record<string, { rev: number; food: number; bev: number }>,
): MappedDay {
  const wd = s(d.wd)
  const food = avg[wd]?.food ?? 0
  const bev = avg[wd]?.bev ?? 0
  const totalRev = avg[wd]?.rev ?? 0
  const dayRev = teamF === 'kitchen' ? food : teamF === 'service' ? bev : totalRev
  const ftP = teamF === 'kitchen' ? n(d.kFt) : teamF === 'service' ? n(d.sFt) : n(d.kFt) + n(d.sFt)
  const fxP = teamF === 'kitchen' ? n(d.kFx) : teamF === 'service' ? n(d.sFx) : n(d.kFx) + n(d.sFx)
  const costP = teamF === 'kitchen' ? n(d.kCostP) : teamF === 'service' ? n(d.sCostP) : n(d.costP)
  const planned = ftP + fxP
  const maxH = dayRev / target
  const planProd = planned > 0 ? Math.round(dayRev / planned) : 0
  const laborPerH = planned > 0 ? Math.round(costP / planned) : 0
  const laborPct = dayRev > 0 ? (costP / dayRev) * 100 : 0
  const gapH = planned - maxH
  const workersP = teamF === 'kitchen' ? n(d.kWorkersP) : teamF === 'service' ? n(d.sWorkersP) : n(d.workersP)
  const bands =
    teamF === 'kitchen'
      ? { ftHP: n(d.kFtHP), ptHP: n(d.kPtHP), zzpHP: n(d.kZzpHP), ftCP: n(d.kFtCP), ptCP: n(d.kPtCP), zzpCP: n(d.kZzpCP) }
      : teamF === 'service'
        ? { ftHP: n(d.sFtHP), ptHP: n(d.sPtHP), zzpHP: n(d.sZzpHP), ftCP: n(d.sFtCP), ptCP: n(d.sPtCP), zzpCP: n(d.sZzpCP) }
        : { ftHP: n(d.ftHP), ptHP: n(d.ptHP), zzpHP: n(d.zzpHP), ftCP: n(d.ftCP), ptCP: n(d.ptCP), zzpCP: n(d.zzpCP) }
  const ftNames = teamF === 'kitchen' ? s(d.kFtN) : teamF === 'service' ? s(d.sFtN) : staffBriefingJoinNames(s(d.kFtN), s(d.sFtN))
  const fxNames = teamF === 'kitchen' ? s(d.kFxN) : teamF === 'service' ? s(d.sFxN) : staffBriefingJoinNames(s(d.kFxN), s(d.sFxN))
  const tone: Tone =
    laborPct > 35 || gapH > 5 ? 'danger' : laborPct > 28 || gapH > 1 ? 'warning' : gapH < -1 ? 'success' : undefined
  const note =
    laborPct > 35
      ? `Labor heavy ${staffBriefingPct(laborPct)}`
      : gapH > 1
        ? `Cut ${staffBriefingHrs(Math.min(gapH, fxP))} flex`
        : gapH < -1
          ? `Room +${staffBriefingHrs(-gapH)}`
          : 'OK'
  return {
    date: s(d.date),
    wd,
    dayRev,
    planProd,
    actProd: planProd,
    planned,
    actual: planned,
    costP,
    costA: costP,
    laborPerH,
    laborPct,
    gapPA: gapH,
    gapH,
    workersP,
    workersA: workersP,
    maxH,
    ftP,
    fxP,
    flexAllowed: Math.max(0, maxH - ftP),
    ftDetail: ftNames,
    fxDetail: fxNames,
    ftHP: bands.ftHP,
    ptHP: bands.ptHP,
    zzpHP: bands.zzpHP,
    ftHA: 0,
    ptHA: 0,
    zzpHA: 0,
    ftCP: bands.ftCP,
    ptCP: bands.ptCP,
    zzpCP: bands.zzpCP,
    ftCA: 0,
    ptCA: 0,
    zzpCA: 0,
    note,
    tone,
  }
}

const activeDays = computed(() => (tab.value === 'results' ? resultsModel.value.days : forecastModel.value.days))

const activeKpis = computed(() => {
  if (tab.value === 'results') {
    const { rev, days, period } = resultsModel.value
    const planned = days.reduce((s, d) => s + d.planned, 0)
    const actual = days.reduce((s, d) => s + d.actual, 0)
    const costA = days.reduce((s, d) => s + d.costA, 0)
    const planProd = planned > 0 ? Math.round(rev / planned) : 0
    const actProd = actual > 0 ? Math.round(rev / actual) : 0
    const costP = days.reduce((s, d) => s + d.costP, 0)
    const laborPct = rev > 0 ? (costA / rev) * 100 : 0
    const laborPctP = rev > 0 ? (costP / rev) * 100 : 0
    const laborPerH = actual > 0 ? Math.round(costA / actual) : 0
    return [
      {
        label: `${loc.value} · ${period.label} · ${teamLabel.value} rev`,
        value: staffBriefingEur(rev),
        plannedValue: undefined as string | undefined,
        tone: undefined as Tone,
      },
      {
        label: `Productivity actual → plan (goal €${target})`,
        value: `€${actProd}/h`,
        plannedValue: `€${planProd}/h plan`,
        tone: (actProd < target - 2 ? 'danger' : actProd > target + 2 ? 'success' : undefined) as Tone,
      },
      {
        label: `Labor % · cost/h (act ${staffBriefingEur(costA)})`,
        value: `${staffBriefingPct(laborPct)} · €${laborPerH}/h`,
        plannedValue: `${staffBriefingPct(laborPctP)} plan`,
        tone: (laborPct > 35 ? 'danger' : laborPct > 28 ? 'warning' : 'success') as Tone,
      },
      {
        label: `Hours actual → plan`,
        value: staffBriefingHrs(actual),
        plannedValue: `${staffBriefingHrs(planned)} plan`,
        tone: (actual - planned > 1 ? 'danger' : actual - planned < -1 ? 'info' : 'success') as Tone,
      },
    ]
  }
  const { days, weekRev, plan } = forecastModel.value
  const planned = days.reduce((s, d) => s + d.planned, 0)
  const costP = days.reduce((s, d) => s + d.costP, 0)
  const planProd = planned > 0 ? Math.round(weekRev / planned) : 0
  const laborPct = weekRev > 0 ? (costP / weekRev) * 100 : 0
  const laborPerH = planned > 0 ? Math.round(costP / planned) : 0
  const maxH = weekRev / target
  const gap = planned - maxH
  return [
    { label: `${forecastLoc.value} · ${plan.label} · expected rev`, value: staffBriefingEur(weekRev), tone: undefined as Tone },
    {
      label: 'Productivity planned vs goal',
      value: `€${planProd}/h vs €${target}/h`,
      tone: (planProd < target - 2 ? 'danger' : planProd > target + 2 ? 'success' : undefined) as Tone,
    },
    {
      label: `Labor % · cost/h (${staffBriefingEur(costP)})`,
      value: `${staffBriefingPct(laborPct)} · €${laborPerH}/h`,
      tone: (laborPct > 35 ? 'danger' : laborPct > 28 ? 'warning' : 'success') as Tone,
    },
    {
      label: gap > 1 ? `Cut hours (~${staffBriefingEur(gap * target)} @ €${target})` : 'Hours vs target',
      value: gap > 1 ? `+${staffBriefingHrs(gap)}` : staffBriefingHrs(gap),
      tone: (gap > 1 ? 'danger' : gap < -1 ? 'info' : 'success') as Tone,
    },
  ]
})

const bandKpis = computed(() => {
  const days = activeDays.value
  const isResults = tab.value === 'results'
  const ftH = days.reduce((s, d) => s + (isResults ? d.ftHA : d.ftHP), 0)
  const ptH = days.reduce((s, d) => s + (isResults ? d.ptHA : d.ptHP), 0)
  const zzpH = days.reduce((s, d) => s + (isResults ? d.zzpHA : d.zzpHP), 0)
  const ftC = days.reduce((s, d) => s + (isResults ? d.ftCA : d.ftCP), 0)
  const ptC = days.reduce((s, d) => s + (isResults ? d.ptCA : d.ptCP), 0)
  const zzpC = days.reduce((s, d) => s + (isResults ? d.zzpCA : d.zzpCP), 0)
  const ftHP = days.reduce((s, d) => s + d.ftHP, 0)
  const ptHP = days.reduce((s, d) => s + d.ptHP, 0)
  const zzpHP = days.reduce((s, d) => s + d.zzpHP, 0)
  const ftCP = days.reduce((s, d) => s + d.ftCP, 0)
  const ptCP = days.reduce((s, d) => s + d.ptCP, 0)
  const zzpCP = days.reduce((s, d) => s + d.zzpCP, 0)
  if (isResults) {
    return [
      { label: `FT actual (plan ${staffBriefingHrs(ftHP)} · ${staffBriefingEur(ftCP)})`, value: `${staffBriefingHrs(ftH)} · ${staffBriefingEur(ftC)}` },
      { label: `PT / nul-uren actual (plan ${staffBriefingHrs(ptHP)} · ${staffBriefingEur(ptCP)})`, value: `${staffBriefingHrs(ptH)} · ${staffBriefingEur(ptC)}` },
      { label: `ZZP actual (plan ${staffBriefingHrs(zzpHP)} · ${staffBriefingEur(zzpCP)})`, value: `${staffBriefingHrs(zzpH)} · ${staffBriefingEur(zzpC)}` },
    ]
  }
  return [
    { label: 'FT planned hours · cost', value: `${staffBriefingHrs(ftH)} · ${staffBriefingEur(ftC)}` },
    { label: 'PT / nul-uren planned hours · cost', value: `${staffBriefingHrs(ptH)} · ${staffBriefingEur(ptC)}` },
    { label: 'ZZP planned hours · cost', value: `${staffBriefingHrs(zzpH)} · ${staffBriefingEur(zzpC)}` },
  ]
})

const resultsCols: ColDef[] = [
  { key: 'day', label: 'Day', align: 'left', sections: ['overview', 'hours', 'labor', 'people', 'all'] },
  { key: 'rev', label: 'Rev · prod P→A', align: 'right', sections: ['overview', 'all'] },
  { key: 'wp', label: 'Workers P', align: 'right', sections: ['overview', 'people', 'all'] },
  { key: 'wa', label: 'Workers A', align: 'right', sections: ['overview', 'people', 'all'] },
  { key: 'ph', label: 'Planned hours', align: 'right', sections: ['hours', 'all'] },
  { key: 'ah', label: 'Actual hours', align: 'right', sections: ['hours', 'all'] },
  { key: 'pc', label: 'Planned labor €', align: 'right', sections: ['labor', 'all'] },
  { key: 'ac', label: 'Actual labor €', align: 'right', sections: ['labor', 'all'] },
  { key: 'cph', label: 'Labor €/h', align: 'right', sections: ['labor', 'overview', 'all'] },
  { key: 'lp', label: 'Labor %', align: 'right', sections: ['labor', 'overview', 'all'] },
  { key: 'th', label: 'Target hours', align: 'right', sections: ['hours', 'all'] },
  { key: 'ftp', label: 'FT planned', align: 'right', sections: ['people', 'all'] },
  { key: 'ftd', label: 'FT details', align: 'left', sections: ['people', 'all'] },
  { key: 'fxp', label: 'Flex planned', align: 'right', sections: ['people', 'all'] },
  { key: 'fxd', label: 'Flex details', align: 'left', sections: ['people', 'all'] },
  { key: 'gap', label: 'Gap hours', align: 'right', sections: ['overview', 'hours', 'all'] },
  { key: 'note', label: 'Note', align: 'left', sections: ['overview', 'all'] },
]

const forecastCols: ColDef[] = [
  { key: 'day', label: 'Day', align: 'left', sections: ['overview', 'hours', 'labor', 'people', 'all'] },
  { key: 'rev', label: 'Proj rev · €/h', align: 'right', sections: ['overview', 'all'] },
  { key: 'wp', label: 'Workers', align: 'right', sections: ['overview', 'people', 'all'] },
  { key: 'ph', label: 'Planned hours', align: 'right', sections: ['hours', 'all'] },
  { key: 'pc', label: 'Planned labor €', align: 'right', sections: ['labor', 'all'] },
  { key: 'cph', label: 'Labor €/h', align: 'right', sections: ['labor', 'overview', 'all'] },
  { key: 'lp', label: 'Labor %', align: 'right', sections: ['labor', 'overview', 'all'] },
  { key: 'th', label: 'Target hours', align: 'right', sections: ['hours', 'all'] },
  { key: 'ftp', label: 'FT planned', align: 'right', sections: ['people', 'all'] },
  { key: 'ftd', label: 'FT details', align: 'left', sections: ['people', 'all'] },
  { key: 'fxp', label: 'Flex planned', align: 'right', sections: ['people', 'all'] },
  { key: 'fxd', label: 'Flex details', align: 'left', sections: ['people', 'all'] },
  { key: 'fxa', label: 'Flex allowed', align: 'right', sections: ['hours', 'people', 'all'] },
  { key: 'gap', label: 'Gap hours', align: 'right', sections: ['overview', 'hours', 'all'] },
  { key: 'note', label: 'Fix', align: 'left', sections: ['overview', 'all'] },
]

const visibleHeaders = computed(() => {
  const cols = tab.value === 'results' ? resultsCols : forecastCols
  const sec = tableSection.value
  return cols.filter((c) => c.sections.includes(sec))
})

function cellMap(d: MappedDay, isForecast: boolean): Record<string, string> {
  return {
    day: staffBriefingDayLabel(d.date, d.wd),
    rev: isForecast
      ? `${staffBriefingEur(d.dayRev)} · €${d.planProd}/h`
      : `${staffBriefingEur(d.dayRev)} · P €${d.planProd}/h · A €${d.actProd}/h`,
    wp: String(d.workersP),
    wa: String(d.workersA),
    ph: staffBriefingHrs(d.planned),
    ah: staffBriefingHrs(d.actual),
    pc: staffBriefingEur(d.costP),
    ac: staffBriefingEur(d.costA),
    cph: `€${d.laborPerH}/h`,
    lp: staffBriefingPct(d.laborPct),
    th: staffBriefingHrs(d.maxH),
    ftp: staffBriefingHrs(d.ftP),
    ftd: d.ftDetail,
    fxp: staffBriefingHrs(d.fxP),
    fxd: d.fxDetail,
    fxa: staffBriefingHrs(d.flexAllowed),
    gap: d.gapH > 0.5 ? `+${staffBriefingHrs(d.gapH)}` : staffBriefingHrs(d.gapH),
    note: d.note,
  }
}

const visibleRows = computed(() => {
  const headers = visibleHeaders.value
  const isForecast = tab.value === 'forecast'
  return activeDays.value.map((d) => {
    const map = cellMap(d, isForecast)
    return headers.map((h) => ({ key: h.key, value: map[h.key] ?? '—', align: h.align }))
  })
})

const rowTones = computed(() => activeDays.value.map((d) => d.tone))

const tableTitle = computed(() => {
  if (tab.value === 'results') {
    const p = resultsModel.value.period
    return `${loc.value} · ${p.label} · ${teamLabel.value} — day by day`
  }
  return `${forecastLoc.value} · ${forecastModel.value.plan.label} · ${teamLabel.value} — day by day`
})

const tableCaption = computed(() =>
  tab.value === 'results'
    ? 'Workers = unique people. FT ≥32h contract · PT = nul-uren / <32 · ZZP = zzp. Use column pills to focus.'
    : 'Projected rev = 4-week weekday average. Gap = planned − target hours. Use column pills to focus.',
)

const scoreboard = computed(() =>
  periods.map((p) => {
    const b = p[loc.value]
    const r = team.value === 'kitchen' ? b.food : team.value === 'service' ? b.bev : b.rev
    const lab = team.value === 'kitchen' ? b.k : team.value === 'service' ? b.s : null
    const h = team.value === 'total' ? b.hours : lab ? lab.ftH + lab.flexH : 0
    const pr = h > 0 ? Math.round(r / h) : 0
    const maxH = r / target
    const gap = h - maxH
    return {
      label: p.label,
      rev: staffBriefingEur(r),
      hours: staffBriefingHrs(h),
      prod: `€${pr}/h`,
      maxH: staffBriefingHrs(maxH),
      gap: gap > 0 ? `+${staffBriefingHrs(gap)}` : staffBriefingHrs(gap),
    }
  }),
)

</script>
