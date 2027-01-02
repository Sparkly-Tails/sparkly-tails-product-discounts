'use server'

// A server action takes what the browser sends and nothing else, so these wire their steps here, and only here.
// Neither takes an id or a trial length from the browser: both read the store's subscriptions again.
/* eslint-disable guidelines/no-outer-scope-calls, guidelines/no-outer-scope-reads -- see above */
import { revalidatePath } from 'next/cache'
import { getRequestShop } from '@/lib/requestShop'
import { shopifyQuery } from '@/lib/shopify-client'
import { buildReturnUrl, cancelCharge, createCharge, readBilling, type CancelResult, type ChargeResult } from '@/subscription/billing'
import { isBillingCycle, type BillingCycle } from '@/subscription/plans'
import { countTrialDaysLeft, summarizePlan } from '@/subscription/planState'

async function readCurrentPlan() {
  const billing = await readBilling({ query: shopifyQuery })
  const plan = summarizePlan({ records: billing.records, nowMs: Date.now(), countDaysLeft: countTrialDaysLeft })
  return { plan, isTestStore: billing.isTestStore }
}

async function readReturnUrl(): Promise<string> {
  return buildReturnUrl({ shop: await getRequestShop(), clientId: process.env.NEXT_PUBLIC_SHOPIFY_API_KEY ?? '' })
}

/** Asks Shopify for a charge; the merchant approves it at the address this gives back. */
export async function startSubscriptionAction(cycle: BillingCycle): Promise<ChargeResult> {
  if (!isBillingCycle(cycle)) return { ok: false, message: 'Unknown billing cycle.' }
  const { plan, isTestStore } = await readCurrentPlan()
  if (plan.cycle === cycle) return { ok: false, message: 'You are already on this plan.' }
  return createCharge({ query: shopifyQuery, cycle, trialDays: plan.trialDaysLeft, isTest: isTestStore, returnUrl: await readReturnUrl() })
}

/** Downgrades to Free. A store with nothing active (downgraded in another tab) has nothing to cancel. */
export async function cancelSubscriptionAction(): Promise<CancelResult> {
  const { plan } = await readCurrentPlan()
  const result: CancelResult = plan.subscriptionId ? await cancelCharge({ query: shopifyQuery, subscriptionId: plan.subscriptionId }) : { ok: true }
  revalidatePath('/subscription')
  return result
}
