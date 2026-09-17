<template>
  <DailyOpsDashboardShell>
    <UAlert v-if="error" color="error" :title="String(error)" />

    <div v-else class="space-y-6">
      <header class="space-y-1">
        <h1 class="text-[34px] font-extrabold leading-tight tracking-[-0.02em] text-gray-900">
          Daily Ops / {{ locationTitle }} / Products
        </h1>
        <p class="text-base text-gray-600">
          {{ dashboardQuery.period }}
        </p>
      </header>

      <div v-if="pending" class="space-y-4">
        <USkeleton class="h-10 w-72 rounded-lg" />
        <USkeleton class="h-64 w-full rounded-lg" />
      </div>

      <template v-else>
        <div v-if="categories?.length" class="grid gap-4 sm:grid-cols-2">
          <div class="rounded-lg border-2 border-gray-900 bg-white p-4">
            <h2 class="mb-3 text-sm font-semibold text-gray-900">Category mix</h2>
            <ChartsD3PieChartV2 :data="categoryPie" :width="320" :height="260" />
          </div>
          <div class="rounded-lg border-2 border-gray-900 bg-white p-4">
            <h2 class="mb-3 text-sm font-semibold text-gray-900">Categories</h2>
            <ul class="divide-y divide-gray-100 text-sm">
              <li v-for="c in categories" :key="c.name" class="flex items-center justify-between py-2">
                <span class="text-gray-700">{{ c.name }}</span>
                <span class="tabular-nums text-gray-900">{{ formatEur(c.revenue) }} <span class="text-gray-400">({{ c.pctOfTotal }}%)</span></span>
              </li>
            </ul>
          </div>
        </div>
        <p v-else class="text-sm text-gray-600">No category data for this period.</p>

        <div class="overflow-x-auto rounded-lg border-2 border-gray-900 bg-white">
          <h2 class="px-4 pt-4 text-sm font-semibold text-gray-900">Top {{ products?.length ?? 0 }} products</h2>
          <table v-if="products?.length" class="min-w-full text-sm">
            <thead class="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th class="px-3 py-2">Product</th>
                <th class="px-3 py-2 text-right">Revenue</th>
                <th class="px-3 py-2 text-right">Items</th>
                <th class="px-3 py-2 text-right">€/item</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in products" :key="p.productName" class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-900">{{ p.productName }}</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ formatEur(p.revenue) }}</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ p.itemsCount }}</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ formatEur(p.revenuePerItem) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="px-4 py-4 text-sm text-gray-600">No product data for this period.</p>
        </div>
      </template>
    </div>
  </DailyOpsDashboardShell>
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyOpsProductsPage
 * @last-modified: 2026-09-16T15:30:00.000Z
 * @description: Products page — category mix + top products from period-cache revenue endpoints
 * @last-fix: [2026-09-16] Replaced stub with real page reusing /api/daily-ops/revenue/categories + /products
 *   Prior: [2026-07-02] ADR-013 read-cache metadata (stub)
 * @adr-ref: ADR-004, ADR-010, ADR-013
 * @data-source: period-cache
 * @read-cache-json: daily_ops_period_cache · level=day (via revenue/categories + revenue/products)
 * @imports-data-from: GET /api/daily-ops/revenue/categories, GET /api/daily-ops/revenue/products
 */
import type { DailyOpsRevenueCategoryDto, DailyOpsRevenueProductRow } from '~/types/daily-ops-revenue'

definePageMeta({ keepalive: true })

type LocationRow = { _id: string; name: string }

const { dashboardQuery, locationId } = useDailyOpsDashboardRoute()
const { formatEur } = useDashboardEurFormat()
const { data: locationsRes } = await useFetch<{ success: boolean; data: LocationRow[] }>('/api/locations')

const locationTitle = computed(() => {
  if (!locationId.value) return 'All Locations'
  const rows = locationsRes.value?.data ?? []
  const hit = rows.find((row) => row._id === locationId.value)
  return hit?.name ?? 'Selected Location'
})

const {
  data: categories,
  pending: categoriesPending,
  error: categoriesError,
} = await useFetch<DailyOpsRevenueCategoryDto[]>('/api/daily-ops/revenue/categories', {
  query: dashboardQuery,
})

const {
  data: products,
  pending: productsPending,
  error: productsError,
} = await useFetch<DailyOpsRevenueProductRow[]>('/api/daily-ops/revenue/products', {
  query: computed(() => ({ ...dashboardQuery.value, limit: '20' })),
})

const pending = computed(() => categoriesPending.value || productsPending.value)
const error = computed(() => categoriesError.value || productsError.value)

const categoryPie = computed(() =>
  (categories.value ?? []).slice(0, 8).map((c) => ({ label: c.name, value: c.revenue })),
)
</script>
