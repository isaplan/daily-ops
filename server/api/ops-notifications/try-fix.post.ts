/**
 * @registry-id: opsNotificationsTryFixPost
 * @created: 2026-05-28T00:00:00.000Z
 * @last-modified: 2026-09-14T18:11:23.000Z
 * @description: POST /api/ops-notifications/try-fix — one-shot heal for a notification row
 * @last-fix: [2026-09-14] Accept businessDate=active for integration_sync_partial_failure
 * @adr-ref: ADR-004
 *
 * @exports-to:
 * ✓ pages/ops-notifications.vue
 */

import { getDb } from '../../utils/db'
import { INTEGRATION_SYNC_ALERT_BUSINESS_DATE } from '../../utils/opsNotifications/detectors/integrationSyncFailures'
import { tryFixOpsNotification } from '../../utils/opsNotifications/tryFixNotification'
import type { OpsNotificationKind } from '~/types/ops-notifications'
import { amsterdamOpenRegisterBusinessDateYmd } from '~/utils/dailyOpsBusinessDate'

type Body = {
  kind?: OpsNotificationKind
  businessDate?: string
  locationId?: string
  meta?: Record<string, unknown>
}

export default defineEventHandler(async (event) => {
  const body = (await readBody(event)) as Body
  const kind = body.kind
  const rawDate = body.businessDate?.trim()
  const locationId = body.locationId?.trim()

  if (!kind || !rawDate) {
    throw createError({ statusCode: 400, message: 'kind and businessDate required' })
  }

  const businessDate =
    kind === 'integration_sync_partial_failure' && rawDate === INTEGRATION_SYNC_ALERT_BUSINESS_DATE
      ? amsterdamOpenRegisterBusinessDateYmd()
      : rawDate

  if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
    throw createError({ statusCode: 400, message: 'kind and businessDate (YYYY-MM-DD) required' })
  }
  if (!locationId) {
    throw createError({ statusCode: 400, message: 'locationId required' })
  }

  const db = await getDb()
  return tryFixOpsNotification(db, { kind, businessDate, locationId, meta: body.meta })
})
