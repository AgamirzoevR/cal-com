import { Link } from 'react-router'

function HomeLink() {
  return (
    <Link
      to="/"
      className="text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
    >
      На главную
    </Link>
  )
}

export { HomeLink }
