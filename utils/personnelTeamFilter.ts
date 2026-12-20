/**
 * @registry-id: personnelTeamFilter
 * @created: 2026-11-08T15:30:00.000Z
 * @last-modified: 2026-11-08T16:43:00.000Z
 * @description: Map Eitje team names → Personnel team filter buckets
 * @last-fix: [2026-11-08] Add Sick / Leave (ziek, verlof/vrlof) filter chips
 * @adr-ref: ADR-023, ADR-024
 *
 * @exports-to:
 * ✓ composables/usePersonnelBriefingContext.ts
 * ✓ server/utils/dailyBriefing/buildPersonnelSchedule.ts
 * ✓ server/utils/dailyBriefing/buildPersonnelHours.ts
 * ✓ components/staffBriefing/personnel/PersonnelSharedChrome.vue
 */

export const PERSONNEL_TEAM_IDS = ['all', 'kitchen', 'service', 'management', 'sick', 'leave'] as const
export type PersonnelTeamFilter = (typeof PERSONNEL_TEAM_IDS)[number]

export const PERSONNEL_TEAM_OPTIONS: Array<{ id: PersonnelTeamFilter; label: string }> = [
  { id: 'all', label: 'Total' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'service', label: 'Service' },
  { id: 'management', label: 'Management' },
  { id: 'sick', label: 'Sick' },
  { id: 'leave', label: 'Leave' },
]

export function isPersonnelTeamFilter (v: unknown): v is PersonnelTeamFilter {
  return typeof v === 'string' && (PERSONNEL_TEAM_IDS as readonly string[]).includes(v)
}

/** Classify an Eitje team_name into a Personnel filter bucket (or other). */
export function classifyPersonnelTeam (teamName: string): Exclude<PersonnelTeamFilter, 'all'> | 'other' {
  const n = teamName.trim().toLowerCase()
  if (!n || n === '—') return 'other'
  if (n.includes('ziek') || n.includes('sick')) return 'sick'
  if (n.includes('verlof') || n.includes('vrlof') || n.includes('vakantie') || n.includes('leave')) return 'leave'
  if (n === 'keuken' || n === 'kitchen' || n.includes('keuken')) return 'kitchen'
  if (n === 'bediening' || n === 'service' || n.includes('bediening')) return 'service'
  if (n === 'management' || n.includes('management') || n === 'algemeen') return 'management'
  return 'other'
}

export function matchesPersonnelTeamFilter (
  teamName: string,
  filter: PersonnelTeamFilter,
): boolean {
  if (filter === 'all') return true
  return classifyPersonnelTeam(teamName) === filter
}
