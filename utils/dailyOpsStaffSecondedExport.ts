/**
 * @registry-id: dailyOpsStaffSecondedExport
 * @created: 2026-09-03T17:55:00.000Z
 * @last-modified: 2026-09-03T17:55:00.000Z
 * @description: Compact + extended plain-text export for Seconded FT staff
 * @last-fix: [2026-09-03] Phase 4 text download helpers
 *
 * @exports-to:
 * ✓ components/daily-ops/staff/StaffSecondedTab.vue
 */

import type { DailyOpsStaffSecondedDto } from '~/types/daily-ops-staff'

function fmtHours (n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2)
}

/** Name + per-location totals only. */
export function formatSecondedCompact (
  payload: DailyOpsStaffSecondedDto,
  monthLabel: string,
): string {
  const lines: string[] = [
    `Seconded (Gedetacheerd) — FT · ${monthLabel}`,
    `${payload.staffCount} staff · ${fmtHours(payload.staff.reduce((s, p) => s + p.totalHours, 0))}h total`,
    '',
  ]

  for (const person of payload.staff) {
    lines.push(`${person.userName} — ${person.locationCount} venues — ${fmtHours(person.totalHours)}h`)
    for (const loc of person.locations) {
      lines.push(`  ${loc.locationName}  ${fmtHours(loc.hours)}h`)
    }
    lines.push('')
  }

  return lines.join('\n').trimEnd() + '\n'
}

/** Name + every location × team hour line. */
export function formatSecondedExtended (
  payload: DailyOpsStaffSecondedDto,
  monthLabel: string,
): string {
  const lines: string[] = [
    `Seconded (Gedetacheerd) — FT · ${monthLabel} · extended`,
    `${payload.staffCount} staff · ${fmtHours(payload.staff.reduce((s, p) => s + p.totalHours, 0))}h total`,
    '',
  ]

  for (const person of payload.staff) {
    lines.push(`${person.userName} — ${person.locationCount} venues — ${fmtHours(person.totalHours)}h`)
    for (const loc of person.locations) {
      for (const team of loc.teams) {
        lines.push(`  ${loc.locationName}  |  ${team.teamName}  |  ${fmtHours(team.hours)}h`)
      }
    }
    lines.push('')
  }

  return lines.join('\n').trimEnd() + '\n'
}

export function downloadTextFile (filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function copyText (content: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(content)
    return true
  } catch {
    return false
  }
}
