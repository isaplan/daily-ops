export type EnvironmentId =
  | 'daily-ops'
  | 'daily-notes'
  | 'daily-menu-products'
  | 'weekly-reports'
  | 'staff-org'
  | 'daily-briefing'

export const ENVIRONMENT_LABELS: Record<EnvironmentId, string> = {
  'daily-ops': 'Daily Ops',
  'daily-notes': 'Daily Notes',
  'daily-menu-products': 'Daily Menu & Products',
  'weekly-reports': 'Daily Reports',
  'staff-org': 'Staff Org',
  'daily-briefing': 'Daily Briefing',
}

export const ENVIRONMENT_INITIALS: Record<EnvironmentId, string> = {
  'daily-ops': 'DO',
  'daily-notes': 'DN',
  'daily-menu-products': 'DMP',
  'weekly-reports': 'DR',
  'staff-org': 'SO',
  'daily-briefing': 'DB',
}
