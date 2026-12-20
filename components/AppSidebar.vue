<template>
  <aside
    class="shrink-0 border-r border-gray-200 bg-white flex flex-col h-full z-10 transition-[width] duration-200 ease-linear w-16 min-w-16 max-w-16"
    :class="{ '!w-48 !min-w-48 !max-w-48': !collapsed }"
  >
    <!-- Header: collapsed = initials in black box; open = dashboard icon + full env name -->
    <div
      class="flex items-center border-b border-gray-200 shrink-0 gap-2 px-4 py-3"
      :class="collapsed ? 'justify-center px-0' : ''"
    >
      <UTooltip
        v-if="collapsed"
        :text="`${getEnvironmentLabel(activeEnvironment)} – click to change`"
        :popper="{ placement: 'right' }"
      >
        <UDropdownMenu :items="envDropdownItems" :popper="{ placement: 'bottom-start' }">
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center justify-center rounded-md outline-none ring-gray-300 focus:ring-2"
            :class="collapsed ? 'p-0' : ''"
            :aria-label="`Environment: ${getEnvironmentLabel(activeEnvironment)}. Click to change.`"
          >
            <!-- Collapsed: black box with initials only -->
            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-xs font-semibold uppercase tracking-wide text-white">
              {{ environmentInitials }}
            </div>
          </button>
        </UDropdownMenu>
      </UTooltip>
      <UDropdownMenu v-else :items="envDropdownItems" :popper="{ placement: 'bottom-start' }">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-2 rounded-md outline-none ring-gray-300 focus:ring-2"
          :aria-label="`Environment: ${getEnvironmentLabel(activeEnvironment)}. Click to change.`"
        >
          <!-- Open: black dashboard icon + full environment name + down chevron -->
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white">
            <UIcon name="i-lucide-layout-dashboard" class="size-4" />
          </div>
          <span class="min-w-0 flex-1 truncate text-sm font-medium text-gray-900">
            {{ getEnvironmentLabel(activeEnvironment) }}
          </span>
          <UIcon name="i-lucide-chevron-down" class="size-4 shrink-0 text-gray-500" />
        </button>
      </UDropdownMenu>
    </div>

    <nav class="flex-1 p-2 overflow-y-auto" :class="collapsed ? 'px-2' : 'p-4'">
      <p v-if="!collapsed" class="mb-2 text-xs font-semibold uppercase tracking-tight text-gray-500">
        Navigation
      </p>
      <!-- Daily Ops environment: Dashboard, Settings, Hours, Inbox -->
      <ul v-if="activeEnvironment === 'daily-ops'" class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Dashboard" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-ops" :class="navLinkClass(isDailyOpsDashboard)">
              <UIcon name="i-lucide-layout-dashboard" class="size-5 shrink-0" />
              <span v-if="!collapsed">Dashboard</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-ops" :class="navLinkClass(isDailyOpsDashboard)">
            <UIcon name="i-lucide-layout-dashboard" class="size-4 shrink-0" />
            <span>Dashboard</span>
          </NuxtLink>
        </li>
        <!-- Hours (collapsible) -->
        <li>
          <UTooltip v-if="collapsed" text="Hours" :popper="{ placement: 'right' }">
            <UDropdownMenu :items="hoursDropdownItems" :popper="{ placement: 'right-start' }">
              <button
                type="button"
                :class="navLinkClass(isHoursSection)"
                class="w-full flex items-center"
              >
                <UIcon name="i-lucide-clock" class="size-5 shrink-0" />
              </button>
            </UDropdownMenu>
          </UTooltip>
          <button v-else
            type="button"
            :class="navLinkClass(isHoursSection)"
            class="w-full flex items-center"
            @click="isHoursOpen = !isHoursOpen"
          >
            <UIcon name="i-lucide-clock" class="size-4 shrink-0" />
            <span class="flex-1 text-left">Hours</span>
            <UIcon name="i-lucide-chevron-right" :class="['size-4 shrink-0 transition-transform', isHoursOpen && 'rotate-90']" />
          </button>
          <ul v-if="!collapsed && isHoursOpen" class="mt-1 ml-4 space-y-0.5 border-l border-gray-200 pl-3">
            <li><NuxtLink to="/daily-ops/hours" :class="navLinkClass(route.path === '/daily-ops/hours')">Day & Location</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/hours/by-day" :class="navLinkClass(route.path === '/daily-ops/hours/by-day')">By Day</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/hours/by-team" :class="navLinkClass(route.path === '/daily-ops/hours/by-team')">By Team</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/hours/by-location" :class="navLinkClass(route.path === '/daily-ops/hours/by-location')">By Location</NuxtLink></li>
          </ul>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Sales" :popper="{ placement: 'right' }">
            <UDropdownMenu :items="salesDropdownItems" :popper="{ placement: 'right-start' }">
              <button
                type="button"
                :class="navLinkClass(isSalesSection)"
                class="w-full flex items-center"
              >
                <UIcon name="i-lucide-shopping-cart" class="size-5 shrink-0" />
              </button>
            </UDropdownMenu>
          </UTooltip>
          <button v-else
            type="button"
            :class="navLinkClass(isSalesSection)"
            class="w-full flex items-center"
            @click="isSalesOpen = !isSalesOpen"
          >
            <UIcon name="i-lucide-shopping-cart" class="size-4 shrink-0" />
            <span class="flex-1 text-left">Sales</span>
            <UIcon name="i-lucide-chevron-right" :class="['size-4 shrink-0 transition-transform', isSalesOpen && 'rotate-90']" />
          </button>
          <ul v-if="!collapsed && isSalesOpen" class="mt-1 ml-4 space-y-0.5 border-l border-gray-200 pl-3">
            <li><NuxtLink to="/daily-ops/sales/day-breakdown" :class="navLinkClass(route.path === '/daily-ops/sales/day-breakdown')">Day Breakdown</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/sales/by-hour" :class="navLinkClass(route.path === '/daily-ops/sales/by-hour')">By Hour</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/sales/by-table" :class="navLinkClass(route.path === '/daily-ops/sales/by-table')">By Table</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/sales/by-worker" :class="navLinkClass(route.path === '/daily-ops/sales/by-worker')">By Worker</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/sales/by-guest-account" :class="navLinkClass(route.path === '/daily-ops/sales/by-guest-account')">By Guest Account</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/sales/by-product" :class="navLinkClass(route.path === '/daily-ops/sales/by-product')">By Product</NuxtLink></li>
          </ul>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Inbox" :popper="{ placement: 'right' }">
            <UDropdownMenu :items="inboxDropdownItems" :popper="{ placement: 'right-start' }">
              <button
                type="button"
                :class="navLinkClass(isInboxSection)"
                class="w-full flex items-center"
              >
                <UIcon name="i-lucide-mail" class="size-5 shrink-0" />
              </button>
            </UDropdownMenu>
          </UTooltip>
          <button v-else
            type="button"
            :class="navLinkClass(isInboxSection)"
            class="w-full flex items-center"
            @click="isInboxOpen = !isInboxOpen"
          >
            <UIcon name="i-lucide-mail" class="size-4 shrink-0" />
            <span class="flex-1 text-left">Inbox</span>
            <UIcon name="i-lucide-chevron-right" :class="['size-4 shrink-0 transition-transform', isInboxOpen && 'rotate-90']" />
          </button>
          <ul v-if="!collapsed && isInboxOpen" class="mt-1 ml-4 space-y-0.5 border-l border-gray-200 pl-3">
            <li><NuxtLink to="/daily-ops/inbox" :class="navLinkClass(route.path === '/daily-ops/inbox' || route.path === '/daily-ops/inbox/')">Inbox</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/inbox/eitje-staff" :class="navLinkClass(route.path === '/daily-ops/inbox/eitje-staff')">Eitje staff</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/inbox/eitje-hours" :class="navLinkClass(route.path === '/daily-ops/inbox/eitje-hours')">Eitje hours</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/inbox/bork-sales" :class="navLinkClass(route.path === '/daily-ops/inbox/bork-sales')">Bork sales</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/inbox/bork-staff" :class="navLinkClass(route.path === '/daily-ops/inbox/bork-staff')">Bork staff</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/inbox/product-catalog" :class="navLinkClass(route.path === '/daily-ops/inbox/product-catalog')">Product catalog</NuxtLink></li>
          </ul>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Finance" :popper="{ placement: 'right' }">
            <UDropdownMenu :items="financeDropdownItems" :popper="{ placement: 'right-start' }">
              <button
                type="button"
                :class="navLinkClass(isFinanceSection)"
                class="w-full flex items-center"
              >
                <UIcon name="i-lucide-chart-line" class="size-5 shrink-0" />
              </button>
            </UDropdownMenu>
          </UTooltip>
          <button v-else
            type="button"
            :class="navLinkClass(isFinanceSection)"
            class="w-full flex items-center"
            @click="isFinanceOpen = !isFinanceOpen"
          >
            <UIcon name="i-lucide-chart-line" class="size-4 shrink-0" />
            <span class="flex-1 text-left">Finance</span>
            <UIcon name="i-lucide-chevron-right" :class="['size-4 shrink-0 transition-transform', isFinanceOpen && 'rotate-90']" />
          </button>
          <ul v-if="!collapsed && isFinanceOpen" class="mt-1 ml-4 space-y-0.5 border-l border-gray-200 pl-3">
            <li><NuxtLink to="/daily-ops/finance/pnl" :class="navLinkClass(route.path === '/daily-ops/finance/pnl')">P&L</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/finance/analytics" :class="navLinkClass(route.path === '/daily-ops/finance/analytics')">Analytics</NuxtLink></li>
            <li><NuxtLink to="/daily-ops/finance/budget" :class="navLinkClass(route.path === '/daily-ops/finance/budget')">Budget</NuxtLink></li>
          </ul>
        </li>
        <!-- Settings -->
        <li>
          <UTooltip v-if="collapsed" text="Eitje API" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-ops/settings/eitje-api" :class="navLinkClass(isEitjeApi)">
              <UIcon name="i-lucide-settings" class="size-5 shrink-0" />
              <span v-if="!collapsed">Eitje API</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-ops/settings/eitje-api" :class="navLinkClass(isEitjeApi)">
            <UIcon name="i-lucide-settings" class="size-4 shrink-0" />
            <span>Eitje API</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Bork API" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-ops/settings/bork-api" :class="navLinkClass(isBorkApi)">
              <UIcon name="i-lucide-settings" class="size-5 shrink-0" />
              <span v-if="!collapsed">Bork API</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-ops/settings/bork-api" :class="navLinkClass(isBorkApi)">
            <UIcon name="i-lucide-settings" class="size-4 shrink-0" />
            <span>Bork API</span>
          </NuxtLink>
        </li>
      </ul>
      <!-- Daily Reports environment (weekly + monthly) -->
      <ul v-else-if="activeEnvironment === 'weekly-reports'" class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Dashboard" :popper="{ placement: 'right' }">
            <NuxtLink to="/weekly-reports" :class="navLinkClass(isReportsDashboard)">
              <UIcon name="i-lucide-layout-dashboard" class="size-5 shrink-0" />
              <span v-if="!collapsed">Dashboard</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/weekly-reports" :class="navLinkClass(isReportsDashboard)">
            <UIcon name="i-lucide-layout-dashboard" class="size-4 shrink-0" />
            <span>Dashboard</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="All Reports" :popper="{ placement: 'right' }">
            <NuxtLink to="/weekly-reports/all" :class="navLinkClass(isAllReports)">
              <UIcon name="i-lucide-calendar-range" class="size-5 shrink-0" />
              <span v-if="!collapsed">All Reports</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/weekly-reports/all" :class="navLinkClass(isAllReports)">
            <UIcon name="i-lucide-calendar-range" class="size-4 shrink-0" />
            <span>All Reports</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Last week" :popper="{ placement: 'right' }">
            <NuxtLink :to="lastWeekReportHref" :class="navLinkClass(false)">
              <UIcon name="i-lucide-file-bar-chart" class="size-5 shrink-0" />
              <span v-if="!collapsed">Last week</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else :to="lastWeekReportHref" :class="navLinkClass(false)">
            <UIcon name="i-lucide-file-bar-chart" class="size-4 shrink-0" />
            <span>Last week</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Last month" :popper="{ placement: 'right' }">
            <NuxtLink :to="lastMonthReportHref" :class="navLinkClass(false)">
              <UIcon name="i-lucide-calendar" class="size-5 shrink-0" />
              <span v-if="!collapsed">Last month</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else :to="lastMonthReportHref" :class="navLinkClass(false)">
            <UIcon name="i-lucide-calendar" class="size-4 shrink-0" />
            <span>Last month</span>
          </NuxtLink>
        </li>
      </ul>
      <!-- Staff Org environment -->
      <ul v-else-if="activeEnvironment === 'staff-org'" class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Scenarios" :popper="{ placement: 'right' }">
            <NuxtLink to="/staff-org" :class="navLinkClass(isStaffOrgList)">
              <UIcon name="i-lucide-users" class="size-5 shrink-0" />
              <span v-if="!collapsed">Scenarios</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/staff-org" :class="navLinkClass(isStaffOrgList)">
            <UIcon name="i-lucide-users" class="size-4 shrink-0" />
            <span>Scenarios</span>
          </NuxtLink>
        </li>
      </ul>
      <!-- Daily Briefing environment -->
      <ul v-else-if="activeEnvironment === 'daily-briefing'" class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Briefing" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-briefing" :class="navLinkClass(isDailyBriefingHome)">
              <UIcon name="i-lucide-clipboard-check" class="size-5 shrink-0" />
              <span v-if="!collapsed">Briefing</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-briefing" :class="navLinkClass(isDailyBriefingHome)">
            <UIcon name="i-lucide-clipboard-check" class="size-4 shrink-0" />
            <span>Briefing</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Workforce" :popper="{ placement: 'right' }">
            <NuxtLink
              :to="{ path: '/daily-briefing/workforce', query: { period: 'today', location: 'all', team: 'all' } }"
              :class="navLinkClass(isDailyBriefingWorkforce)"
            >
              <UIcon name="i-lucide-users" class="size-5 shrink-0" />
              <span v-if="!collapsed">Workforce</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink
            v-else
            :to="{ path: '/daily-briefing/workforce', query: { period: 'today', location: 'all', team: 'all' } }"
            :class="navLinkClass(isDailyBriefingWorkforce)"
          >
            <UIcon name="i-lucide-users" class="size-4 shrink-0" />
            <span>Workforce</span>
          </NuxtLink>
        </li>
      </ul>
      <!-- Daily Menu & Products environment -->
      <ul v-else-if="activeEnvironment === 'daily-menu-products'" class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Overview" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-menu-products" :class="navLinkClass(isDmpOverview)">
              <UIcon name="i-lucide-layout-dashboard" class="size-5 shrink-0" />
              <span v-if="!collapsed">Overview</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-menu-products" :class="navLinkClass(isDmpOverview)">
            <UIcon name="i-lucide-layout-dashboard" class="size-4 shrink-0" />
            <span>Overview</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Product Uploader" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-menu-products/product-uploader" :class="navLinkClass(isDmpUploader)">
              <UIcon name="i-lucide-upload-cloud" class="size-5 shrink-0" />
              <span v-if="!collapsed">Product Uploader</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-menu-products/product-uploader" :class="navLinkClass(isDmpUploader)">
            <UIcon name="i-lucide-upload-cloud" class="size-4 shrink-0" />
            <span>Product Uploader</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Products" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-menu-products/products" :class="navLinkClass(isDmpProducts)">
              <UIcon name="i-lucide-list" class="size-5 shrink-0" />
              <span v-if="!collapsed">Products</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-menu-products/products" :class="navLinkClass(isDmpProducts)">
            <UIcon name="i-lucide-list" class="size-4 shrink-0" />
            <span>Products</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Menu Builder" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-menu-products/menu-builder-v2" :class="navLinkClass(isDmpMenuBuilderV2)">
              <UIcon name="i-lucide-clipboard-list" class="size-5 shrink-0" />
              <span v-if="!collapsed">Menu Builder</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-menu-products/menu-builder-v2" :class="navLinkClass(isDmpMenuBuilderV2)">
            <UIcon name="i-lucide-clipboard-list" class="size-4 shrink-0" />
            <span>Menu Builder</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Menu Builder (old)" :popper="{ placement: 'right' }">
            <NuxtLink to="/daily-menu-products/menu-builder" :class="navLinkClass(isDmpMenuBuilder)">
              <UIcon name="i-lucide-archive" class="size-5 shrink-0" />
              <span v-if="!collapsed">Menu Builder (old)</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/daily-menu-products/menu-builder" :class="navLinkClass(isDmpMenuBuilder)">
            <UIcon name="i-lucide-archive" class="size-4 shrink-0" />
            <span>Menu Builder (old)</span>
          </NuxtLink>
        </li>
      </ul>
      <!-- Daily Notes / other environments -->
      <ul v-else class="space-y-1">
        <li>
          <UTooltip v-if="collapsed" text="Dashboard" :popper="{ placement: 'right' }">
            <NuxtLink to="/" :class="navLinkClass(isDashboard)">
              <UIcon name="i-lucide-layout-dashboard" class="size-5 shrink-0" />
              <span v-if="!collapsed">Dashboard</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/" :class="navLinkClass(isDashboard)">
            <UIcon name="i-lucide-layout-dashboard" class="size-4 shrink-0" />
            <span>Dashboard</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="All Notes" :popper="{ placement: 'right' }">
            <NuxtLink to="/notes/all" :class="navLinkClass(isAllNotes)">
              <UIcon name="i-lucide-file-text" class="size-5 shrink-0" />
              <span v-if="!collapsed">All Notes</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/notes/all" :class="navLinkClass(isAllNotes)">
            <UIcon name="i-lucide-file-text" class="size-4 shrink-0" />
            <span>All Notes</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Todo's List" :popper="{ placement: 'right' }">
            <NuxtLink to="/notes/todos" :class="navLinkClass(isTodos)">
              <UIcon name="i-lucide-list-checks" class="size-5 shrink-0" />
              <span v-if="!collapsed">Todo's List</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/notes/todos" :class="navLinkClass(isTodos)">
            <UIcon name="i-lucide-list-checks" class="size-4 shrink-0" />
            <span>Todo's List</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Agreed List" :popper="{ placement: 'right' }">
            <NuxtLink to="/notes/agreed" :class="navLinkClass(isAgreed)">
              <UIcon name="i-lucide-handshake" class="size-5 shrink-0" />
              <span v-if="!collapsed">Agreed List</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/notes/agreed" :class="navLinkClass(isAgreed)">
            <UIcon name="i-lucide-handshake" class="size-4 shrink-0" />
            <span>Agreed List</span>
          </NuxtLink>
        </li>
        <li>
          <UTooltip v-if="collapsed" text="Projects" :popper="{ placement: 'right' }">
            <NuxtLink to="/notes/projects" :class="navLinkClass(isProjects)">
              <UIcon name="i-lucide-folder-kanban" class="size-5 shrink-0" />
              <span v-if="!collapsed">Projects</span>
            </NuxtLink>
          </UTooltip>
          <NuxtLink v-else to="/notes/projects" :class="navLinkClass(isProjects)">
            <UIcon name="i-lucide-folder-kanban" class="size-4 shrink-0" />
            <span>Projects</span>
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <!-- Footer: Design System & Organisation (fixed to bottom) -->
    <div
      class="shrink-0 border-t border-gray-200 p-2 space-y-1"
      :class="collapsed ? 'px-2' : 'p-4 space-y-2'"
    >
      <UTooltip v-if="collapsed" text="Design System" :popper="{ placement: 'right' }">
        <NuxtLink to="/design-system" :class="navLinkClass(isDesignSystem)" class="flex items-center">
          <UIcon name="i-lucide-palette" class="size-5 shrink-0" />
        </NuxtLink>
      </UTooltip>
      <NuxtLink v-else to="/design-system" :class="navLinkClass(isDesignSystem)" class="flex items-center gap-3">
        <UIcon name="i-lucide-palette" class="size-4 shrink-0" />
        <span>Design System</span>
      </NuxtLink>

      <UTooltip v-if="collapsed" text="Design System Used" :popper="{ placement: 'right' }">
        <NuxtLink to="/design-system-used" :class="navLinkClass(isDesignSystemUsed)" class="flex items-center">
          <UIcon name="i-lucide-blocks" class="size-5 shrink-0" />
        </NuxtLink>
      </UTooltip>
      <NuxtLink v-else to="/design-system-used" :class="navLinkClass(isDesignSystemUsed)" class="flex items-center gap-3">
        <UIcon name="i-lucide-blocks" class="size-4 shrink-0" />
        <span>System Used</span>
      </NuxtLink>

      <UTooltip v-if="collapsed" text="Bug alerts" :popper="{ placement: 'right' }">
        <NuxtLink to="/ops-notifications" :class="navLinkClass(isOpsNotifications)" class="flex items-center relative">
          <UIcon name="i-lucide-bug" class="size-5 shrink-0" />
          <span
            v-if="opsNotifCount > 0"
            class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {{ opsNotifCount > 99 ? '99+' : opsNotifCount }}
          </span>
        </NuxtLink>
      </UTooltip>
      <NuxtLink
        v-else
        to="/ops-notifications"
        :class="navLinkClass(isOpsNotifications)"
        class="flex items-center gap-3 relative"
      >
        <UIcon name="i-lucide-bug" class="size-4 shrink-0" />
        <span class="flex-1">Bug alerts</span>
        <UBadge v-if="opsNotifCount > 0" color="error" variant="solid" size="sm">
          {{ opsNotifCount > 99 ? '99+' : opsNotifCount }}
        </UBadge>
      </NuxtLink>

      <UTooltip v-if="collapsed" text="Organisation" :popper="{ placement: 'right' }">
        <NuxtLink to="/organisation" :class="navLinkClass(isOrganisation)" class="flex items-center">
          <UIcon name="i-lucide-building-2" class="size-5 shrink-0" />
        </NuxtLink>
      </UTooltip>
      <NuxtLink v-else to="/organisation" :class="navLinkClass(isOrganisation)" class="flex items-center gap-3">
        <UIcon name="i-lucide-building-2" class="size-4 shrink-0" />
        <span>Organisation</span>
      </NuxtLink>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { EnvironmentId } from '~/types/environment'
