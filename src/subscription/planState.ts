// The store's plan, worked out from the subscriptions Shopify holds for it.
import { TRIAL_DAYS, type BillingCycle } from '@/subscription/plans'

export interface SubscriptionRecord {
  id: string
  status: string
  createdAt: string
  interval: string
}

export interface PlanState {
  subscriptionId: string | null
  /** Null means the store is on the free plan. */
  cycle: BillingCycle | null
  trialDaysLeft: number
}

const DAY_MS = 86_400_000
// The statuses a subscription can only reach once the merchant approved it.
const APPROVED_STATUSES = ['ACTIVE', 'CANCELLED', 'FROZEN']
const CYCLE_BY_INTERVAL: Record<string, BillingCycle> = { ANNUAL: 'annual', EVERY_30_DAYS: 'monthly' }

/** A store gets one trial: what is left of it, counted from its first approved subscription. */
export function countTrialDaysLeft({ firstApprovedAt, nowMs }: { firstApprovedAt: string | null; nowMs: number }): number {
  if (firstApprovedAt === null) return TRIAL_DAYS
  const daysUsed = Math.floor((nowMs - new Date(firstApprovedAt).getTime()) / DAY_MS)
  return Math.max(0, TRIAL_DAYS - daysUsed)
}

export function summarizePlan({ records, nowMs, countDaysLeft }: {
  records: SubscriptionRecord[]
  nowMs: number
  countDaysLeft: typeof countTrialDaysLeft
}): PlanState {
  const active = records.filter((record) => record.status === 'ACTIVE').map((record) => ({ subscriptionId: record.id, cycle: CYCLE_BY_INTERVAL[record.interval] }))
  const approvals = records.filter((record) => APPROVED_STATUSES.includes(record.status)).map((record) => record.createdAt).sort()
  const [current = { subscriptionId: null, cycle: null }] = active
  const [firstApprovedAt = null] = approvals
  return { ...current, trialDaysLeft: countDaysLeft({ firstApprovedAt, nowMs }) }
}
