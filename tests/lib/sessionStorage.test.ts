// The real PrismaSessionStorage over a fake database. It checks for its table once, in
// its constructor, and keeps a failed result, so a paused database used to break the
// server instance until the next deploy.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const count = vi.fn()
const findUnique = vi.fn()
const upsert = vi.fn()
vi.mock('@/lib/db', () => ({ getDb: () => ({ session: { count, findUnique, upsert } }) }))

const UNREACHABLE = "Can't reach database server at `db.example:6543`"
// The library tries twice and waits 5 seconds after each try.
const CHECK_TIME_MS = 10_000

async function loadStorage() {
  return (await import('@/lib/shopifyApp')).getSessionStorage
}

async function settle<Result>(operation: Promise<Result>): Promise<PromiseSettledResult<Result>> {
  const settled = Promise.allSettled([operation])
  await vi.advanceTimersByTimeAsync(CHECK_TIME_MS)
  return (await settled)[0]
}

describe('getSessionStorage', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    count.mockReset().mockResolvedValue(1)
    findUnique.mockReset().mockResolvedValue(null)
    upsert.mockReset().mockResolvedValue({})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('checks again with a fresh storage on the request after a failed check', async () => {
    const getSessionStorage = await loadStorage()
    count.mockRejectedValue(new Error(UNREACHABLE))
    await settle(getSessionStorage().loadSession('offline_demo'))

    count.mockResolvedValue(1)

    expect(await settle(getSessionStorage().loadSession('offline_demo'))).toEqual({ status: 'fulfilled', value: undefined })
  })

  it('logs and throws the real cause instead of a missing table', async () => {
    const getSessionStorage = await loadStorage()
    count.mockRejectedValue(new Error(UNREACHABLE))

    const result = await settle(getSessionStorage().loadSession('offline_demo'))

    expect(result).toMatchObject({ status: 'rejected', reason: { message: expect.stringContaining(UNREACHABLE) } })
    expect(console.error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(UNREACHABLE))
  })

  it('says the failure was temporary when the table answers by the time the cause is read', async () => {
    const getSessionStorage = await loadStorage()
    count.mockRejectedValueOnce(new Error(UNREACHABLE)).mockRejectedValueOnce(new Error(UNREACHABLE))

    await settle(getSessionStorage().loadSession('offline_demo'))

    expect(console.error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('the failure was temporary'))
  })

  it('retries after a failed check when storing a session too', async () => {
    const getSessionStorage = await loadStorage()
    const { Session } = await import('@shopify/shopify-api')
    const session = new Session({ id: 'offline_demo', shop: 'demo.myshopify.com', state: '', isOnline: false })
    count.mockRejectedValue(new Error(UNREACHABLE))
    await settle(getSessionStorage().storeSession(session))

    count.mockResolvedValue(1)

    expect(await settle(getSessionStorage().storeSession(session))).toEqual({ status: 'fulfilled', value: true })
  })

  it('checks once and reuses the storage while the database answers', async () => {
    const getSessionStorage = await loadStorage()

    await settle(getSessionStorage().loadSession('offline_demo'))
    await settle(getSessionStorage().loadSession('offline_demo'))

    expect(count).toHaveBeenCalledTimes(1)
  })

  it('passes a query error through and keeps the checked storage', async () => {
    const getSessionStorage = await loadStorage()
    const queryError = new Error('query failed')
    findUnique.mockRejectedValueOnce(queryError)

    expect(await settle(getSessionStorage().loadSession('offline_demo'))).toEqual({ status: 'rejected', reason: queryError })
    await settle(getSessionStorage().loadSession('offline_demo'))

    expect(count).toHaveBeenCalledTimes(1)
    expect(console.error).not.toHaveBeenCalled()
  })
})
