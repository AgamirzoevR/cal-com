import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { client } from '@/api/client'
import {
  createReservation,
  getMeetingType,
  getMeetingTypeSlots,
  type BookingWindow,
  type MeetingType,
  type Reservation,
  type Slot,
  type SlotsResponse,
  type WorkingHours,
} from '@/api/generated'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

type PageState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error' }
  | { status: 'loaded'; meetingType: MeetingType; slots: SlotsResponse }

type GuestField = 'name' | 'email' | 'comment'
type GuestValues = Record<GuestField, string>
type GuestFieldErrors = Partial<Record<GuestField, string>>

const emptyGuestValues: GuestValues = {
  name: '',
  email: '',
  comment: '',
}

const guestFieldByServerField = new Map<string, GuestField>([
  ['guest.name', 'name'],
  ['guest.email', 'email'],
  ['guest.comment', 'comment'],
])

const createReservationErrorMessage =
  'Не удалось создать запись. Попробуйте ещё раз позже.'
const reservationConflictMessage =
  'Это время уже занято. Выберите другое время.'

const linkClassName =
  'text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80'
const dayButtonClassName =
  'h-auto min-h-14 flex-col gap-0.5 px-2 py-2 text-center text-xs leading-tight whitespace-normal sm:text-sm'
const slotButtonClassName = 'w-full'
const inputClassName =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40'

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

function formatReservationInterval(
  start: string,
  end: string,
  timeZone: string,
): string {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(start))
  const partValue = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ''
  const year = Number(partValue('year'))
  const month = Number(partValue('month'))
  const day = Number(partValue('day'))
  const monthName = monthGenitiveNames[month - 1] ?? ''
  return `${day} ${monthName} ${year}, ${formatSlotTime(start, timeZone)}\u2013${formatSlotTime(end, timeZone)} (${timeZone})`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMeetingTypeNotFound(error: unknown, status: number | undefined): boolean {
  return status === 404 && isRecord(error) && error.code === 'MEETING_TYPE_NOT_FOUND'
}

function extractGuestFieldErrors(error: unknown): GuestFieldErrors | null {
  if (!isRecord(error) || !Array.isArray(error.fieldErrors)) {
    return null
  }

  const fieldErrors: GuestFieldErrors = {}
  let hasFieldError = false

  for (const item of error.fieldErrors) {
    if (
      !isRecord(item) ||
      typeof item.field !== 'string' ||
      typeof item.message !== 'string'
    ) {
      continue
    }
    const field = guestFieldByServerField.get(item.field)
    if (field === undefined) {
      continue
    }
    fieldErrors[field] = item.message
    hasFieldError = true
  }

  return hasFieldError ? fieldErrors : null
}

function MeetingTypePage() {
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<PageState>(() =>
    id === undefined ? { status: 'not-found' } : { status: 'loading' },
  )
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [guestValues, setGuestValues] = useState<GuestValues>(emptyGuestValues)
  const [fieldErrors, setFieldErrors] = useState<GuestFieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(
    null,
  )
  const isSubmittingRef = useRef(false)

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
        setShowForm(false)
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
    setShowForm(false)
    setFieldErrors({})
    setSubmitError(null)
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }

  function handleSelectDay(date: string) {
    setSelectedDate(date)
    setSelectedSlotStart(null)
    setShowForm(false)
    setFieldErrors({})
    setSubmitError(null)
  }

  function handleSelectSlot(start: string) {
    setSelectedSlotStart(start)
    setShowForm(true)
    setFieldErrors({})
    setSubmitError(null)
  }

  function handleGuestFieldChange(field: GuestField, value: string) {
    setGuestValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      isSubmittingRef.current ||
      state.status !== 'loaded' ||
      selectedSlotStart === null
    ) {
      return
    }

    isSubmittingRef.current = true
    setIsSubmitting(true)
    setFieldErrors({})
    setSubmitError(null)

    const { meetingType } = state

    try {
      const result = await createReservation({
        client,
        body: {
          meetingTypeId: meetingType.id,
          start: selectedSlotStart,
          guest: {
            name: guestValues.name,
            email: guestValues.email,
            comment: guestValues.comment,
          },
        },
      })

      if (result.data !== undefined) {
        setConfirmedReservation(result.data)
        return
      }

      const status = result.response?.status
      const error: unknown = result.error

      if (status === 400 && isRecord(error)) {
        const nextFieldErrors = extractGuestFieldErrors(error)
        if (nextFieldErrors !== null) {
          setFieldErrors(nextFieldErrors)
          return
        }
        if (typeof error.message === 'string' && error.message.length > 0) {
          setSubmitError(error.message)
          return
        }
      }

      if (
        status === 409 &&
        isRecord(error) &&
        error.code === 'RESERVATION_CONFLICT'
      ) {
        setSelectedSlotStart(null)
        setFieldErrors({})
        setSubmitError(
          typeof error.message === 'string' && error.message.length > 0
            ? error.message
            : reservationConflictMessage,
        )
        try {
          const slotsResult = await getMeetingTypeSlots({
            client,
            path: { id: meetingType.id },
          })
          if (slotsResult.data !== undefined) {
            setState((current) =>
              current.status === 'loaded'
                ? { ...current, slots: slotsResult.data }
                : current,
            )
          }
        } catch {
          // Keep the conflict message and the entered guest data if refresh fails.
        }
        return
      }

      setSubmitError(createReservationErrorMessage)
    } catch {
      setSubmitError(createReservationErrorMessage)
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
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

        {state.status === 'loaded' &&
          (confirmedReservation !== null ? (
            <ReservationConfirmation
              reservation={confirmedReservation}
              timeZone={state.slots.timeZone}
            />
          ) : (
            <MeetingTypeCalendar
              meetingType={state.meetingType}
              slots={state.slots}
              selectedDate={selectedDate}
              selectedSlotStart={selectedSlotStart}
              showForm={showForm}
              onSelectDay={handleSelectDay}
              onSelectSlot={handleSelectSlot}
              guestValues={guestValues}
              fieldErrors={fieldErrors}
              submitError={submitError}
              isSubmitting={isSubmitting}
              onGuestFieldChange={handleGuestFieldChange}
              onSubmit={handleSubmit}
            />
          ))}
      </div>
    </>
  )
}

