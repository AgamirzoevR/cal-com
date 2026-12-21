import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { client } from '@/api/client'
import {
  getMeetingType,
  getMeetingTypeSlots,
  type BookingWindow,
  type MeetingType,
  type SlotsResponse,
  type WorkingHours,
} from '@/api/generated'
import { Button } from '@/components/ui/button'

type PageState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error' }
  | { status: 'loaded'; meetingType: MeetingType; slots: SlotsResponse }

const linkClassName =
  'text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80'
const dayButtonClassName =
  'h-auto min-h-14 flex-col gap-0.5 px-2 py-2 text-center text-xs leading-tight whitespace-normal sm:text-sm'
const slotButtonClassName = 'w-full'

const weekdayOrder = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const weekdayShortLabels: Record<string, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
}
const weekdayByDateIndex = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const monthShortNames = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сент',
  'окт',
  'нояб',
  'дек',
]
const monthGenitiveNames = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

interface DateParts {
  year: number
  month: number
  day: number
}

function parseDateParts(date: string): DateParts {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return { year, month, day }
}

function formatDayButtonLabel(date: string): string {
  const { year, month, day } = parseDateParts(date)
  const weekdayIndex = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  const weekday = weekdayByDateIndex[weekdayIndex] ?? ''
  const monthName = monthShortNames[month - 1] ?? ''
  return `${weekday}, ${day} ${monthName}`
}

function formatBookingWindowDate(date: string): string {
  const { month, day } = parseDateParts(date)
  const monthName = monthGenitiveNames[month - 1] ?? ''
  return `${day} ${monthName}`
}

function formatWeekdays(weekdays: string[]): string {
  const indexed = weekdays
    .map((weekday) => ({ weekday, order: weekdayOrder.indexOf(weekday) }))
    .filter((item) => item.order >= 0)
    .sort((first, second) => first.order - second.order)

  if (indexed.length === 0) {
    return ''
  }

  const labels = indexed.map((item) => weekdayShortLabels[item.weekday] ?? '')
  const consecutive = indexed.every((item, index) => {
    if (index === 0) {
      return true
    }
    const previous = indexed[index - 1]
    return previous !== undefined && item.order === previous.order + 1
  })

  if (indexed.length > 1 && consecutive) {
    return `${labels[0] ?? ''}\u2013${labels.at(-1) ?? ''}`
  }

  return labels.join(', ')
}

function formatWorkingHours(workingHours: WorkingHours, timeZone: string): string {
  const weekdays = formatWeekdays(workingHours.weekdays)
  return `Рабочие часы: ${weekdays}, ${workingHours.startTime}\u2013${workingHours.endTime} (${timeZone})`
}

function formatBookingWindow(bookingWindow: BookingWindow): string {
  return `Окно записи: ${formatBookingWindowDate(bookingWindow.startDate)} \u2014 ${formatBookingWindowDate(bookingWindow.endDate)}`
}

