/**
 * @registry-id: inboxProcessAllPostAPI
 * @created: 2026-04-18T00:00:00.000Z
 * @last-modified: 2026-09-15T11:13:03.000Z
 * @description: POST /api/inbox/process-all — pending emails + completed empty basis re-try
 * @last-fix: [2026-09-15] Delegates to processAllUnprocessed (includes stuck basis remaps)
 *
 * @exports-to:
 * ✓ composables/useInboxApi.ts
 */

import { ensureInboxCollections, ensureInboxIndexes } from '../../utils/inbox/collections'
import { processAllUnprocessed } from '../../services/inboxProcessService'

export default defineEventHandler(async (event) => {
  try {
    await ensureInboxCollections()
    await ensureInboxIndexes()

    const body = await readBody(event).catch(() => ({})) as { maxEmails?: number }
    const maxEmails = body.maxEmails ?? 50

    const data = await processAllUnprocessed(maxEmails)
    return { success: true, data }
  } catch (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error instanceof Error ? error.message : 'Failed to process all emails',
    })
  }
})
