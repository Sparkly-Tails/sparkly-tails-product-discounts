// What the button at the foot of each plan card says, and whether it can be pressed.
import type { BillingCycle } from '@/subscription/plans'

export interface CardButton {
  label: string
  isOff: boolean
}

export function pickFreeButton({ isPaid }: { isPaid: boolean }): CardButton {
  return isPaid ? { label: 'Downgrade to Free', isOff: false } : { label: 'Current Plan', isOff: true }
}

export function pickPaidButton({ currentCycle, selectedCycle, trialDaysLeft }: {
  currentCycle: BillingCycle | null
  selectedCycle: BillingCycle
  trialDaysLeft: number
}): CardButton {
  if (currentCycle === selectedCycle) return { label: 'Current Plan', isOff: true }
  // A store on the free plan starts what is left of its trial, or upgrades once it is used up.
  const startLabel = ['Upgrade to Paid', `Start ${trialDaysLeft}-day free trial`][Number(trialDaysLeft > 0)]
  return { label: currentCycle === null ? startLabel : `Switch to ${selectedCycle}`, isOff: false }
}
