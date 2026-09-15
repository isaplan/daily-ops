/**
 * @registry-id: inboxProcessService
 * @created: 2026-04-18T00:00:00.000Z
 * @last-modified: 2026-09-15T11:13:03.000Z
 * @description: Parse Gmail/manual attachments, map to collections (from next-js-old process routes)
 * @last-fix: [2026-09-15] Process all also force-retries completed emails with empty basis mapping
 *   Prior: [2026-05-11] Pass sourceAttachmentFileName for Eitje weekly vs daily hours tagging on upsert
 *
 * @exports-to:
 * ✓ server/api/inbox/process/[emailId].post.ts
 * ✓ server/api/inbox/process-all.post.ts
 * ✓ server/services/inboxWebhookService.ts
 * ✓ server/api/inbox/sync.post.ts
 */

import { ObjectId } from 'mongodb'
import { documentParserService } from './documentParserService'
import { dataMappingService } from './dataMappingService'
import { storeRawData, isTestDataType, updateSourceFileName } from './rawDataStorageService'
import { gmailApiService } from './gmailApiService'
import { aggregateDailySalesForEmail } from './borkSalesDailyAggregation'
import {
  mapBasisReportXLSX,
  shouldPersistBasisInboxRow,
  isIntradayBasisCron,
} from '../utils/inbox/basis-report-mapper'
import { matchVenueLocationFromText } from '../utils/inbox/basis-report-location'
import { getDb } from '../utils/db'
import { sealDailyOpsSnapshot } from './dailyOpsSnapshotService'
import * as inboxRepo from './inboxRepository'
import type { CreateParsedDataDto, DocumentType, EmailAttachmentDoc, FileFormat } from '~/types/inbox'
import { Buffer } from 'node:buffer'

async function handleParsedMapping(
  parseResult: {
    success: boolean
    documentType?: DocumentType
    format: FileFormat
    headers: string[]
    rows: Record<string, unknown>[]
    rowCount: number
    metadata?: Record<string, unknown>
  },
  attachmentId: string,
  emailId: string,
  parsedDataId: ObjectId,
  emailData?: {
    subject?: string
    receivedAt?: Date
    messageId?: string
    fileName?: string
    emailId?: string
    attachmentId?: string
  },
): Promise<void> {
  const db = await getDb()
  if (!parseResult.documentType) return

  const base: CreateParsedDataDto = {
    attachmentId,
    emailId,
    documentType: parseResult.documentType,
    format: parseResult.format,
    rowsProcessed: parseResult.rowCount,
    rowsValid: parseResult.rowCount,
    rowsFailed: 0,
    sourceEmailReceivedAt: emailData?.receivedAt ?? null,
    sourceAttachmentFileName: emailData?.fileName?.trim() || null,
    data: {
      headers: parseResult.headers,
      rows: parseResult.rows,
      metadata: parseResult.metadata,
    },
  }

  if (isTestDataType(parseResult.documentType)) {
    const rawStorageResult = await storeRawData(base, parseResult.documentType, {})
    await inboxRepo.updateParsedData(String(parsedDataId), {
      mapping: {
        mappedToCollection: rawStorageResult.collectionName,
        matchedRecords: 0,
        createdRecords: rawStorageResult.recordsCreated,
        updatedRecords: 0,
      },
      rowsValid: rawStorageResult.recordsCreated,
      rowsFailed: rawStorageResult.recordsFailed,
      validationErrors: rawStorageResult.errors.map((e) => ({
        row: e.row,
        column: '',
        error: e.error,
      })),
    })
  } else if (
    parseResult.documentType !== 'formitabele' &&
    parseResult.documentType !== 'pasy' &&
    parseResult.documentType !== 'coming_soon'
  ) {
    // Special handling for basis_report (Bork daily sales)
    if (parseResult.documentType === 'basis_report' || parseResult.format === 'xlsx') {
      const basisReport = await mapBasisReportXLSX(
        parseResult,
        emailData?.fileName || '',
        emailData,
        db,
      )

      if (basisReport) {
        const locId = basisReport.location_id ? String(basisReport.location_id) : null
        const businessDate = basisReport.business_date

        if (!shouldPersistBasisInboxRow(basisReport.cron_hour)) {
          if (businessDate && locId && isIntradayBasisCron(basisReport.cron_hour)) {
            await db.collection('inbox-bork-basis-report').deleteMany({
              business_date: businessDate,
              location_id: locId,
              cron_hour: basisReport.cron_hour,
            })
          }
          await inboxRepo.updateParsedData(String(parsedDataId), {
            mapping: {
              mappedToCollection: 'inbox-bork-basis-report',
              matchedRecords: 0,
              createdRecords: 0,
              updatedRecords: 0,
            },
            rowsValid: 0,
            rowsFailed: 0,
          })
        } else {
          const attKey = emailData?.attachmentId
          const filter = attKey
            ? { 'metadata.source_attachment_id': attKey }
            : { date: basisReport.date, location: basisReport.location, cron_hour: basisReport.cron_hour }
          await db.collection('inbox-bork-basis-report').updateOne(
            filter,
            { $set: { ...basisReport, updated_at: new Date() } },
            { upsert: true },
          )

          if (businessDate && locId) {
            void sealDailyOpsSnapshot({
              businessDate,
              locationId: locId,
            })
          }

          await inboxRepo.updateParsedData(String(parsedDataId), {
            mapping: {
              mappedToCollection: 'inbox-bork-basis-report',
              matchedRecords: 1,
              createdRecords: 1,
              updatedRecords: 0,
            },
            rowsValid: 1,
            rowsFailed: 0,
          })
        }
      }
    } else {
      const mappingResult = await dataMappingService.mapToCollection(
        {
          ...base,
          data: { headers: parseResult.headers, rows: parseResult.rows },
        },
        parseResult.documentType,
      )
      await inboxRepo.updateParsedData(String(parsedDataId), {
        mapping: {
          mappedToCollection: mappingResult.mappedToCollection,
          matchedRecords: mappingResult.matchedRecords,
          createdRecords: mappingResult.createdRecords,
          updatedRecords: mappingResult.updatedRecords,
        },
        rowsValid: mappingResult.createdRecords + mappingResult.updatedRecords,
        rowsFailed: mappingResult.failedRecords,
        validationErrors: mappingResult.errors.map((e) => ({
          row: e.row,
          column: '',
          error: e.error,
        })),
      })

      // Aggregate daily sales if this is a sales document
      if (parseResult.documentType === 'sales') {
        try {
          const emailOid = new ObjectId(emailId)
          await aggregateDailySalesForEmail(emailOid)
        } catch (error) {
          console.error('[inboxProcessService] Failed to aggregate daily sales:', error)
        }
      }
    }
  }
}

