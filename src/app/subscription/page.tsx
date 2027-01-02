import { cancelSubscriptionAction, startSubscriptionAction } from '@/actions/subscriptionActions'
import FormPage from '@/form/components/FormPage'
import { shopifyQuery } from '@/lib/shopify-client'
import { readBilling } from '@/subscription/billing'
import SubscriptionPlans from '@/subscription/components/SubscriptionPlans'
import { countTrialDaysLeft, summarizePlan } from '@/subscription/planState'

// The store's plan is read from Shopify on every load, so it is right after an approval or a change made elsewhere.
export default async function SubscriptionPage() {
  const billing = await readBilling({ query: shopifyQuery })
  const plan = summarizePlan({ records: billing.records, nowMs: new Date().getTime(), countDaysLeft: countTrialDaysLeft })
  return (
    <FormPage>
      <div className="flex flex-col gap-6 pt-8">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-form-on-surface">Subscription &amp; Plans</h1>
          <p className="text-sm text-form-on-surface-variant">Simple, predictable pricing. Your price never goes up as you grow. No order or revenue limits.</p>
        </header>
        <SubscriptionPlans currentCycle={plan.cycle} trialDaysLeft={plan.trialDaysLeft} startAction={startSubscriptionAction} cancelAction={cancelSubscriptionAction} />
        <p className="text-center text-form-body-sm text-form-on-surface-variant">All plans are billed in USD via the Shopify App Store. Upgrade or downgrade anytime.</p>
      </div>
    </FormPage>
  )
}
