<template>
  <template v-if="memberId">
    <aside
      class="hidden min-h-0 w-full max-w-sm shrink-0 flex-col self-stretch overflow-hidden rounded-lg border-2 border-gray-900 bg-white md:flex"
      :style="{ width: `${asideWidthPx}px` }"
    >
      <div class="flex shrink-0 items-center justify-between border-b-2 border-gray-900 bg-gray-50 px-3 py-2">
        <span class="truncate text-sm font-semibold text-gray-900">Profile</span>
        <button
          type="button"
          class="rounded px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          @click="emit('close')"
        >
          Close
        </button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <StaffMemberProfilePanel :key="memberId" :member-id="memberId" />
      </div>
    </aside>

    <Teleport to="body">
      <div
        class="fixed inset-0 z-[100] flex flex-col bg-white md:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Staff profile"
      >
        <div class="flex shrink-0 items-center justify-between border-b-2 border-gray-900 bg-gray-50 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <span class="truncate text-sm font-semibold text-gray-900">Profile</span>
          <button
            type="button"
            class="rounded px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            @click="emit('close')"
          >
            Close
          </button>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <StaffMemberProfilePanel :key="`mobile-${memberId}`" :member-id="memberId" />
        </div>
      </div>
    </Teleport>
  </template>
</template>

<script setup lang="ts">
/**
 * @registry-id: personnelProfileDrawer
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:30:00.000Z
 * @description: Personnel profile — push aside (md+) / full-screen (mobile), like Daily Ops Staff
 * @last-fix: [2026-11-08] Replace fixed overlay with content-push aside
 * @adr-ref: ADR-023
 * @exports-to:
 * ✓ pages/daily-briefing/workforce.vue
 */
import StaffMemberProfilePanel from '~/components/daily-ops/staff/StaffMemberProfilePanel.vue'

withDefaults(defineProps<{
  memberId: string | null
  asideWidthPx?: number
}>(), {
  asideWidthPx: 380,
})

const emit = defineEmits<{ close: [] }>()
</script>