export async function processEmailAttachments(emailId: string): Promise<{
  success: boolean
  attachmentsProcessed: number
  attachmentsFailed: number
}> {
  const email = await inboxRepo.getEmailDocById(emailId)
  if (!email) {
    throw new Error('Email not found')
  }

  const messageId = String(email.messageId)
  const eid = email._id as ObjectId

  await inboxRepo.updateEmail(emailId, {
    status: 'processing',
    lastAttempt: new Date(),
  })

  const attachments = await inboxRepo.findAttachmentsByEmail(eid, { parseStatus: { $ne: 'success' } })

  let attachmentsProcessed = 0
  let attachmentsFailed = 0

  for (const attachment of attachments) {
    const attId = String(attachment._id)
    try {
      await inboxRepo.updateAttachment(attId, { parseStatus: 'parsing' })

      const lowerName = String(attachment.fileName ?? '').toLowerCase()
      const lowerMime = String(attachment.mimeType ?? '').toLowerCase()
      const isHtml =
        lowerName.endsWith('.html') || lowerName.endsWith('.htm') || lowerMime.includes('text/html')
      if (isHtml) {
        await inboxRepo.updateAttachment(attId, {
          parseStatus: 'success',
          documentType: 'other',
          metadata: {
            ...(attachment.metadata as Record<string, unknown>),
            format: 'unknown',
          } as EmailAttachmentDoc['metadata'],
        })
        attachmentsProcessed++
        continue
      }

      let parseData: string | Buffer
      const isCsv =
        lowerMime.includes('csv') || lowerName.endsWith('.csv')

      const originalData = attachment.originalData != null ? String(attachment.originalData) : undefined

      if (originalData) {
        parseData = isCsv ? originalData : Buffer.from(originalData, 'base64')
      } else {
        const gmailAttachment = await gmailApiService.downloadAttachment(
          messageId,
          String(attachment.googleAttachmentId),
        )
        if (!gmailAttachment.data) {
          throw new Error('Failed to download attachment data')
        }
        const fileBuffer = Buffer.from(gmailAttachment.data, 'base64')
        parseData = isCsv ? fileBuffer.toString('utf-8') : fileBuffer
        await inboxRepo.updateAttachment(attId, {
          originalData: isCsv ? (parseData as string) : fileBuffer.toString('base64'),
        })
      }

      const parseResult = await documentParserService.parseDocument({
        fileName: String(attachment.fileName),
        mimeType: String(attachment.mimeType),
        data: parseData,
        autoDetectType: true,
      })

      if (!parseResult.success || !parseResult.documentType) {
        await inboxRepo.updateAttachment(attId, {
          parseStatus: 'failed',
          parseError: parseResult.error || 'Parsing failed',
        })
        await inboxRepo.insertProcessingLog({
          emailId,
          attachmentId: attId,
          eventType: 'parse',
          status: 'error',
          message: `Failed to parse attachment: ${parseResult.error}`,
        })
        attachmentsFailed++
        continue
      }

      const emailMetadata: Record<string, unknown> = {}
      if (email.subject) {
        const dateMatch = email.subject.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
        if (dateMatch) {
          const [, d, m, y] = dateMatch
          emailMetadata.extracted_date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        }
        const subjectLocation = matchVenueLocationFromText(email.subject)
        if (subjectLocation) {
          emailMetadata.extracted_location = subjectLocation
        }
        emailMetadata.email_subject = email.subject
      }

      const meta = (attachment.metadata ?? {}) as Record<string, unknown>
      await inboxRepo.updateAttachment(attId, {
        documentType: parseResult.documentType,
        metadata: {
          format: parseResult.format,
          sheets: (parseResult.metadata as { sheets?: string[] })?.sheets,
          delimiter: (parseResult.metadata as { delimiter?: string })?.delimiter,
          rowCount: parseResult.rowCount,
          columnCount: parseResult.headers.length,
          userInfo: (parseResult.metadata as { userInfo?: Record<string, unknown> })?.userInfo,
          ...meta,
        } as EmailAttachmentDoc['metadata'],
      })

      const parsedInsert = await inboxRepo.insertParsedData({
        attachmentId: attId,
        emailId,
        documentType: parseResult.documentType,
        format: parseResult.format,
        rowsProcessed: parseResult.rowCount,
        rowsValid: parseResult.rowCount,
        rowsFailed: 0,
        data: {
          headers: parseResult.headers,
          rows: parseResult.rows,
          metadata: { ...parseResult.metadata, ...emailMetadata } as Record<string, unknown>,
        },
      })

      await inboxRepo.updateAttachment(attId, { parsedDataRef: parsedInsert._id })

      await handleParsedMapping(
        parseResult,
        attId,
        emailId,
        parsedInsert._id,
        {
          emailId,
          subject: email.subject,
          receivedAt: email.receivedAt,
          fileName: String(attachment.fileName),
          messageId,
          attachmentId: attId,
        }
      )

      await inboxRepo.updateAttachment(attId, { parseStatus: 'success' })

      await inboxRepo.insertProcessingLog({
        emailId,
        attachmentId: attId,
        eventType: 'store',
        status: 'success',
        message: `Successfully parsed and stored ${parseResult.rowCount} rows`,
      })

      attachmentsProcessed++
    } catch (error) {
      await inboxRepo.updateAttachment(attId, {
        parseStatus: 'failed',
        parseError: error instanceof Error ? error.message : 'Unknown error',
      })
      await inboxRepo.insertProcessingLog({
        emailId,
        attachmentId: attId,
        eventType: 'error',
        status: 'error',
        message: `Processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      attachmentsFailed++
    }
  }

  await inboxRepo.updateEmail(emailId, {
    status: attachmentsFailed === 0 ? 'completed' : 'failed',
    processedAt: new Date(),
  })

  return {
    success: attachmentsFailed === 0,
    attachmentsProcessed,
    attachmentsFailed,
  }
}

/** Reset attachment parse state and run `processEmailAttachments` once (ops auto-fix). */
export async function retryProcessEmailAttachments(
  emailId: string,
  opts?: { attachmentId?: string },
): Promise<{
  success: boolean
  attachmentsProcessed: number
  attachmentsFailed: number
  error?: string
}> {
  const email = await inboxRepo.getEmailDocById(emailId)
  if (!email) {
    return {
      success: false,
      attachmentsProcessed: 0,
      attachmentsFailed: 0,
      error: 'Email not found',
    }
  }

  const eid = email._id as ObjectId
  const attachments = await inboxRepo.findAttachmentsByEmail(eid, {})
  for (const attachment of attachments) {
    const attId = String(attachment._id)
    if (opts?.attachmentId && attId !== opts.attachmentId) continue
    await inboxRepo.updateAttachment(attId, {
      parseStatus: 'pending',
      parseError: null,
    })
  }

  try {
    const result = await processEmailAttachments(emailId)
    return { ...result, error: result.success ? undefined : 'One or more attachments failed to parse' }
  } catch (e) {
    return {
      success: false,
      attachmentsProcessed: 0,
      attachmentsFailed: 0,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

export async function processAllUnprocessed(maxEmails: number): Promise<{
  emailsProcessed: number
  emailsFailed: number
  total: number
  message: string
  results: Array<{ emailId: string; success: boolean; attachmentsProcessed: number; error?: string }>
}> {
  const { INBOX_COLLECTIONS } = await import('../utils/inbox/constants')
  const db = await getDb()
  const limit = Math.max(1, Math.min(maxEmails, 200))

  const pendingEmails = await db
    .collection(INBOX_COLLECTIONS.inboxEmail)
    .find({
      $or: [{ status: { $ne: 'completed' } }, { status: { $exists: false } }],
    })
    .sort({ receivedAt: -1 })
    .limit(limit)
    .toArray()

  const pendingIds = new Set(pendingEmails.map((e) => String(e._id)))
  const stuckIds = await findCompletedEmailsWithEmptyBasisMapping(db, limit, pendingIds)

  const queue: Array<{ emailId: string; forceRetry: boolean }> = [
    ...pendingEmails.map((e) => ({ emailId: String(e._id), forceRetry: false })),
    ...stuckIds.map((emailId) => ({ emailId, forceRetry: true })),
  ].slice(0, limit)

  let totalProcessed = 0
  let totalFailed = 0
  let stuckRetried = 0
  const results: Array<{ emailId: string; success: boolean; attachmentsProcessed: number; error?: string }> = []

  for (const item of queue) {
    try {
      const result = item.forceRetry
        ? await retryProcessEmailAttachments(item.emailId)
        : await processEmailAttachments(item.emailId)
      if (item.forceRetry) stuckRetried++
      if (result.attachmentsProcessed > 0 || (item.forceRetry && result.success)) {
        totalProcessed++
        results.push({
          emailId: item.emailId,
          success: result.success,
          attachmentsProcessed: result.attachmentsProcessed,
        })
      } else {
        totalFailed++
        results.push({
          emailId: item.emailId,
          success: false,
          attachmentsProcessed: 0,
          error: result.error ?? 'No attachments processed',
        })
      }
    } catch (error) {
      totalFailed++
      results.push({
        emailId: item.emailId,
        success: false,
        attachmentsProcessed: 0,
        error: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  }

  const total = queue.length
  let message: string
  if (total === 0) {
    message =
      'No emails to process. Sync inbox first to fetch emails, or all emails are already completed.'
  } else if (totalProcessed === 0 && totalFailed > 0) {
    message = `No attachments could be processed. ${totalFailed} email(s) had errors.`
  } else if (stuckRetried > 0 && totalFailed > 0) {
    message = `${totalProcessed} email(s) processed (${stuckRetried} basis re-try), ${totalFailed} failed.`
  } else if (stuckRetried > 0) {
    message = `Processed ${totalProcessed} email(s) successfully (${stuckRetried} completed basis re-try).`
  } else if (totalFailed > 0) {
    message = `${totalProcessed} email(s) processed, ${totalFailed} failed.`
  } else {
    message = `Processed ${totalProcessed} email(s) successfully.`
  }

  return {
    emailsProcessed: totalProcessed,
    emailsFailed: totalFailed,
    total,
    message,
    results,
  }
}

/**
 * Completed emails whose basis_report parse wrote 0 inbox rows (e.g. late Gmail arrival used wall-clock cron hour).
 * Process all must re-try these — status=completed alone is not "done".
 */
async function findCompletedEmailsWithEmptyBasisMapping (
  db: Awaited<ReturnType<typeof getDb>>,
  limit: number,
  excludeIds: Set<string>,
): Promise<string[]> {
  const { INBOX_COLLECTIONS } = await import('../utils/inbox/constants')
  const stuckParsed = await db
    .collection(INBOX_COLLECTIONS.parsedData)
    .find({
      documentType: 'basis_report',
      $or: [
        { 'mapping.createdRecords': 0 },
        { 'mapping.matchedRecords': 0 },
        { 'mapping.createdRecords': { $exists: false } },
      ],
    })
    .sort({ updated_at: -1, extractedAt: -1 })
    .limit(limit * 3)
    .project({ emailId: 1 })
    .toArray()

  const out: string[] = []
  const seen = new Set<string>()
  for (const row of stuckParsed) {
    const emailId = row.emailId != null ? String(row.emailId) : ''
    if (!emailId || excludeIds.has(emailId) || seen.has(emailId)) continue
    seen.add(emailId)
    out.push(emailId)
    if (out.length >= limit) break
  }
  return out
}
