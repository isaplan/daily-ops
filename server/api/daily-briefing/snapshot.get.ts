/**
 * @registry-id: dailyBriefingSnapshotGet
 * @created: 2026-12-21T00:00:00.000Z
 * @last-modified: 2026-12-21T00:00:00.000Z
 * @description: Live briefing snapshot (weeks, plans, avg4, year-ago) — replaces staffBriefingSnapshot.json
 * @last-fix: [2026-12-21] Initial
 * @exports-to:
 * ✓ composables/useBriefingSnapshot.ts
 */
import { getDb } from '~/server/utils/db'
import { getBriefingSnapshot } from '~/server/utils/dailyBriefing/buildBriefingSnapshot'

export default defineEventHandler(async () => {
  const db = await getDb()
  return await getBriefingSnapshot(db)
})