import { ENVIRONMENT_INITIALS, ENVIRONMENT_LABELS } from '~/types/environment'
import { useEnvironment } from '~/composables/useEnvironment'
import { DAILY_OPS_PROFIT_VENUE_LOCATIONS } from '~/utils/dailyOpsProfitIntervals'
import { resolveDailyOpsPeriod } from '~/utils/dailyOpsPeriod'
import { getIsoWeekFromYmd } from '~/utils/dailyOpsPeriodBreakdownChart'

const props = withDefaults(
  defineProps<{ collapsed?: boolean }>(),
  { collapsed: true }
)

const route = useRoute()
const { activeEnvironment, setActiveEnvironment, getEnvironmentLabel } = useEnvironment()

const environmentInitials = computed(() => ENVIRONMENT_INITIALS[activeEnvironment.value])

const envDropdownItems = computed(() => [
  (Object.entries(ENVIRONMENT_LABELS) as [EnvironmentId, string][]).map(([value, label]) => ({
    label,
    onSelect: () => setActiveEnvironment(value),
  })),
])

const hoursDropdownItems = computed(() => [
  [{
    label: 'Day & Location',
    to: '/daily-ops/hours',
  }, {
    label: 'By Day',
    to: '/daily-ops/hours/by-day',
  }, {
    label: 'By Team',
    to: '/daily-ops/hours/by-team',
  }, {
    label: 'By Location',
    to: '/daily-ops/hours/by-location',
  }],
])

