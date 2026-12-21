import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { client } from '@/api/client'
import { createMeetingType } from '@/api/generated'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

type FieldName = 'id' | 'title' | 'description' | 'durationMinutes'
type FormValues = Record<FieldName, string>
type FieldErrors = Partial<Record<FieldName, string>>

const emptyValues: FormValues = {
  id: '',
  title: '',
  description: '',
  durationMinutes: '',
}

const fieldNameSet = new Set<string>(['id', 'title', 'description', 'durationMinutes'])
const createErrorMessage = 'Не удалось создать тип встречи. Попробуйте ещё раз позже.'
const linkClassName =
  'text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80'
const inputClassName =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFieldName(value: string): value is FieldName {
  return fieldNameSet.has(value)
}

function extractFieldErrors(error: unknown): FieldErrors | null {
  if (!isRecord(error) || !Array.isArray(error.fieldErrors)) {
    return null
  }

  const fieldErrors: FieldErrors = {}
  let hasFieldError = false

  for (const item of error.fieldErrors) {
    if (
      !isRecord(item) ||
      typeof item.field !== 'string' ||
      typeof item.message !== 'string' ||
      !isFieldName(item.field)
    ) {
      continue
    }
    fieldErrors[item.field] = item.message
    hasFieldError = true
  }

  return hasFieldError ? fieldErrors : null
}

function OwnerPage() {
  const [values, setValues] = useState<FormValues>(emptyValues)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function setFieldValue(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setShowSuccess(false)
    setGeneralError(null)
    setFieldErrors({})

    try {
      const result = await createMeetingType({
        client,
        body: {
          id: values.id,
          title: values.title,
          description: values.description,
          durationMinutes: Number(values.durationMinutes),
        },
      })

      if (result.error === undefined) {
        setValues(emptyValues)
        setShowSuccess(true)
        return
      }

      const status = result.response?.status
      const error: unknown = result.error

      if ((status === 400 || status === 409) && isRecord(error)) {
        const nextFieldErrors = extractFieldErrors(error)
        if (nextFieldErrors) {
          setFieldErrors(nextFieldErrors)
          return
        }
        if (typeof error.message === 'string' && error.message.length > 0) {
          setGeneralError(error.message)
          return
        }
      }

      setGeneralError(createErrorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <title>Страница владельца — Запись на звонок</title>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Страница владельца
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Страница доступна без входа. Любой, кто знает её адрес, может создавать типы
            встреч и видеть данные гостей.
          </p>
          <nav aria-label="Навигация по страницам" className="flex flex-wrap gap-4">
            <Link to="/book" className={linkClassName}>
              Страница записи
            </Link>
            <Link to="/" className={linkClassName}>
              На главную
            </Link>
          </nav>
        </div>

        <Card>
          <CardHeader>
            <h2 className="font-heading text-base leading-snug font-medium">
              Новый тип встречи
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="meeting-type-id" className="text-sm font-medium">
                  id
                </label>
                <input
                  id="meeting-type-id"
                  name="id"
                  type="text"
                  autoComplete="off"
                  className={inputClassName}
                  value={values.id}
                  onChange={(event) => setFieldValue('id', event.target.value)}
                  aria-invalid={fieldErrors.id ? true : undefined}
                  aria-describedby={
                    fieldErrors.id
                      ? 'meeting-type-id-hint meeting-type-id-error'
                      : 'meeting-type-id-hint'
                  }
                />
                <p id="meeting-type-id-hint" className="text-xs text-muted-foreground">
                  Строчные латинские буквы, цифры и дефис; например, intro-call
                </p>
                {fieldErrors.id && (
                  <p id="meeting-type-id-error" className="text-sm text-destructive">
                    {fieldErrors.id}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="meeting-type-title" className="text-sm font-medium">
                  Название
                </label>
                <input
                  id="meeting-type-title"
                  name="title"
                  type="text"
                  autoComplete="off"
                  className={inputClassName}
                  value={values.title}
                  onChange={(event) => setFieldValue('title', event.target.value)}
                  aria-invalid={fieldErrors.title ? true : undefined}
                  aria-describedby={
                    fieldErrors.title
                      ? 'meeting-type-title-hint meeting-type-title-error'
                      : 'meeting-type-title-hint'
                  }
                />
                <p id="meeting-type-title-hint" className="text-xs text-muted-foreground">
                  До 100 символов
                </p>
                {fieldErrors.title && (
                  <p id="meeting-type-title-error" className="text-sm text-destructive">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="meeting-type-description" className="text-sm font-medium">
                  Описание (необязательно)
                </label>
                <textarea
                  id="meeting-type-description"
                  name="description"
                  rows={4}
                  className={inputClassName}
                  value={values.description}
                  onChange={(event) => setFieldValue('description', event.target.value)}
                  aria-invalid={fieldErrors.description ? true : undefined}
                  aria-describedby={
                    fieldErrors.description
                      ? 'meeting-type-description-hint meeting-type-description-error'
                      : 'meeting-type-description-hint'
                  }
                />
                <p
                  id="meeting-type-description-hint"
                  className="text-xs text-muted-foreground"
                >
                  Простой текст до 500 символов
                </p>
                {fieldErrors.description && (
                  <p
                    id="meeting-type-description-error"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="meeting-type-duration" className="text-sm font-medium">
                  Длительность, минут
                </label>
                <input
                  id="meeting-type-duration"
                  name="durationMinutes"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className={inputClassName}
                  value={values.durationMinutes}
                  onChange={(event) => setFieldValue('durationMinutes', event.target.value)}
                  aria-invalid={fieldErrors.durationMinutes ? true : undefined}
                  aria-describedby={
                    fieldErrors.durationMinutes
                      ? 'meeting-type-duration-hint meeting-type-duration-error'
                      : 'meeting-type-duration-hint'
                  }
                />
                <p id="meeting-type-duration-hint" className="text-xs text-muted-foreground">
                  Целое число от 15 до 540
                </p>
                {fieldErrors.durationMinutes && (
                  <p
                    id="meeting-type-duration-error"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.durationMinutes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  Создать тип встречи
                </Button>
                {generalError && (
                  <p role="alert" className="text-sm text-destructive">
                    {generalError}
                  </p>
                )}
                {showSuccess && (
                  <p role="status" className="text-sm font-medium">
                    Тип встречи создан
                  </p>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export { OwnerPage }
