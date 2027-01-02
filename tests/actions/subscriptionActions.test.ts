import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { revalidatePath } from 'next/cache'
import { cancelSubscriptionAction, startSubscriptionAction } from '@/actions/subscriptionActions'
import { shopifyQuery } from '@/lib/shopify-client'
import type { BillingCycle } from '@/subscription/plans'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/shopify-client', () => ({ shopifyQuery: vi.fn() }))
vi.mock('@/lib/requestShop', () => ({ getRequestShop: vi.fn(async () => 'demo.myshopify.com') }))

const ACTIVE = { id: 'gid://shopify/AppSubscription/1', status: 'ACTIVE', test: true, createdAt: '2026-01-01T00:00:00Z', lineItems: [{ plan: { pricingDetails: { interval: 'ANNUAL' } } }] }

// Answers the billing read with these subscriptions, and both mutations with success.
function answerShopify(nodes: unknown[]) {
  vi.mocked(shopifyQuery).mockImplementation(async (text: string) => {
    if (text.includes('appSubscriptionCreate')) return { appSubscriptionCreate: { confirmationUrl: 'https://shopify.test/approve', userErrors: [] } } as never
    if (text.includes('appSubscriptionCancel')) return { appSubscriptionCancel: { userErrors: [] } } as never
    return { shop: { plan: { partnerDevelopment: true } }, currentAppInstallation: { allSubscriptions: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } } as never
  })
}

function findCalls(word: string) {
  return vi.mocked(shopifyQuery).mock.calls.filter(([text]) => text.includes(word))
}

beforeEach(() => {
  vi.mocked(shopifyQuery).mockReset()
  vi.mocked(revalidatePath).mockReset()
  vi.stubEnv('NEXT_PUBLIC_SHOPIFY_API_KEY', 'abc123')
})

afterEach(() => vi.unstubAllEnvs())

describe('startSubscriptionAction', () => {
  it('refuses a cycle the app does not sell without asking Shopify anything', async () => {
    expect(await startSubscriptionAction('weekly' as BillingCycle)).toEqual({ ok: false, message: 'Unknown billing cycle.' })
    expect(shopifyQuery).not.toHaveBeenCalled()
  })

  it('does not charge again for the cycle the store already has', async () => {
    answerShopify([ACTIVE])
    expect(await startSubscriptionAction('annual')).toEqual({ ok: false, message: 'You are already on this plan.' })
    expect(findCalls('appSubscriptionCreate')).toHaveLength(0)
  })

  it('starts the whole trial as a test charge on a new development store', async () => {
    answerShopify([])
    expect(await startSubscriptionAction('monthly')).toEqual({ ok: true, confirmationUrl: 'https://shopify.test/approve' })
    expect(findCalls('appSubscriptionCreate')[0][1]).toMatchObject({ test: true, trialDays: 7, returnUrl: 'https://demo.myshopify.com/admin/apps/abc123/subscription' })
  })

  it('gives no second trial when switching from an old subscription', async () => {
    answerShopify([ACTIVE])
    await startSubscriptionAction('monthly')
    expect(findCalls('appSubscriptionCreate')[0][1]).toMatchObject({ trialDays: 0 })
  })
})

describe('cancelSubscriptionAction', () => {
  it('cancels the active subscription Shopify names and refreshes the page', async () => {
    answerShopify([ACTIVE])
    expect(await cancelSubscriptionAction()).toEqual({ ok: true })
    expect(findCalls('appSubscriptionCancel')[0][1]).toEqual({ id: ACTIVE.id })
    expect(revalidatePath).toHaveBeenCalledWith('/subscription')
  })

  it('succeeds and refreshes the page when nothing is active any more', async () => {
    answerShopify([])
    expect(await cancelSubscriptionAction()).toEqual({ ok: true })
    expect(findCalls('appSubscriptionCancel')).toHaveLength(0)
    expect(revalidatePath).toHaveBeenCalledWith('/subscription')
  })
})
