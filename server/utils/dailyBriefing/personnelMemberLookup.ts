/**
 * @registry-id: dailyBriefingPersonnelMemberLookup
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T14:05:00.000Z
 * @description: Map Eitje userIds → members._id for Personnel profile clicks
 * @last-fix: [2026-11-08] Initial lookup for Schedule/Hours memberId
 * @adr-ref: ADR-023, ADR-024
 *
 * @exports-to:
 * ✓ server/utils/dailyBriefing/buildPersonnelSchedule.ts
 * ✓ server/utils/dailyBriefing/buildPersonnelHours.ts
 */

import type { Db } from 'mongodb'

/** Build map of eitje/support id string → members ObjectId hex. */
export async function buildEitjeUserToMemberIdMap (
  db: Db,
  userIds: string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.map((id) => String(id ?? '').trim()).filter(Boolean))]
  const out = new Map<string, string>()
  if (ids.length === 0) return out

  const numeric = ids
    .map((id) => Number(id))
    .filter((n) => Number.isFinite(n))

  const members = await db
    .collection('members')
    .find({
      $or: [
        { support_id: { $in: ids } },
        { eitje_id: { $in: [...ids, ...numeric] } },
        { eitje_ids: { $in: [...ids, ...numeric] } },
      ],
    })
    .project({ _id: 1, support_id: 1, eitje_id: 1, eitje_ids: 1 })
    .limit(Math.min(2000, ids.length * 3))
    .toArray()

  for (const raw of members) {
    const m = raw as Record<string, unknown>
    const memberId = String(m._id)
    const keys = new Set<string>()
    if (typeof m.support_id === 'string' && m.support_id.trim()) keys.add(m.support_id.trim())
    if (m.eitje_id != null && m.eitje_id !== '') keys.add(String(m.eitje_id))
    if (Array.isArray(m.eitje_ids)) {
      for (const v of m.eitje_ids) {
        if (v != null && v !== '') keys.add(String(v))
      }
    }
    for (const k of keys) {
      if (!out.has(k)) out.set(k, memberId)
    }
  }
  return out
}

export function memberIdForUser (
  map: Map<string, string>,
  userId: string,
): string | null {
  const id = String(userId ?? '').trim()
  if (!id) return null
  return map.get(id) ?? null
}
