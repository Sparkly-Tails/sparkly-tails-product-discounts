import { describe, it, expect } from 'vitest'
import { pickFreeButton, pickPaidButton } from '@/subscription/cardButtons'

describe('pickPaidButton', () => {
  it.each([
    [null, 'annual', 7, 'Start 7-day free trial', false],
    [null, 'monthly', 3, 'Start 3-day free trial', false],
    [null, 'annual', 0, 'Upgrade to Paid', false],
    ['annual', 'annual', 0, 'Current Plan', true],
    ['annual', 'monthly', 0, 'Switch to monthly', false],
    ['monthly', 'annual', 5, 'Switch to annual', false],
  ] as const)('current %s, selected %s, %i trial days left: "%s"', (currentCycle, selectedCycle, trialDaysLeft, label, isOff) => {
    expect(pickPaidButton({ currentCycle, selectedCycle, trialDaysLeft })).toEqual({ label, isOff })
  })
})

describe('pickFreeButton', () => {
  it('is the current plan for a free store and a downgrade for a paid one', () => {
    expect(pickFreeButton({ isPaid: false })).toEqual({ label: 'Current Plan', isOff: true })
    expect(pickFreeButton({ isPaid: true })).toEqual({ label: 'Downgrade to Free', isOff: false })
  })
})
