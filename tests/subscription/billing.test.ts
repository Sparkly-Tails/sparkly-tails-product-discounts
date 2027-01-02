import { describe, it, expect, vi } from 'vitest'
import { buildReturnUrl, cancelCharge, createCharge, readBilling, type ShopQuery } from '@/subscription/billing'

function fakeQuery(data: unknown) {
  return vi.fn(async () => data) as unknown as ShopQuery & ReturnType<typeof vi.fn>
}

const REAL = { id: 'gid://shopify/AppSubscription/1', status: 'ACTIVE', test: false, createdAt: '2027-01-01T00:00:00Z', lineItems: [{ plan: { pricingDetails: { interval: 'ANNUAL' } } }] }
const TEST_CHARGE = { ...REAL, id: 'gid://shopify/AppSubscription/2', test: true }

const LAST_PAGE = { hasNextPage: false, endCursor: null }

function billingData(partnerDevelopment: boolean) {
  return { shop: { plan: { partnerDevelopment } }, currentAppInstallation: { allSubscriptions: { nodes: [TEST_CHARGE, REAL], pageInfo: LAST_PAGE } } }
}

const CHARGE = { cycle: 'annual' as const, trialDays: 4, isTest: true, returnUrl: 'https://demo.myshopify.com/admin/apps/abc123/subscription' }

describe('readBilling', () => {
  it('keeps test subscriptions on a development store and reads the interval', async () => {
    const billing = await readBilling({ query: fakeQuery(billingData(true)) })
    expect(billing.isTestStore).toBe(true)
    expect(billing.records).toEqual([
      { id: TEST_CHARGE.id, status: 'ACTIVE', createdAt: REAL.createdAt, interval: 'ANNUAL' },
      { id: REAL.id, status: 'ACTIVE', createdAt: REAL.createdAt, interval: 'ANNUAL' },
    ])
  })

  it('drops test subscriptions on any other store', async () => {
    const billing = await readBilling({ query: fakeQuery(billingData(false)) })
    expect(billing.isTestStore).toBe(false)
    expect(billing.records.map((record) => record.id)).toEqual([REAL.id])
  })

  it('reads every page, so an old approved subscription is never missed', async () => {
    const first = { shop: { plan: { partnerDevelopment: false } }, currentAppInstallation: { allSubscriptions: { nodes: [{ ...REAL, id: 'declined', status: 'DECLINED' }], pageInfo: { hasNextPage: true, endCursor: 'page-2' } } } }
    const query = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(billingData(false))
    const billing = await readBilling({ query: query as unknown as ShopQuery })
    expect(billing.records.map((record) => record.id)).toEqual(['declined', REAL.id])
    expect(query.mock.calls.map(([, variables]) => variables)).toEqual([{ after: null }, { after: 'page-2' }])
    expect(query.mock.calls[0][0]).toContain('partnerDevelopment')
  })
})

describe('createCharge', () => {
  const APPROVAL = { appSubscriptionCreate: { confirmationUrl: 'https://shopify.test/approve', userErrors: [] } }

  it('sends the price, cycle, trial and return address and gives back the approval address', async () => {
    const query = fakeQuery(APPROVAL)
    expect(await createCharge({ query, ...CHARGE })).toEqual({ ok: true, confirmationUrl: 'https://shopify.test/approve' })
    const [text, variables] = query.mock.calls[0]
    expect(text).toContain('appSubscriptionCreate')
    expect(text).toContain('replacementBehavior: APPLY_IMMEDIATELY')
    expect(variables).toEqual({
      name: 'Smooth Discounts Paid', returnUrl: CHARGE.returnUrl, test: true, trialDays: 4,
      lineItems: [{ plan: { appRecurringPricingDetails: { price: { amount: 99, currencyCode: 'USD' }, interval: 'ANNUAL' } } }],
    })
  })

  it("gives Shopify's own words when it refuses", async () => {
    const query = fakeQuery({ appSubscriptionCreate: { confirmationUrl: null, userErrors: [{ message: 'a' }, { message: 'b' }] } })
    expect(await createCharge({ query, ...CHARGE })).toEqual({ ok: false, message: 'a. b' })
  })

  it('says so when there is neither an address nor a reason', async () => {
    const query = fakeQuery({ appSubscriptionCreate: { confirmationUrl: null, userErrors: [] } })
    expect(await createCharge({ query, ...CHARGE })).toEqual({ ok: false, message: 'Shopify did not return an approval address.' })
  })
})

describe('cancelCharge', () => {
  it('cancels with the unused time credited', async () => {
    const query = fakeQuery({ appSubscriptionCancel: { userErrors: [] } })
    expect(await cancelCharge({ query, subscriptionId: REAL.id })).toEqual({ ok: true })
    const [text, variables] = query.mock.calls[0]
    expect(text).toContain('appSubscriptionCancel')
    expect(text).toContain('prorate: true')
    expect(variables).toEqual({ id: REAL.id })
  })

  it("gives Shopify's own words when it refuses", async () => {
    const query = fakeQuery({ appSubscriptionCancel: { userErrors: [{ message: 'Already cancelled' }] } })
    expect(await cancelCharge({ query, subscriptionId: REAL.id })).toEqual({ ok: false, message: 'Already cancelled' })
  })
})

describe('buildReturnUrl', () => {
  it("is the subscription page inside the store's admin", () => {
    expect(buildReturnUrl({ shop: 'demo.myshopify.com', clientId: 'abc123' })).toBe(CHARGE.returnUrl)
  })
})
