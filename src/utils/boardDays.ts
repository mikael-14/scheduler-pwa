import { intlLocale } from '../i18n'

/**
 * Calendar days of the day boards ("YYYY-MM-DD", the shelter's days): worked out in UTC, so no
 * timezone or summer time moves them.
 */

const toDate = (day: string) => new Date(`${day}T00:00:00Z`)

/** The day `count` days after (before, when negative). */
export function addDays(day: string, count: number): string {
  const date = toDate(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/** That day when it is a Sunday, or the Sunday after. */
export function nextSunday(day: string): string {
  return addDays(day, (7 - toDate(day).getUTCDay()) % 7)
}

/** "qua, 31/12" in the app's language. */
export function boardDayLabel(day: string): string {
  return new Intl.DateTimeFormat(intlLocale(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(toDate(day))
}
