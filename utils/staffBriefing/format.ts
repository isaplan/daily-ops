/**
 * @registry-id: staffBriefingFormat
 * @created: 2026-11-03T18:15:00.000Z
 * @last-modified: 2026-11-03T21:15:00.000Z
 * @description: Format helpers for staff productivity briefing HTML (EU notation)
 * @last-fix: [2026-11-03] European thousands/decimal separators (nl-NL)
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingApp.vue
 * ✓ components/staffBriefing/StaffBriefingSummary.vue
 */

const EU = 'nl-NL'

export const staffBriefingEur = (n: number): string =>
  `€${Math.round(n).toLocaleString(EU)}`

export const staffBriefingHrs = (n: number): string =>
  `${(Math.round(n * 10) / 10).toLocaleString(EU, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}h`

export const staffBriefingPct = (n: number): string =>
  `${Math.round(n).toLocaleString(EU)}%`

export const staffBriefingNum = (n: number, digits = 0): string =>
  n.toLocaleString(EU, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })

export const staffBriefingDayLabel = (ymd: string, wd: string): string => {
  const day = Number(ymd.slice(8, 10))
  const month = Number(ymd.slice(5, 7))
  return `${wd} ${day}-${month}`
}

export const staffBriefingJoinNames = (a: string, b: string): string => {
  const parts = [a, b].filter((s) => s && s !== '—')
  return parts.length ? parts.join(' · ') : '—'
}
