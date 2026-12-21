/**
 * @registry-id: dailyOpsPeriodCacheSealDayNode
 * @created: 2026-08-08T21:20:00.000Z
 * @last-modified: 2026-08-10T15:50:00.000Z
 * @description: Seal day period-cache nodes (open vs ops_sealed) via register business day
 * @last-fix: [2026-08-10] Called from loadDashboardBundleForGet self-heal for stale open closed-days
 * @adr-ref: PERIOD_CACHE_ADR L1, L2
 *
 * @exports-to:
 * ✓ scripts/backfill-period-cache.ts
 * ✓ server/utils/dailyOpsPeriodCache/cascadePeriod.ts
 * ✓ server/services/dailyOpsSnapshotService.ts
 * ✓ server/utils/dailyOpsSnapshot/loadDashboardBundleForGet.ts
 */

import type { Db } from 'mongodb'
import type { DailyOpsPeriodNode, DailyOpsPeriodStatus } from '~/types/daily-ops-period-cache'
import { isOpenRegisterBusinessDate } from '~/utils/dailyOpsBusinessDate'
import {
  aggregateVenueDayNodes,
  buildDayNode,
} from './buildDayNode'
import { findPeriodNode, upsertPeriodNode } from './store'
import { VENUES, activeVenueIds, isVenueActiveOn } from '~/utils/venues'

function applySealStatus (node: DailyOpsPeriodNode): DailyOpsPeriodNode {
  const open = isOpenRegisterBusinessDate(node.businessDateStart)
  let status: DailyOpsPeriodStatus
  if (open) {
    status = 'open'
  } else if (node.revenue.leadSource === 'inbox_digest') {
    status = 'ops_sealed'
  } else if (node.revenue.exVat > 0) {
    // Closed day with Bork/benchmark headline — still ops-usable
    status = 'ops_sealed'
  } else {
    status = 'partial'
  }
  return { ...node, status }
}

export type SealDayResult = {
  written: number
  errors: string[]
  nodes: DailyOpsPeriodNode[]
}

/**
 * Build + seal day nodes for all venues + combined for one business date.
 */
export async function sealDayNodesForDate (
  db: Db,
  businessDate: string,
): Promise<SealDayResult> {
  const errors: string[] = []
  const venueNodes: DailyOpsPeriodNode[] = []

  // Venues trading on this business day are rebuilt from source. A venue that was sold since
  // (activeUntil < today) keeps its already-sealed node, so Combined history stays complete.
  const activeToday = new Set(activeVenueIds())
  for (const venue of VENUES) {
    if (!isVenueActiveOn(venue, businessDate) || !activeToday.has(venue.locationId)) {
      const kept = await findPeriodNode(db, { locationId: venue.locationId, level: 'day', periodKey: businessDate })
      if (kept) venueNodes.push(kept)
      continue
    }
    const { node, error } = await buildDayNode(db, {
      businessDate,
      locationId: venue.locationId,
    })
    if (!node) {
      errors.push(error ?? `Failed ${businessDate} ${venue.locationId}`)
      continue
    }
    const sealed = applySealStatus(node)
    await upsertPeriodNode(db, sealed)
    venueNodes.push(sealed)
  }

  if (venueNodes.length === 0) {
    return { written: 0, errors, nodes: [] }
  }

  const combined = applySealStatus(
    aggregateVenueDayNodes(venueNodes, businessDate),
  )
  await upsertPeriodNode(db, combined)

  return {
    written: venueNodes.length + 1,
    errors,
    nodes: [...venueNodes, combined],
  }
}
