/**
 * Pure rules for placing a Bork order on a register business day + hour.
 *
 * Business day = 08:00 Amsterdam → 07:59 next calendar day.
 *
 * Two time bases:
 * - paid:    when the ticket was closed (ticket.ActualDate + ticket.Time). This is what the
 *            morning register report (Basis Rapport) counts. Open tickets (ActualDate 10101)
 *            fall back to the order time.
 * - ordered: when the order was rung in (order.Date + order.Time).
 *
 * Internal tickets ("Eigen Verbruik", staff consumption) are not sales: the register report
 * lists them separately, so they are excluded from revenue and reported as `internal`.
 */

export type BorkPlacement = {
  businessDate: string
  businessHour: number
  calendarDate: string
  calendarHour: number
}

export const BORK_OPEN_TICKET_DATE = 10101

export function borkCompactDateToYmd (value: unknown): string | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= BORK_OPEN_TICKET_DATE) return null
  const s = String(Math.trunc(n)).padStart(8, '0')
  if (s === '00000000') return null
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
}

export function parseBorkHour (time: unknown): number | null {
  const m = String(time ?? '').match(/^(\d{1,2}):/)
  if (!m || m[1] == null) return null
  const h = parseInt(m[1], 10)
  return h >= 0 && h <= 23 ? h : null
}

export function addDaysYmd (ymd: string, delta: number): string {
  const [y = 0, m = 1, d = 1] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

export function placeOnBusinessDay (calendarDate: string, calendarHour: number): BorkPlacement {
  if (calendarHour >= 8) {
    return { businessDate: calendarDate, businessHour: calendarHour - 8, calendarDate, calendarHour }
  }
  return {
    businessDate: addDaysYmd(calendarDate, -1),
    businessHour: calendarHour + 16,
    calendarDate,
    calendarHour,
  }
}

export function isBorkTicketOpen (ticket: { ActualDate?: unknown } | null | undefined): boolean {
  return Number(ticket?.ActualDate) === BORK_OPEN_TICKET_DATE
}

export function isBorkTicketInternal (ticket: { Internal?: unknown } | null | undefined): boolean {
  return String(ticket?.Internal ?? '').trim().length > 0
}

/** When the order was rung in. Null when the order has no usable date/time. */
export function placeOrdered (order: { Date?: unknown; ActualDate?: unknown; Time?: unknown }): BorkPlacement | null {
  const date = borkCompactDateToYmd(order.Date) ?? borkCompactDateToYmd(order.ActualDate)
  const hour = parseBorkHour(order.Time)
  if (!date || hour == null) return null
  return placeOnBusinessDay(date, hour)
}

/** When the ticket was paid/closed; open tickets use the order time. */
export function placePaid (
  ticket: { ActualDate?: unknown; Time?: unknown },
  order: { Date?: unknown; ActualDate?: unknown; Time?: unknown },
): BorkPlacement | null {
  if (!isBorkTicketOpen(ticket)) {
    const date = borkCompactDateToYmd(ticket.ActualDate)
    const hour = parseBorkHour(ticket.Time)
    if (date && hour != null) return placeOnBusinessDay(date, hour)
  }
  return placeOrdered(order)
}

/** Calendar dump dates that can hold orders for a business day: that day and the next. */
export function dumpDatesForBusinessDay (businessDate: string): [string, string] {
  return [businessDate, addDaysYmd(businessDate, 1)]
}

/**
 * A business day may be rewritten only when every dump it depends on is present
 * (the next-day dump may be missing only while that calendar day has not happened yet).
 * Otherwise a failed fetch would wipe good rows and leave a gap.
 */
export function isBusinessDayCovered (
  businessDate: string,
  availableDumpDates: ReadonlySet<string>,
  todayCalendarYmd: string,
): boolean {
  const [same, next] = dumpDatesForBusinessDay(businessDate)
  if (!availableDumpDates.has(same)) return false
  return availableDumpDates.has(next) || next > todayCalendarYmd
}