const salesDropdownItems = computed(() => [
  [{
    label: 'Day Breakdown',
    to: '/daily-ops/sales/day-breakdown',
  }, {
    label: 'By Hour',
    to: '/daily-ops/sales/by-hour',
  }, {
    label: 'By Table',
    to: '/daily-ops/sales/by-table',
  }, {
    label: 'By Worker',
    to: '/daily-ops/sales/by-worker',
  }, {
    label: 'By Guest Account',
    to: '/daily-ops/sales/by-guest-account',
  }, {
    label: 'By Product',
    to: '/daily-ops/sales/by-product',
  }],
])

const inboxDropdownItems = computed(() => [
  [{
    label: 'Inbox',
    to: '/daily-ops/inbox',
  }, {
    label: 'Eitje staff',
    to: '/daily-ops/inbox/eitje-staff',
  }, {
    label: 'Eitje hours',
    to: '/daily-ops/inbox/eitje-hours',
  }, {
    label: 'Bork sales',
    to: '/daily-ops/inbox/bork-sales',
  }, {
    label: 'Bork staff',
    to: '/daily-ops/inbox/bork-staff',
  }, {
    label: 'Product catalog',
    to: '/daily-ops/inbox/product-catalog',
  }],
])

const financeDropdownItems = computed(() => [
  [{
    label: 'P&L',
    to: '/daily-ops/finance/pnl',
  }, {
    label: 'Analytics',
    to: '/daily-ops/finance/analytics',
  }, {
    label: 'Budget',
    to: '/daily-ops/finance/budget',
  }],
])

