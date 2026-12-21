import Fastify, {
  type FastifyInstance,
  type FastifyServerOptions,
} from 'fastify'
import { createInMemoryStore, type Store } from './store.js'

export type Clock = () => Date

export interface BuildAppOptions extends FastifyServerOptions {
  now?: Clock
}

declare module 'fastify' {
  interface FastifyInstance {
    now: Clock
    store: Store
  }
}

const systemClock: Clock = () => new Date()

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const { now = systemClock, ...fastifyOptions } = options
  const app = Fastify(fastifyOptions)

  app.decorate('now', now)
  app.decorate('store', createInMemoryStore())

  app.get('/health', async () => ({ status: 'ok' }))

  return app
}
