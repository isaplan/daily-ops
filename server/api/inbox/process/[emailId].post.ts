/**
 * @registry-id: inboxProcessEmailPostAPI
 * @created: 2026-04-18T00:00:00.000Z
 * @last-modified: 2026-09-15T11:13:03.000Z
 * @description: POST /api/inbox/process/:emailId — force reparse attachments for one email
 * @last-fix: [2026-09-15] Always reset+retry so completed emails with empty basis mapping are fixed
 *
 * @exports-to:
 * ✓ composables/useInboxApi.ts
 */

import { ensureInboxCollections, ensureInboxIndexes } from '../../../utils/inbox/collections'
import { retryProcessEmailAttachments } from '../../../services/inboxProcessService'

export default defineEventHandler(async (event) => {
  try {
    await ensureInboxCollections()
    await ensureInboxIndexes()

    const emailId = getRouterParam(event, 'emailId')
    if (!emailId) {
      throw createError({ statusCode: 400, statusMessage: 'Missing emailId' })
    }

    const data = await retryProcessEmailAttachments(emailId)
    return { success: true, data }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    const msg = error instanceof Error ? error.message : 'Failed to process email'
    if (msg === 'Email not found') {
      throw createError({ statusCode: 404, statusMessage: msg })
    }
    throw createError({ statusCode: 500, statusMessage: msg })
  }
})
