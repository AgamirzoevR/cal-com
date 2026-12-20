import { Link } from 'react-router'

function NotFoundPage() {
  return (
    <>
      <title>Страница не найдена — Запись на звонок</title>
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Страница не найдена</h1>
        <div>
          <Link
            to="/"
            className="text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
          >
            На главную
          </Link>
        </div>
      </div>
    </>
  )
}

export { NotFoundPage }
