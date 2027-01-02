'use client'

import { useEffect, useState, useTransition } from 'react'
import type { CancelResult, ChargeResult } from '@/subscription/billing'
import FreeCard from '@/subscription/components/FreeCard'
import PaidCard from '@/subscription/components/PaidCard'
import type { BillingCycle } from '@/subscription/plans'

const UNREACHABLE = 'Could not reach Shopify. Try again.'
// How long the buttons wait for the window to leave for Shopify before they work again.
const LEAVE_WAIT_MS = 10_000

// Why the last click did not go through: Shopify's own words, or that it could not be reached.
function Refusal({ message }: { message: string | null }) {
  if (!message) return null
  return <p role="alert" className="text-form-body-md text-form-error">{message}</p>
}

// The two plan cards and what their buttons do. The actions are passed in because they run on the server; approval
// happens on a Shopify page that cannot be shown inside the app's frame, so the whole window goes there.
export default function SubscriptionPlans({ currentCycle, trialDaysLeft, startAction, cancelAction, openTop = (url) => window.open(url, '_top') }: {
  currentCycle: BillingCycle | null
  trialDaysLeft: number
  startAction: (cycle: BillingCycle) => Promise<ChargeResult>
  cancelAction: () => Promise<CancelResult>
  openTop?: (url: string) => void
}) {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(currentCycle ?? 'annual')
  const [message, setMessage] = useState<string | null>(null)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isPending, startTransition] = useTransition()
  const isBusy = [isPending, isLeaving].includes(true)

  // Coming back with the browser's Back button can bring this page up as it was left, and the move to Shopify can
  // fail: either way the buttons must not stay off until a reload.
  useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(() => setIsLeaving(false), LEAVE_WAIT_MS)
    return () => clearTimeout(timer)
  }, [isLeaving])

  function runAction(task: () => Promise<void>) {
    setMessage(null)
    startTransition(async () => {
      try {
        await task()
      } catch {
        setMessage(UNREACHABLE)
      }
    })
  }

  async function subscribe() {
    const result = await startAction(selectedCycle)
    if (!result.ok) return setMessage(result.message)
    // The buttons stay off while the window is on its way to Shopify, so no second charge is asked for.
    setIsLeaving(true)
    openTop(result.confirmationUrl)
  }

  async function cancelPlan() {
    const result = await cancelAction()
    if (!result.ok) setMessage(result.message)
  }

  return (
    <div className="flex flex-col gap-form-md">
      <Refusal message={message} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-form-lg items-stretch">
        <FreeCard isPaid={currentCycle !== null} isBusy={isBusy} onDowngrade={() => runAction(cancelPlan)} />
        <PaidCard
          currentCycle={currentCycle}
          selectedCycle={selectedCycle}
          trialDaysLeft={trialDaysLeft}
          isBusy={isBusy}
          onCycleChange={setSelectedCycle}
          onSubscribe={() => runAction(subscribe)}
        />
      </div>
    </div>
  )
}
