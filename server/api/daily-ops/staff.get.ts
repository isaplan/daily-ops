/**
 * @registry-id: dailyOpsStaffHubGet
 * @created: 2026-06-10T12:00:00.000Z
 * @last-modified: 2026-11-08T14:05:00.000Z
 * @description: Staff hub list — alias of eitje-staff hub for /daily-ops/staff page
 * @last-fix: [2026-11-08] Also feeds Briefing Personnel Staff sheet
 * @adr-ref: ADR-013, ADR-023
 * @data-source: direct-db
 * @read-cache-json: none
 *
 * @exports-to:
 * ✓ pages/daily-ops/staff/index.vue
 * ✓ pages/daily-briefing/personnel/staff.vue
 */

export { default } from './eitje-staff.get'