interface MeetingTypeCalendarProps {
  meetingType: MeetingType
  slots: SlotsResponse
  selectedDate: string | null
  selectedSlotStart: string | null
  showForm: boolean
  onSelectDay: (date: string) => void
  onSelectSlot: (start: string) => void
  guestValues: GuestValues
  fieldErrors: GuestFieldErrors
  submitError: string | null
  isSubmitting: boolean
  onGuestFieldChange: (field: GuestField, value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

function MeetingTypeCalendar({
  meetingType,
  slots,
  selectedDate,
  selectedSlotStart,
  showForm,
  onSelectDay,
  onSelectSlot,
  guestValues,
  fieldErrors,
  submitError,
  isSubmitting,
  onGuestFieldChange,
  onSubmit,
}: MeetingTypeCalendarProps) {
  const hasAnySlots = slots.days.some((day) => day.slots.length > 0)
  const selectedDay = slots.days.find((day) => day.date === selectedDate)
  const selectedSlot = selectedDay?.slots.find(
    (slot) => slot.start === selectedSlotStart,
  )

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

            {selectedDay && selectedDay.slots.length === 0 && (
              <p className="text-sm text-muted-foreground">
                В этот день свободных слотов нет.
              </p>
            )}
          </>
        )}

        {showForm && (
          <ReservationForm
            slot={selectedSlot}
            timeZone={slots.timeZone}
            values={guestValues}
            fieldErrors={fieldErrors}
            generalError={submitError}
            isSubmitting={isSubmitting}
            onFieldChange={onGuestFieldChange}
            onSubmit={onSubmit}
          />
        )}
      </section>
    </div>
  )
}

interface ReservationFormProps {
  slot: Slot | undefined
  timeZone: string
  values: GuestValues
  fieldErrors: GuestFieldErrors
  generalError: string | null
  isSubmitting: boolean
  onFieldChange: (field: GuestField, value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

function ReservationForm({
  slot,
  timeZone,
  values,
  fieldErrors,
  generalError,
  isSubmitting,
  onFieldChange,
  onSubmit,
}: ReservationFormProps) {
  return (
    <Card>
      <CardHeader>
        <h3 className="font-heading text-base leading-snug font-medium">Данные Гостя</h3>
        {slot && (
          <p className="text-sm text-muted-foreground">
            Выбрано: {formatReservationInterval(slot.start, slot.end, timeZone)}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reservation-guest-name" className="text-sm font-medium">
              Имя
            </label>
            <input
              id="reservation-guest-name"
              name="name"
              type="text"
              autoComplete="name"
              className={inputClassName}
              value={values.name}
              onChange={(event) => onFieldChange('name', event.target.value)}
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={
                fieldErrors.name ? 'reservation-guest-name-error' : undefined
              }
            />
            {fieldErrors.name && (
              <p id="reservation-guest-name-error" className="text-sm text-destructive">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reservation-guest-email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="reservation-guest-email"
              name="email"
              type="text"
              inputMode="email"
              autoComplete="email"
              className={inputClassName}
              value={values.email}
              onChange={(event) => onFieldChange('email', event.target.value)}
              aria-invalid={fieldErrors.email ? true : undefined}
              aria-describedby={
                fieldErrors.email ? 'reservation-guest-email-error' : undefined
              }
            />
            {fieldErrors.email && (
              <p
                id="reservation-guest-email-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reservation-guest-comment"
              className="text-sm font-medium"
            >
              Комментарий
            </label>
            <textarea
              id="reservation-guest-comment"
              name="comment"
              rows={4}
              className={inputClassName}
              value={values.comment}
              onChange={(event) => onFieldChange('comment', event.target.value)}
              aria-invalid={fieldErrors.comment ? true : undefined}
              aria-describedby={
                fieldErrors.comment ? 'reservation-guest-comment-error' : undefined
              }
            />
            {fieldErrors.comment && (
              <p
                id="reservation-guest-comment-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.comment}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isSubmitting}>
              Записаться
            </Button>
            {generalError && (
              <p role="alert" className="text-sm text-destructive">
                {generalError}
              </p>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

interface ReservationConfirmationProps {
  reservation: Reservation
  timeZone: string
}

function ReservationConfirmation({
  reservation,
  timeZone,
}: ReservationConfirmationProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Вы записаны</h2>
        <p className="text-lg font-medium">{reservation.meetingType.title}</p>
        <p className="text-sm text-muted-foreground">
          {formatReservationInterval(reservation.start, reservation.end, timeZone)}
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <h3 className="font-heading text-base leading-snug font-medium">Данные Гостя</h3>
        <p>{reservation.guest.name}</p>
        <p>{reservation.guest.email}</p>
        {reservation.guest.comment !== '' && (
          <p className="whitespace-pre-line">{reservation.guest.comment}</p>
        )}
      </section>

      <nav aria-label="Действия после записи" className="flex flex-wrap gap-4">
        <Link to="/book" className={linkClassName}>
          Записаться ещё раз
        </Link>
        <Link to="/" className={linkClassName}>
          На главную
        </Link>
      </nav>
    </div>
  )
}

export { MeetingTypePage }
