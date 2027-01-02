// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import SubscriptionPlans from '@/subscription/components/SubscriptionPlans'
import type { CancelResult, ChargeResult } from '@/subscription/billing'

afterEach(cleanup)

const APPROVE: ChargeResult = { ok: true, confirmationUrl: 'https://shopify.test/approve' }

function renderPlans({ currentCycle = null, startAction = vi.fn(async () => APPROVE), cancelAction = vi.fn(async (): Promise<CancelResult> => ({ ok: true })) }: {
  currentCycle?: 'monthly' | 'annual' | null
  startAction?: () => Promise<ChargeResult>
  cancelAction?: () => Promise<CancelResult>
} = {}) {
  const openTop = vi.fn()
  render(<SubscriptionPlans currentCycle={currentCycle} trialDaysLeft={7} startAction={startAction} cancelAction={cancelAction} openTop={openTop} />)
  return { openTop, startAction, cancelAction }
}

function pressTrial() {
  fireEvent.click(screen.getByRole('button', { name: 'Start 7-day free trial' }))
}

describe('SubscriptionPlans', () => {
  it('opens on the yearly price for a free store and shows the monthly one when asked', () => {
    renderPlans()
    expect(screen.getByText('$99')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Monthly' }))
    expect(screen.getByText('$9.99')).toBeInTheDocument()
    expect(screen.getByText('/ month', { selector: 'section[aria-label="Paid plan"] span' })).toBeInTheDocument()
  })

  it('opens on the cycle a paid store pays', () => {
    renderPlans({ currentCycle: 'monthly' })
    expect(screen.getByText('$9.99')).toBeInTheDocument()
  })

  it('sends the whole window to Shopify to approve the charge', async () => {
    const { openTop, startAction } = renderPlans()
    pressTrial()
    await vi.waitFor(() => expect(openTop).toHaveBeenCalledWith('https://shopify.test/approve'))
    expect(startAction).toHaveBeenCalledWith('annual')
  })

  it('shows why Shopify refused and stays on the page', async () => {
    const { openTop } = renderPlans({ startAction: async () => ({ ok: false, message: 'Managed Pricing Apps cannot use the Billing API' }) })
    pressTrial()
    expect(await screen.findByRole('alert')).toHaveTextContent('Managed Pricing Apps cannot use the Billing API')
    expect(openTop).not.toHaveBeenCalled()
  })

  it('says Shopify could not be reached when the action fails', async () => {
    renderPlans({ startAction: async () => { throw new Error('network') } })
    pressTrial()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach Shopify. Try again.')
  })

  it('asks for one charge when the button is clicked twice', async () => {
    let answer = (_result: ChargeResult) => {}
    const startAction = vi.fn(() => new Promise<ChargeResult>((resolve) => { answer = resolve }))
    renderPlans({ startAction })
    pressTrial()
    pressTrial()
    expect(startAction).toHaveBeenCalledTimes(1)
    // React runs every pending action as one, so an action left unanswered would hold up the tests after this one.
    await act(async () => answer(APPROVE))
  })

  it('turns the buttons back on if the window never leaves', async () => {
    vi.useFakeTimers()
    try {
      const { openTop } = renderPlans()
      await act(async () => pressTrial())
      expect(openTop).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: 'Start 7-day free trial' })).toBeDisabled()
      await act(async () => vi.advanceTimersByTime(10_000))
      expect(screen.getByRole('button', { name: 'Start 7-day free trial' })).toBeEnabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('downgrades a paid store once it says yes', async () => {
    const { cancelAction } = renderPlans({ currentCycle: 'annual' })
    fireEvent.click(screen.getByRole('button', { name: 'Downgrade to Free' }))
    expect(cancelAction).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, downgrade' }))
    await vi.waitFor(() => expect(cancelAction).toHaveBeenCalledTimes(1))
  })
})
