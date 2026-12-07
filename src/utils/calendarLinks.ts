import type { Schedule } from '../api/schedules'
import { toInputDate } from './datetime'

/** 2026-12-07T10:00:00Z → 20261207T100000Z */
const utcStamp = (value: string | Date) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** 2026-12-07 → 20261207, moved by some days (all-day ends are exclusive in calendars). */
const dateStamp = (day: string, addDays = 0) => {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + addDays)
  return date.toISOString().slice(0, 10).replace(/-/g, '')
}

/** The schedule's page in this app, to open it from the calendar event. */
export const scheduleAppUrl = (schedule: Schedule) => `${window.location.origin}/schedules/${schedule.id}`

/**
 * Google Calendar's "new event" screen with the schedule filled in: the person saves it there.
 * A copy: later changes in the app do not follow (the calendar feed in Settings does that).
 */
export function googleCalendarUrl(schedule: Schedule, title: string): string {
  let dates: string
  if (schedule.all_day) {
    const first = toInputDate(schedule.start)
    const last = toInputDate(schedule.end) || first
    dates = `${dateStamp(first)}/${dateStamp(last < first ? first : last, 1)}`
  } else {
    const start = new Date(schedule.start)
    const end = schedule.end && new Date(schedule.end) > start ? new Date(schedule.end) : new Date(start.getTime() + 3600_000)
    dates = `${utcStamp(start)}/${utcStamp(end)}`
  }

  const details = [schedule.description, scheduleAppUrl(schedule)].filter(Boolean).join('\n\n')
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates, details })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** Apple devices: their Calendar opens .ics files and webcal:// subscriptions itself. */
export const isAppleDevice = () => /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)