const isDashboard = computed(() => route.path === '/' || route.path === '')
const isAllNotes = computed(() => route.path === '/notes/all')
const isTodos = computed(() => route.path === '/notes/todos')
const isAgreed = computed(() => route.path === '/notes/agreed')
const isProjects = computed(() => route.path === '/notes/projects')
const isReportsDashboard = computed(() => route.path === '/weekly-reports')
const isAllReports = computed(() => route.path === '/weekly-reports/all')
const isStaffOrgList = computed(() => route.path === '/staff-org' || route.path.startsWith('/staff-org/'))
const isDailyBriefingHome = computed(
  () => route.path === '/daily-briefing' || route.path === '/daily-briefing/',
)
const isDailyBriefingWorkforce = computed(() =>
  route.path.startsWith('/daily-briefing/workforce')
  || route.path.startsWith('/daily-briefing/personnel'),
)
const dmpPath = computed(() => route.path.replace(/\/$/, '') || '/')
const isDmpOverview = computed(() => dmpPath.value === '/daily-menu-products')
const isDmpUploader = computed(() => dmpPath.value === '/daily-menu-products/product-uploader')
const isDmpProducts = computed(() => dmpPath.value === '/daily-menu-products/products')
const isDmpMenuBuilderV2 = computed(() => dmpPath.value.startsWith('/daily-menu-products/menu-builder-v2'))
const isDmpMenuBuilder = computed(
  () => dmpPath.value.startsWith('/daily-menu-products/menu-builder') && !isDmpMenuBuilderV2.value
)
const lastWeekReportHref = computed(() => {
  const range = resolveDailyOpsPeriod('last-week')
  const weekKey = getIsoWeekFromYmd(range.startDate)
  const locationId = DAILY_OPS_PROFIT_VENUE_LOCATIONS[0]?.locationId ?? ''
  const q = locationId ? `?location=${locationId}` : ''
  return `/weekly-reports/${weekKey}${q}`
})
const lastMonthReportHref = computed(() => {
  const range = resolveDailyOpsPeriod('last-month')
  const monthKey = range.startDate.slice(0, 7)
  const locationId = DAILY_OPS_PROFIT_VENUE_LOCATIONS[0]?.locationId ?? ''
  const q = locationId ? `?location=${locationId}` : ''
  return `/weekly-reports/month/${monthKey}${q}`
})
const isOpsNotifications = computed(() => route.path === '/ops-notifications')
const isOrganisation = computed(() => route.path === '/organisation')

