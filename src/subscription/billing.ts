// What the app asks Shopify about subscriptions (the Billing API). The query function is passed in.
import { INTERVAL_BY_CYCLE, PRICE_BY_CYCLE, SUBSCRIPTION_NAME, type BillingCycle } from '@/subscription/plans'
import type { SubscriptionRecord } from '@/subscription/planState'

export type ShopQuery = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>
export type ChargeResult = { ok: true; confirmationUrl: string } | { ok: false; message: string }
export type CancelResult = { ok: true } | { ok: false; message: string }

interface SubscriptionNode {
  id: string
  status: string
  test: boolean
  createdAt: string
  lineItems: { plan: { pricingDetails: { interval?: string } } }[]
}

interface PageInfo {
  hasNextPage: boolean
  endCursor: string | null
}

interface BillingData {
  shop: { plan: { partnerDevelopment: boolean } }
  currentAppInstallation: { allSubscriptions: { nodes: SubscriptionNode[]; pageInfo: PageInfo } }
}

const BILLING_QUERY = `query SubscriptionBilling($after: String) {
  shop { plan { partnerDevelopment } }
  currentAppInstallation {
    allSubscriptions(first: 100, after: $after) {
      nodes { id status test createdAt lineItems { plan { pricingDetails { ... on AppRecurringPricing { interval } } } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`

const CREATE_MUTATION = `mutation SubscriptionCreate($name: String!, $returnUrl: URL!, $test: Boolean, $trialDays: Int, $lineItems: [AppSubscriptionLineItemInput!]!) {
  appSubscriptionCreate(name: $name, returnUrl: $returnUrl, test: $test, trialDays: $trialDays, replacementBehavior: APPLY_IMMEDIATELY, lineItems: $lineItems) {
    confirmationUrl
    userErrors { message }
  }
}`

const CANCEL_MUTATION = `mutation SubscriptionCancel($id: ID!) {
  appSubscriptionCancel(id: $id, prorate: true) {
    userErrors { message }
  }
}`

const NO_ADDRESS = 'Shopify did not return an approval address.'

export async function readBilling({ query }: { query: ShopQuery }): Promise<{ records: SubscriptionRecord[]; isTestStore: boolean }> {
  // Every click on a plan button leaves a record, approved or not, so the whole history is read: a short window
  // would one day lose the approved one and hand out a second trial, or show a paying store as free.
  const nodes: SubscriptionNode[] = []
  let page: PageInfo = { hasNextPage: true, endCursor: null }
  let isTestStore = false
  while (page.hasNextPage) {
    const data: BillingData = await query<BillingData>(BILLING_QUERY, { after: page.endCursor })
    isTestStore = data.shop.plan.partnerDevelopment
    nodes.push(...data.currentAppInstallation.allSubscriptions.nodes)
    page = data.currentAppInstallation.allSubscriptions.pageInfo
  }
  // A store that stopped being a development store keeps its test subscriptions: they were never paid for.
  const counted = isTestStore ? nodes : nodes.filter((node) => !node.test)
  const records = counted.map((node) => ({ id: node.id, status: node.status, createdAt: node.createdAt, interval: node.lineItems[0]?.plan.pricingDetails.interval ?? '' }))
  return { records, isTestStore }
}

export async function createCharge({ query, cycle, trialDays, isTest, returnUrl }: {
  query: ShopQuery
  cycle: BillingCycle
  trialDays: number
  isTest: boolean
  returnUrl: string
}): Promise<ChargeResult> {
  const recurring = { price: { amount: PRICE_BY_CYCLE[cycle], currencyCode: 'USD' }, interval: INTERVAL_BY_CYCLE[cycle] }
  const data = await query<{ appSubscriptionCreate: { confirmationUrl: string | null; userErrors: { message: string }[] } }>(CREATE_MUTATION, {
    name: SUBSCRIPTION_NAME,
    returnUrl,
    test: isTest,
    trialDays,
    lineItems: [{ plan: { appRecurringPricingDetails: recurring } }],
  })
  const { confirmationUrl, userErrors } = data.appSubscriptionCreate
  if (confirmationUrl) return { ok: true, confirmationUrl }
  return { ok: false, message: userErrors.map((error) => error.message).join('. ') || NO_ADDRESS }
}

export async function cancelCharge({ query, subscriptionId }: { query: ShopQuery; subscriptionId: string }): Promise<CancelResult> {
  const data = await query<{ appSubscriptionCancel: { userErrors: { message: string }[] } }>(CANCEL_MUTATION, { id: subscriptionId })
  const { userErrors } = data.appSubscriptionCancel
  if (userErrors.length === 0) return { ok: true }
  return { ok: false, message: userErrors.map((error) => error.message).join('. ') }
}

/** Where Shopify sends the merchant after they approve or decline: this app's page inside their admin. */
export function buildReturnUrl({ shop, clientId }: { shop: string; clientId: string }): string {
  return `https://${shop}/admin/apps/${clientId}/subscription`
}
