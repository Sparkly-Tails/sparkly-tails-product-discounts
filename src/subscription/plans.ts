// What is sold: the two billing cycles of the paid plan, its prices and trial, and the features the design lists.
export type BillingCycle = 'monthly' | 'annual'

export interface PlanFeature {
  label: string
  isIncluded: boolean
}

export const SUBSCRIPTION_NAME = 'Smooth Discounts Paid'
export const TRIAL_DAYS = 7
/** In US dollars. */
export const PRICE_BY_CYCLE = { monthly: 9.99, annual: 99 } as const
export const INTERVAL_BY_CYCLE = { monthly: 'EVERY_30_DAYS', annual: 'ANNUAL' } as const

const SHARED_FEATURES: PlanFeature[] = [
  { label: 'Multiple tiers per deal', isIncluded: true },
  { label: 'Product page widget', isIncluded: true },
  { label: 'Product card discount badges', isIncluded: true },
]

export const FREE_FEATURES: PlanFeature[] = [
  { label: '1 active Mix and match deals', isIncluded: true },
  ...SHARED_FEATURES,
  { label: 'Cart nudge', isIncluded: false },
  { label: 'Reporting', isIncluded: false },
  { label: 'Timed flash deals', isIncluded: false },
  { label: 'POS', isIncluded: false },
]

export const PAID_FEATURES: PlanFeature[] = [
  { label: 'Unlimited Mix and match deals', isIncluded: true },
  ...SHARED_FEATURES,
  { label: 'Cart nudge', isIncluded: true },
  { label: 'Reporting', isIncluded: true },
  { label: 'Timed flash deals', isIncluded: true },
  { label: 'POS', isIncluded: true },
]

export function isBillingCycle(value: unknown): value is BillingCycle {
  return value === 'monthly' || value === 'annual'
}
