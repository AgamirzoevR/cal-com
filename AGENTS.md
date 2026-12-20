# AGENTS.md

## Команды

Инструменты и версии зафиксированы в `mise.toml` и `mise.lock`. Команды запускаются через `mise`:

- `mise install` — установить инструменты (Node, pnpm, hk, pitchfork).
- `mise run install` — установить зависимости pnpm-воркспейса.
- `mise run check` — линтер, проверка типов и тесты (обязателен перед коммитом; та же команда в CI и Git-хуке).
- `mise run lint`, `mise run typecheck`, `mise run test`, `mise run build` — отдельные проверки и сборка.
- `mise run dev:backend`, `mise run dev:frontend` — запуск серверов вручную.

Фоновые серверы (`mise daemons`, pitchfork; `experimental = true` в `mise.toml`):

- `mise daemons start` / `mise daemons stop` — запустить/остановить backend и frontend.
- `mise daemons status` (или `mise daemons ls`) — состояние серверов.
- `mise daemons logs <name>` — логи (`backend` или `frontend`).
- `mise daemons restart <name>` — перезапуск.

Git-хуки: `mise exec -- hk install --mise` устанавливает pre-commit хук (`hk.pkl`), вызывающий `mise run check`. Ручной запуск: `mise exec -- hk check --all`.

## Устройство проекта

- pnpm-воркспейс: `backend/` — Fastify + TypeScript (ESM, сборка через `tsc`, dev через `tsx`); `frontend/` — Vite + React + TypeScript + Tailwind CSS + shadcn/ui.
- Тесты: Vitest в `backend/test/` (сейчас один дымовой тест `/health`).
- Линтер: `oxlint` (корневой `.oxlintrc.json`); проверка типов: `tsc --noEmit`.
- Backend слушает `HOST`/`PORT` из `[env]` в `mise.toml` (`127.0.0.1:3100`), frontend — `127.0.0.1:5173`.
- CI: `.github/workflows/ci.yml` на каждый push/PR вызывает `mise run check`.

## Правила

- Коммиты — по Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`, `ci:` и т. п. (например, `feat: add booking form`).
- Разработка — в коротких ветках от актуального `main`; вливать в `main` только после зелёных `mise run check` и CI.
- Не коммитить `docs/implementation_plan.md` (локальный рабочий план) и секреты/токены.
