/**
 * Re-resolve nul-uren (PT) cost_per_hour = hourly × 1.05 (payroll fee).
 *
 *   npx tsx scripts/fix-nul-uren-payroll-cph.ts
 *   npx tsx scripts/fix-nul-uren-payroll-cph.ts --apply
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { MongoClient } from 'mongodb'
import {
  isNulUrenContract,
  resolveCostPerHour,
  toNum,
} from '../server/utils/memberCompensationRevisions.ts'

function loadEnv () {
  for (const file of ['.env.local', '.env']) {
    const p = resolve(process.cwd(), file)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf-8').split('\n')) {
      const m = line.match(/^([^#=]+)=(.*)$/)
      if (m && !process.env[m[1].trim()]) {
        process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
      }
    }
  }
}

async function main () {
  loadEnv()
  const apply = process.argv.includes('--apply')
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL
  const dbName = process.env.MONGODB_DB_NAME || 'daily-ops-db'
  if (!uri) {
    console.error('Missing MONGODB_URI')
    process.exit(1)
  }

  const client = new MongoClient(uri)
  await client.connect()
  const db = client.db(dbName)
  const rows = await db.collection('members').find({}).toArray()

  let changed = 0
  for (const row of rows) {
    const ct = String(row.contract_type ?? '')
    if (!isNulUrenContract(ct)) continue
    const hourly = toNum(row.hourly_rate) ?? toNum(row.hourly_wage)
    if (hourly == null || hourly <= 0) continue
    const next = resolveCostPerHour(ct, hourly, null)
    if (next == null) continue
    const prev = toNum(row.cost_per_hour)
    if (prev != null && Math.abs(prev - next) < 0.001) continue
    changed += 1
    console.log(
      `${apply ? 'UPDATE' : 'WOULD'} ${String(row.name)}  ${prev ?? '—'} → ${next}  (€${hourly}/h × 1.05)`,
    )
    if (apply) {
      await db.collection('members').updateOne(
        { _id: row._id },
        {
          $set: {
            cost_per_hour: next,
            updatedAt: new Date(),
          },
        },
      )
    }
  }

  console.log(`${apply ? 'Updated' : 'Would update'} ${changed} nul-uren members`)
  await client.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