function formatSlotTime(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const hour = parts.find((part) => part.type === 'hour')?.value ?? ''
  const minute = parts.find((part) => part.type === 'minute')?.value ?? ''
  return `${hour}:${minute}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMeetingTypeNotFound(error: unknown, status: number | undefined): boolean {
  return status === 404 && isRecord(error) && error.code === 'MEETING_TYPE_NOT_FOUND'
}

function MeetingTypePage() {
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<PageState>(() =>
    id === undefined ? { status: 'not-found' } : { status: 'loading' },
  )
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (id === undefined) {
      return
    }

    let cancelled = false

    async function loadMeetingType(id: string) {
      try {
        const [meetingTypeResult, slotsResult] = await Promise.all([
          getMeetingType({ client, path: { id } }),
          getMeetingTypeSlots({ client, path: { id } }),
        ])
        if (cancelled) {
          return
        }

        if (meetingTypeResult.data === undefined) {
          setState(
            isMeetingTypeNotFound(
              meetingTypeResult.error,
              meetingTypeResult.response?.status,
            )
              ? { status: 'not-found' }
              : { status: 'error' },
          )
          return
        }

        if (slotsResult.data === undefined) {
          setState(
            isMeetingTypeNotFound(slotsResult.error, slotsResult.response?.status)
              ? { status: 'not-found' }
              : { status: 'error' },
          )
          return
        }

        const firstAvailableDay = slotsResult.data.days.find(
          (day) => day.slots.length > 0,
        )
        setSelectedDate(firstAvailableDay?.date ?? null)
        setSelectedSlotStart(null)
        setState({
          status: 'loaded',
          meetingType: meetingTypeResult.data,
          slots: slotsResult.data,
        })
      } catch {
        if (!cancelled) {
          setState({ status: 'error' })
        }
      }
    }

    void loadMeetingType(id)

    return () => {
      cancelled = true
    }
  }, [id, attempt])

  function handleRetry() {
    setSelectedDate(null)
    setSelectedSlotStart(null)
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  function handleSelectDay(date: string) {
    setSelectedDate(date)
    setSelectedSlotStart(null)
  }

  function handleSelectSlot(start: string) {
    setSelectedSlotStart(start)
  }

  return (
    <>
      <title>Запись — Запись на звонок</title>
      <div className="flex flex-col gap-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Запись</h1>

        {state.status === 'loading' && (
          <p className="text-muted-foreground">Загрузка…</p>
        )}

        {state.status === 'error' && (
          <div role="alert" className="flex flex-col items-start gap-4">
            <p>Не удалось загрузить данные. Попробуйте ещё раз.</p>
            <Button type="button" onClick={handleRetry}>
              Повторить
            </Button>
          </div>
        )}

        {state.status === 'not-found' && (
          <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold tracking-tight">
              Тип встречи не найден
            </h2>
            <p className="text-muted-foreground">
              Такого типа встречи нет или ссылка устарела. Выберите другой тип встречи.
            </p>
            <div>
              <Link to="/book" className={linkClassName}>
                К типам встреч
              </Link>
            </div>
          </div>
        )}

        {state.status === 'loaded' && (
          <MeetingTypeCalendar
            meetingType={state.meetingType}
            slots={state.slots}
            selectedDate={selectedDate}
            selectedSlotStart={selectedSlotStart}
            onSelectDay={handleSelectDay}
            onSelectSlot={handleSelectSlot}
          />
        )}
      </div>
    </>
  )
}

interface MeetingTypeCalendarProps {
  meetingType: MeetingType
  slots: SlotsResponse
  selectedDate: string | null
  selectedSlotStart: string | null
  onSelectDay: (date: string) => void
  onSelectSlot: (start: string) => void
}

function MeetingTypeCalendar({
  meetingType,
  slots,
  selectedDate,
  selectedSlotStart,
  onSelectDay,
  onSelectSlot,
}: MeetingTypeCalendarProps) {
  const hasAnySlots = slots.days.some((day) => day.slots.length > 0)
  const selectedDay = slots.days.find((day) => day.date === selectedDate)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight">{meetingType.title}</h2>
        {meetingType.description && (
          <p className="text-sm whitespace-pre-line text-muted-foreground">
            {meetingType.description}
          </p>
        )}
        <p className="text-sm font-medium">{meetingType.durationMinutes} минут</p>
      </div>

      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Календарь</h2>
          <p className="text-sm text-muted-foreground">
            {formatWorkingHours(slots.workingHours, slots.timeZone)}
          </p>
          <p className="text-sm text-muted-foreground">
            {formatBookingWindow(slots.bookingWindow)}
          </p>
        </div>

        {!hasAnySlots ? (
          <div className="flex flex-col items-start gap-4">
            <p>Свободных слотов на ближайшие 14 дней нет.</p>
            <Link to="/book" className={linkClassName}>
              К типам встреч
            </Link>
          </div>
        ) : (
          <>
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7"
              role="group"
              aria-label="Дни Окна записи"
            >
              {slots.days.map((day) => {
                const hasSlots = day.slots.length > 0
                const isSelected = day.date === selectedDate

                return (
                  <Button
                    key={day.date}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    disabled={!hasSlots}
                    aria-pressed={isSelected}
                    onClick={() => onSelectDay(day.date)}
                    className={
                      hasSlots
                        ? dayButtonClassName
                        : `${dayButtonClassName} text-muted-foreground`
                    }
                  >
                    <span>{formatDayButtonLabel(day.date)}</span>
                    {!hasSlots && (
                      <span className="text-[0.65rem] font-normal">нет мест</span>
                    )}
                  </Button>
                )
              })}
            </div>

            {selectedDay && selectedDay.slots.length > 0 && (
              <div
                className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5"
                role="group"
                aria-label="Свободные слоты"
              >
                {selectedDay.slots.map((slot) => {
                  const isSelected = slot.start === selectedSlotStart
                  return (
                    <Button
                      key={slot.start}
                      type="button"
                      variant={isSelected ? 'default' : 'outline'}
                      aria-pressed={isSelected}
                      onClick={() => onSelectSlot(slot.start)}
                      className={slotButtonClassName}
                    >
                      {formatSlotTime(slot.start, slots.timeZone)}
                    </Button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

export { MeetingTypePage }
