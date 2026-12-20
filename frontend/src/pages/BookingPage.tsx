import { HomeLink } from '@/components/HomeLink'

function BookingPage() {
  return (
    <>
      <title>Запись — Запись на звонок</title>
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Запись</h1>
        <p className="text-lg text-muted-foreground">
          Запись пока недоступна: здесь появится выбор типа встречи, дня и времени.
        </p>
        <div>
          <HomeLink />
        </div>
      </div>
    </>
  )
}

export { BookingPage }
