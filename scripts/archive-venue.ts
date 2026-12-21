/**
 * Archive a sold venue's data out of the live database.
 *
 * Copies every document that belongs to the venue (by unified or Bork location id) into
 * `<MONGODB_DB_NAME>-archive` under the same collection name and _id, verifies the copy,
 * then deletes it from the live DB. Venue registry (utils/venues.ts), Bork location mapping,
 * members and unified users stay live so the venue can be re-activated.
 *
 * Usage:
 *   npx --yes tsx scripts/archive-venue.ts --venue LAT            # dry run: counts only
 *   npx --yes tsx scripts/archive-venue.ts --venue BEA --apply    # copy + verify + delete
 *
 * Only run for a venue whose `activeUntil` business day is already sealed.
 */

import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { MongoClient, ObjectId, type Db, type Document } from 'mongodb'
import { VENUES, type VenueShort } from '../utils/venues'

/**
 * Collections that hold per-venue rows. Mapping/master collections are deliberately absent, and so
 * are daily_ops_period_cache + daily_ops_ratio_snapshots: the period cache is the read model and keeps
 * a sold venue's sealed history live, so Combined days and year comparisons stay complete.
 */
const VENUE_COLLECTIONS = [
  'api_credentials',
  'bork_raw_data',
  'bork_business_days',
  'bork_business_days_v2',
  'bork_sales_by_cron',
  'bork_sales_by_day',
  'bork_sales_by_day_v2',
  'bork_sales_by_guest_account',
  'bork_sales_by_guest_account_v2',
  'bork_sales_by_hour',
  'bork_sales_by_hour_v2',
  'bork_sales_by_order_hour_v2',
  'bork_sales_by_order_worker_v2',
  'bork_sales_by_product',
  'bork_sales_by_product_v2',
  'bork_sales_by_table',
  'bork_sales_by_table_v2',
  'bork_sales_by_worker',
  'bork_sales_by_worker_v2',
  'bork_sales_hours',
  'daily_ops_read_cache',
  'daily_ops_revenue_benchmark',
  'daily_ops_snapshot',
  'daily_ops_snapshot_section_labor',
  'daily_ops_snapshot_section_products',
  'daily_ops_snapshot_section_revenue',
  'daily_ops_snapshot_section_revenue_by_order_time',
  'daily_ops_snapshot_section_revenue_hourly',
  'daily_ops_snapshot_section_tables',
  'daily_ops_snapshot_section_workers',
  'daily_ops_venue_tables',
  'eitje_events_aggregation',
  'eitje_leave_requests_aggregation',
  'eitje_planning_registration_aggregation',
  'eitje_time_registration_aggregation',
  'inbox-bork-basis-report',
  'monthly_reports',
  'revenue_daily_benchmark',
  'weekly_reports',
] as const

const ID_FIELDS = ['locationId', 'location_id', 'unifiedLocationId'] as const

function loadEnv (): void {
  for (const file of ['.env.local', '.env']) {
    const p = resolve(process.cwd(), file)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m?.[1] && process.env[m[1]] == null) process.env[m[1]] = (m[2] ?? '').replace(/^['"]|['"]$/g, '')
    }
  }
}

function venueFilter (ids: string[]): Document {
  const values: unknown[] = []
  for (const id of ids) {
    values.push(id)
    if (ObjectId.isValid(id)) values.push(new ObjectId(id))
  }
  return { $or: ID_FIELDS.map((f) => ({ [f]: { $in: values } })) }
}

async function archiveCollection (live: Db, archive: Db, name: string, filter: Document, apply: boolean) {
  const src = live.collection(name)
  const count = await src.countDocuments(filter)
  if (count === 0 || !apply) return { name, count, archived: 0, deleted: 0 }

  const dst = archive.collection(name)
  const batchSize = name === 'bork_raw_data' ? 10 : 1000
  let copied = 0
  let batch: Document[] = []
  const flush = async () => {
    if (batch.length === 0) return
    await dst.bulkWrite(
      batch.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
      { ordered: false },
    )
    copied += batch.length
    batch = []
  }
  for await (const doc of src.find(filter).batchSize(batchSize)) {
    batch.push(doc)
    if (batch.length >= batchSize) await flush()
  }
  await flush()

  // Verify every live _id is in the archive before deleting anything.
  const liveIds = await src.find(filter, { projection: { _id: 1 } }).map((d) => d._id).toArray()
  const inArchive = await dst.countDocuments({ _id: { $in: liveIds } })
  if (inArchive !== liveIds.length) {
    throw new Error(`${name}: archive has ${inArchive}/${liveIds.length} — not deleting`)
  }
  const del = await src.deleteMany({ _id: { $in: liveIds } })
  return { name, count, archived: copied, deleted: del.deletedCount }
}

async function main (): Promise<void> {
  loadEnv()
  const args = process.argv.slice(2)
  const short = args[args.indexOf('--venue') + 1] as VenueShort | undefined
  const apply = args.includes('--apply')
  const venue = VENUES.find((v) => v.short === short)
  if (!venue) throw new Error(`--venue must be one of ${VENUES.map((v) => v.short).join(', ')}`)
  if (venue.activeUntil == null) throw new Error(`${venue.name} is still active — set activeUntil first`)

  const uri = process.env.MONGODB_URI
  const dbName = process.env.MONGODB_DB_NAME || 'daily-ops-db'
  if (!uri) throw new Error('MONGODB_URI not set')
  const client = new MongoClient(uri)
  await client.connect()
  try {
    const live = client.db(dbName)
    const archive = client.db(`${dbName}-archive`)
    const mappings = await live.collection('bork_unified_location_mapping')
      .find({ unifiedLocationId: { $in: [venue.locationId, new ObjectId(venue.locationId)] } })
      .toArray()
    const ids = [venue.locationId, ...mappings.map((m) => String(m.borkLocationId))]
    const filter = venueFilter(ids)

    console.log(`${apply ? 'ARCHIVING' : 'DRY RUN'} ${venue.name} (${ids.join(', ')}) → ${dbName}-archive`)
    let total = 0
    for (const name of VENUE_COLLECTIONS) {
      const r = await archiveCollection(live, archive, name, filter, apply)
      if (r.count === 0) continue
      total += r.count
      console.log(`${name.padEnd(50)} ${String(r.count).padStart(7)}${apply ? `  archived=${r.archived} deleted=${r.deleted}` : ''}`)
    }
    console.log(`${apply ? 'Archived' : 'Would archive'} ${total} documents`)
  } finally {
    await client.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
