export const TIME_ZONE = 'Europe/Moscow'
export const BOOKING_WINDOW_DAYS = 14
export const MOSCOW_UTC_OFFSET_MINUTES = 3 * 60

const MINUTE_MS = 60_000

export interface LocalDate {
  year: number
  month: number
  day: number
}

export interface BookingWindow {
  startDate: string
  endDate: string
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}

function formatLocalDate(date: LocalDate): string {
  return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}`
}

function parseDateString(date: string): LocalDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) {
    throw new Error(`Invalid calendar date: ${date}`)
  }

  const [, year, month, day] = match
  if (year === undefined || month === undefined || day === undefined) {
    throw new Error(`Invalid calendar date: ${date}`)
  }

  return {
    year: Number(year),
    month: Number(month),
    day: Number(day),
  }
}

export function toMoscowDateString(instant: Date): string {
  const shifted = new Date(instant.getTime() + MOSCOW_UTC_OFFSET_MINUTES * MINUTE_MS)
  return formatLocalDate({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  })
}

export function addDays(date: string, days: number): string {
  const { year, month, day } = parseDateString(date)
  const shifted = new Date(Date.UTC(year, month - 1, day + days))
  return formatLocalDate({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  })
}

export function getDayOfWeek(date: string): number {
  const { year, month, day } = parseDateString(date)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function moscowTimeToUtc(date: string, hour: number, minute = 0): Date {
  const { year, month, day } = parseDateString(date)
  return new Date(
    Date.UTC(year, month - 1, day, hour, minute, 0, 0) -
      MOSCOW_UTC_OFFSET_MINUTES * MINUTE_MS,
  )
}

export function getBookingWindow(now: Date): BookingWindow {
  const startDate = toMoscowDateString(now)
  return {
    startDate,
    endDate: addDays(startDate, BOOKING_WINDOW_DAYS - 1),
  }
}

export function formatCanonicalInstant(instant: Date): string {
  return instant.toISOString().replace(/\.\d{3}Z$/, 'Z')
}
