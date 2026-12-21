<template>
  <DailyOpsInboxPageShell :title="title" :title-after="titleAfterLine" :description="description">
    <UAlert v-if="error" color="error" :title="String(error)" />

    <div v-else-if="pending" class="space-y-3">
      <USkeleton class="h-10 w-full rounded-lg" />
      <USkeleton class="h-64 w-full rounded-lg" />
    </div>

    <template v-else-if="payload?.success && payload.data">
      <UCard class="border-2 border-gray-900 bg-white">
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-sm font-medium text-gray-500">Source</p>
              <p class="font-mono text-sm">{{ payload.data.collectionName }}</p>
              <p class="mt-1 text-xs text-gray-500">
                <span v-if="payload.data.viewMode" class="mr-1 rounded bg-gray-100 px-1.5 py-0.5 font-medium text-gray-700">
                  {{ payload.data.viewMode }}
                </span>
                DB <span class="font-mono text-gray-700">{{ payload.data.mongoDatabase }}</span>
                <span class="text-gray-400"> · </span>
                Parsed inbox files (this type):
                <span class="font-semibold text-gray-700">{{ payload.data.parsedImportCount ?? '—' }}</span>
              </p>
            </div>
            <div class="text-sm text-gray-600">
              {{ payload.data.pagination.total }} row(s)
              <span class="text-gray-400">·</span>
              page {{ page }} / {{ payload.data.pagination.totalPages || 1 }}
              <span class="mt-1 block text-xs font-normal text-gray-500">
                Row count is total stored lines (flattened CSV lines), not “days in the file”. Use report date filters
                above to narrow by business day.
              </span>
            </div>
          </div>
        </template>

        <div
          v-if="showReportDateQuickPick"
          class="space-y-3 border-b border-gray-100 bg-gray-50/80 px-4 py-3"
        >
          <p class="text-xs text-gray-600">
            Filter by <span class="font-semibold">report date</span> (mapped
            <span class="font-mono">date</span> column, Europe/Amsterdam calendar day). Rows without
            <span class="font-mono">date</span> are hidden when a date is selected.
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <UButton
              size="xs"
              :variant="!reportDateQuery ? 'solid' : 'outline'"
              @click="setReportDate(null)"
            >
              All dates
            </UButton>
            <UButton
              size="xs"
              :variant="reportDateQuery === todayYmd ? 'solid' : 'outline'"
              @click="setReportDate(todayYmd)"
            >
              Today
            </UButton>
            <UButton
              size="xs"
              :variant="reportDateQuery === yesterdayYmd ? 'solid' : 'outline'"
              @click="setReportDate(yesterdayYmd)"
            >
              Yesterday
            </UButton>
          </div>
          <div>
            <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Last</p>
            <div class="flex flex-wrap gap-2">
              <UButton
                v-for="slot in earlierSlots"
                :key="slot.ymd"
                size="xs"
                :variant="reportDateQuery === slot.ymd ? 'solid' : 'outline'"
                @click="setReportDate(slot.ymd)"
              >
                {{ slot.label }}
              </UButton>
            </div>
          </div>
        </div>

        <div v-if="payload.data.rows.length === 0" class="space-y-3 py-8 text-center text-sm text-gray-600">
          <p>No rows in <span class="font-mono text-gray-900">{{ payload.data.collectionName }}</span>.</p>
          <p
            v-if="(payload.data.parsedImportCount ?? 0) > 0 && payload.data.viewMode === 'mapped'"
            class="mx-auto max-w-lg text-amber-900"
          >
            There are {{ payload.data.parsedImportCount }} parsed inbox attachment(s) of this type in
            <span class="font-mono">parseddatas</span>, but nothing was written to the mapped collection. That usually
            means required CSV columns did not match (mapping dropped every row). Use the default
            <span class="font-semibold">attachment</span> view for exact file columns.
          </p>
          <p
            v-else-if="(payload.data.parsedImportCount ?? 0) > 0 && payload.data.viewMode === 'attachment'"
            class="mx-auto max-w-lg text-amber-900"
          >
            Parsed imports exist but no row objects were found (check
            <span class="font-mono">data.rows</span> on parsed documents).
          </p>
          <p v-else-if="(payload.data.parsedImportCount ?? 0) > 0" class="mx-auto max-w-lg text-amber-900">
            There are {{ payload.data.parsedImportCount }} parsed import(s); nothing matched this view yet.
          </p>
          <p v-else class="mx-auto max-w-lg text-gray-500">
            No parsed imports of this type in this database (<span class="font-mono">{{ payload.data.mongoDatabase }}</span>).
            Confirm <span class="font-mono">MONGODB_URI</span> matches the environment where Gmail sync ran, then sync or upload again.
          </p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full min-w-max border-collapse text-left text-sm">
            <thead>
              <tr class="border-b-2 border-gray-200">
                <th
                  v-for="col in displayColumns"
                  :key="col"
                  class="sticky top-0 bg-white px-3 py-2 font-semibold text-gray-900"
                >
                  {{ col }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, ri) in payload.data.rows" :key="ri" class="border-b border-gray-100">
                <td
                  v-for="col in displayColumns"
                  :key="col"
                  class="max-w-xs truncate px-3 py-1.5 font-mono text-xs text-gray-800"
                  :title="String(cellValue(rowRecord(row), col))"
                >
                  {{ formatCell(cellValue(rowRecord(row), col)) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="payload.data.pagination.totalPages > 1" class="mt-4 flex justify-center gap-2">
          <UButton variant="outline" :disabled="page <= 1" @click="page--">
            Previous
          </UButton>
          <UButton variant="outline" :disabled="!payload.data.pagination.hasMore" @click="page++">
            Next
          </UButton>
        </div>
      </UCard>
    </template>
  </DailyOpsInboxPageShell>
</template>

<script setup lang="ts">
import type { InboxImportTableApiResponse } from '~/composables/useInboxApi'
import { amsterdamTodayYmd, amsterdamYmdForOffset, weekdayShortForYmd } from '~/utils/inbox/importTableQuickDates'

const props = defineProps<{
  /** Dedicated inbox API path, e.g. /api/inbox/eitje/hours */
  apiPath: string
  title: string
  description?: string
}>()

const route = useRoute()
const router = useRouter()
const page = ref(1)
const limit = 50

const viewFromQuery = computed(() => {
  const v = route.query.view
  return v === 'mapped' ? ('mapped' as const) : undefined
})

const reportDateQuery = computed(() => {
  const r = route.query.reportDate
  return typeof r === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r) ? r : ''
})

/** Eitje hours/contracts/finance default to attachment rows until ?view=mapped — reportDate only applies to mapped collections. */
const showReportDateQuickPick = computed(() => {
  if (!props.apiPath.includes('/eitje/')) return true
  return viewFromQuery.value === 'mapped'
})

const todayYmd = computed(() => amsterdamTodayYmd())
const yesterdayYmd = computed(() => amsterdamYmdForOffset(-1))

const earlierSlots = computed(() =>
  [2, 3, 4, 5, 6, 7].map((off) => {
    const ymd = amsterdamYmdForOffset(-off)
    return { ymd, label: weekdayShortForYmd(ymd) }
  }),
)

function setReportDate(ymd: string | null) {
  page.value = 1
  const next: Record<string, string | string[] | undefined> = { ...route.query }
  next.page = '1'
  if (ymd) next.reportDate = ymd
  else delete next.reportDate
  void router.replace({ path: route.path, query: next as Record<string, string> })
}

function importTableQuery(): Record<string, string> {
  const q: Record<string, string> = { page: String(page.value), limit: String(limit) }
  if (viewFromQuery.value) q.view = viewFromQuery.value
  if (reportDateQuery.value) q.reportDate = reportDateQuery.value
  return q
}

const { data: payload, pending, error } = await useAsyncData(
  () => `inbox-import-${props.apiPath}-${page.value}-${viewFromQuery.value ?? ''}-${reportDateQuery.value}`,
  () => $fetch<InboxImportTableApiResponse>(props.apiPath, { query: importTableQuery() }),
  { watch: [page, () => props.apiPath, viewFromQuery, reportDateQuery] },
)

const displayColumns = computed(() => payload.value?.data.columns ?? [])

function formatShortImportDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const titleAfterLine = computed(() => {
  const r = payload.value?.data?.storedRowTimeRange
  if (!r?.maxParsedAt) return ''
  const lo = formatShortImportDate(r.minParsedAt)
  const hi = formatShortImportDate(r.maxParsedAt)
  if (lo && hi && lo !== hi) return `stored ${lo} – ${hi}`
  if (hi) return `latest stored ${hi}`
  return ''
})

function rowRecord(row: unknown): Record<string, unknown> {
  return row && typeof row === 'object' ? (row as Record<string, unknown>) : {}
}

function cellValue(row: Record<string, unknown>, col: string): unknown {
  return row[col]
}

function formatCell(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 200)
  const s = String(v)
  return s.length > 120 ? `${s.slice(0, 117)}…` : s
}
</script>
