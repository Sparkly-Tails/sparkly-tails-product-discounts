// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import SubscriptionPage from '@/app/subscription/page'
import { shopifyQuery } from '@/lib/shopify-client'

vi.mock('@/lib/shopify-client', () => ({ shopifyQuery: vi.fn() }))
vi.mock('@/actions/subscriptionActions', () => ({ startSubscriptionAction: vi.fn(), cancelSubscriptionAction: vi.fn() }))

afterEach(cleanup)

function answerShopify(nodes: unknown[]) {
  vi.mocked(shopifyQuery).mockResolvedValue({ shop: { plan: { partnerDevelopment: true } }, currentAppInstallation: { allSubscriptions: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } } as never)
}

describe('Subscription page', () => {
  it('shows a free store the title, both plans, the trial and the billing note', async () => {
    answerShopify([])
    render(await SubscriptionPage())
    expect(screen.getByRole('heading', { level: 1, name: 'Subscription & Plans' })).toBeInTheDocument()
    expect(screen.getByText('Simple, predictable pricing. Your price never goes up as you grow. No order or revenue limits.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Free' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Paid' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start 7-day free trial' })).toBeEnabled()
    expect(screen.getByText('All plans are billed in USD via the Shopify App Store. Upgrade or downgrade anytime.')).toBeInTheDocument()
  })

  it('shows a paying store its plan', async () => {
    answerShopify([{ id: 'gid://shopify/AppSubscription/1', status: 'ACTIVE', test: true, createdAt: '2026-01-01T00:00:00Z', lineItems: [{ plan: { pricingDetails: { interval: 'EVERY_30_DAYS' } } }] }])
    render(await SubscriptionPage())
    expect(screen.getByText('$9.99')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Downgrade to Free' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled()
  })
})