const { count: opsNotifCount, refresh: refreshOpsNotifCount } = useOpsNotificationsCount()
onMounted(() => {
  refreshOpsNotifCount()
})
const isDesignSystem = computed(() => route.path === '/design-system')
const isDesignSystemUsed = computed(() => route.path === '/design-system-used')

// Daily Ops nav state
const isHoursOpen = ref(false)
const isSalesOpen = ref(false)
const isInboxOpen = ref(false)
const isFinanceOpen = ref(false)
const isDailyOpsDashboard = computed(() => {
  const p = route.path.replace(/\/$/, '') || '/'
  if (
    p.startsWith('/daily-ops/settings')
    || p.startsWith('/daily-ops/hours')
    || p.startsWith('/daily-ops/inbox')
  ) {
    return false
  }
  const dash = [
    '/daily-ops',
    '/daily-ops/revenue',
    '/daily-ops/staff/productivity',
    '/daily-ops/workload',
    '/daily-ops/products',
    '/daily-ops/insights',
  ]
  return dash.includes(p)
})
const isEitjeApi = computed(() => route.path === '/daily-ops/settings/eitje-api')
const isBorkApi = computed(() => route.path === '/daily-ops/settings/bork-api')
const isHoursSection = computed(() => route.path.startsWith('/daily-ops/hours'))
const isFinanceSection = computed(() => route.path.startsWith('/daily-ops/finance'))

const normalizedPath = computed(() => (route.path.replace(/\/$/, '') || '/') as string)
const isSalesSection = computed(
  () => route.path.startsWith('/daily-ops/sales')
)
const isInboxSection = computed(() => route.path.startsWith('/daily-ops/inbox'))

function isPath(path: string) {
  return normalizedPath.value === path.replace(/\/$/, '') || normalizedPath.value === path
}
watch(() => route.path, (path: string) => {
  if (path.startsWith('/daily-ops/hours')) {
    isHoursOpen.value = true
  }
  const p = path.replace(/\/$/, '') || '/'
  if (path.startsWith('/daily-ops/sales')) {
    isSalesOpen.value = true
  }
  if (path.startsWith('/daily-ops/inbox')) isInboxOpen.value = true
  if (path.startsWith('/daily-ops/finance')) isFinanceOpen.value = true
}, { immediate: true })

function navLinkClass(active: boolean) {
  return [
    'flex items-center rounded-md text-sm font-medium no-underline transition-colors',
    props.collapsed ? 'justify-center p-2' : 'gap-3 px-3 py-2',
    active
      ? 'bg-gray-200 text-gray-900'
      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
  ]
}
</script>
