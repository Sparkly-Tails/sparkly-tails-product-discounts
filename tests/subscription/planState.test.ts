import { describe, it, expect } from 'vitest'
import { FREE_FEATURES, PAID_FEATURES, isBillingCycle } from '@/subscription/plans'
import { countTrialDaysLeft, summarizePlan, type SubscriptionRecord } from '@/subscription/planState'

const NOW = new Date('2027-01-10T12:00:00Z').getTime()

function buildRecord({ status, createdAt, interval }: { status: string; createdAt: string; interval: string }): SubscriptionRecord {
  return { id: `gid://shopify/AppSubscription/${status}`, status, createdAt, interval }
}

function summarize(records: SubscriptionRecord[]) {
  return summarizePlan({ records, nowMs: NOW, countDaysLeft: countTrialDaysLeft })
}

describe('countTrialDaysLeft', () => {
  it('gives the whole trial to a store that never approved a subscription', () => {
    expect(countTrialDaysLeft({ firstApprovedAt: null, nowMs: NOW })).toBe(7)
  })

  it('takes off the whole days since the first approval and never goes below zero', () => {
    expect(countTrialDaysLeft({ firstApprovedAt: '2027-01-10T11:00:00Z', nowMs: NOW })).toBe(7)
    expect(countTrialDaysLeft({ firstApprovedAt: '2027-01-07T11:00:00Z', nowMs: NOW })).toBe(4)
    expect(countTrialDaysLeft({ firstApprovedAt: '2026-12-01T00:00:00Z', nowMs: NOW })).toBe(0)
  })
})

describe('summarizePlan', () => {
  const FREE_AND_NEW = { subscriptionId: null, cycle: null, trialDaysLeft: 7 }

  it('is free with the whole trial when there are no subscriptions', () => {
    expect(summarize([])).toEqual(FREE_AND_NEW)
  })

  it('ignores subscriptions the merchant never approved', () => {
    const records = ['DECLINED', 'EXPIRED', 'PENDING'].map((status) => buildRecord({ status, createdAt: '2026-01-01T00:00:00Z', interval: 'ANNUAL' }))
    expect(summarize(records)).toEqual(FREE_AND_NEW)
  })

  it('takes the plan and its cycle from the active subscription', () => {
    const active = buildRecord({ status: 'ACTIVE', createdAt: '2027-01-09T12:00:00Z', interval: 'ANNUAL' })
    expect(summarize([active])).toEqual({ subscriptionId: 'gid://shopify/AppSubscription/ACTIVE', cycle: 'annual', trialDaysLeft: 6 })
  })

  it('counts the trial from the earliest approval, not from the active subscription', () => {
    const records = [
      buildRecord({ status: 'ACTIVE', createdAt: '2027-01-09T12:00:00Z', interval: 'EVERY_30_DAYS' }),
      buildRecord({ status: 'CANCELLED', createdAt: '2027-01-01T00:00:00Z', interval: 'ANNUAL' }),
    ]
    expect(summarize(records)).toEqual({ subscriptionId: 'gid://shopify/AppSubscription/ACTIVE', cycle: 'monthly', trialDaysLeft: 0 })
  })

  it('treats a frozen subscription as free but keeps its trial days used', () => {
    const frozen = buildRecord({ status: 'FROZEN', createdAt: '2027-01-05T12:00:00Z', interval: 'ANNUAL' })
    expect(summarize([frozen])).toEqual({ subscriptionId: null, cycle: null, trialDaysLeft: 2 })
  })
})

describe('plans', () => {
  it('knows the two billing cycles and nothing else', () => {
    expect(['monthly', 'annual', 'weekly', undefined].map(isBillingCycle)).toEqual([true, true, false, false])
  })

  it('lists the features of the design, the free plan leaving out the last four', () => {
    expect(FREE_FEATURES.map((feature) => feature.label)[0]).toBe('1 active Mix and match deals')
    expect(PAID_FEATURES.map((feature) => feature.label)).toEqual([
      'Unlimited Mix and match deals', 'Multiple tiers per deal', 'Product page widget', 'Product card discount badges',
      'Cart nudge', 'Reporting', 'Timed flash deals', 'POS',
    ])
    expect(FREE_FEATURES.map((feature) => feature.isIncluded)).toEqual([true, true, true, true, false, false, false, false])
    expect(PAID_FEATURES.every((feature) => feature.isIncluded)).toBe(true)
  })
})
