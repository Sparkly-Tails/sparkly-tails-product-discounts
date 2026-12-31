import type { Session } from '@shopify/shopify-api'
import { MissingSessionTableError, type PrismaSessionStorage } from '@shopify/shopify-app-session-storage-prisma'
import type { PrismaClient } from '@prisma/client'

type CheckedStorage = Pick<PrismaSessionStorage<PrismaClient>, 'loadSession' | 'storeSession'>

type StorageParts = {
  createStorage: () => CheckedStorage
  /** Runs the query the library's table check runs, to read the error it hides. */
  probeTable: () => Promise<unknown>
  report: (message: string) => void
}

/**
 * The library checks for the session table once, in its constructor, keeps a failed
 * result for good and calls every failure a missing table. This drops a storage whose
 * check failed, so the next request checks again, and reports the real cause.
 */
export class RetryingSessionStorage {
  private current: CheckedStorage | undefined

  constructor(private readonly parts: StorageParts) {}

  async loadSession(sessionId: string) {
    return this.openStorage()
      .loadSession(sessionId)
      .catch((error: unknown) => this.handleFailure(error))
  }

  async storeSession(session: Session) {
    return this.openStorage()
      .storeSession(session)
      .catch((error: unknown) => this.handleFailure(error))
  }

  private openStorage(): CheckedStorage {
    return (this.current ??= this.parts.createStorage())
  }

  private async handleFailure(error: unknown): Promise<never> {
    if (!(error instanceof MissingSessionTableError)) throw error
    this.current = undefined
    const cause = await this.parts.probeTable().then(
      () => 'the session table answers now, so the failure was temporary',
      (reason: unknown) => reason,
    )
    const message = `Session storage check failed, the next request checks again. Cause: ${String(cause)}`
    this.parts.report(message)
    throw new Error(message, { cause })
  }
}
