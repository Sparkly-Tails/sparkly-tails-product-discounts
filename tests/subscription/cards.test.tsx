// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import FreeCard from '@/subscription/components/FreeCard'
import PaidCard from '@/subscription/components/PaidCard'

afterEach(cleanup)

const QUESTION = 'Downgrade to Free? Paid billing stops and unused time is credited.'

function renderPaid({ currentCycle, trialDaysLeft }: { currentCycle: 'annual' | null; trialDaysLeft: number }) {
  return render(<PaidCard currentCycle={currentCycle} selectedCycle="annual" trialDaysLeft={trialDaysLeft} isBusy={false} onCycleChange={vi.fn()} onSubscribe={vi.fn()} />)
}

describe('FreeCard', () => {
  it('is the active plan of a free store, with a button that does nothing', () => {
    render(<FreeCard isPaid={false} isBusy={false} onDowngrade={vi.fn()} />)
    expect(screen.getByText('Active Plan')).toBeInTheDocument()
    expect(screen.getByText('$0')).toBeInTheDocument()
    expect(screen.getByText('A real taste—ideal for a single multibuy deal.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled()
  })

  it('asks before downgrading and only the yes downgrades', () => {
    const onDowngrade = vi.fn()
    render(<FreeCard isPaid isBusy={false} onDowngrade={onDowngrade} />)
    expect(screen.queryByText('Active Plan')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Downgrade to Free' }))
    expect(screen.getByText(QUESTION)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep Paid' }))
    expect(screen.queryByText(QUESTION)).toBeNull()
    expect(onDowngrade).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Downgrade to Free' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, downgrade' }))
    expect(onDowngrade).toHaveBeenCalledTimes(1)
  })
})

describe('PaidCard', () => {
  it('offers the trial days left to a free store', () => {
    renderPaid({ currentCycle: null, trialDaysLeft: 3 })
    expect(screen.getByText('3-day free trial')).toBeInTheDocument()
    expect(screen.getByText('$99')).toBeInTheDocument()
    expect(screen.getByText('/ year')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start 3-day free trial' })).toBeEnabled()
  })

  it('puts a dot on the active plan only, as in the design', () => {
    renderPaid({ currentCycle: null, trialDaysLeft: 3 })
    expect(screen.getByText('3-day free trial').querySelector('[aria-hidden]')).toBeNull()
    cleanup()
    renderPaid({ currentCycle: 'annual', trialDaysLeft: 0 })
    expect(screen.getByText('Active Plan').querySelector('[aria-hidden]')).not.toBeNull()
  })

  it('shows no trial once it is used up', () => {
    renderPaid({ currentCycle: null, trialDaysLeft: 0 })
    expect(screen.queryByText(/free trial/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Upgrade to Paid' })).toBeEnabled()
  })

  it('is the active plan on the cycle the store pays', () => {
    renderPaid({ currentCycle: 'annual', trialDaysLeft: 5 })
    expect(screen.getByText('Active Plan')).toBeInTheDocument()
    expect(screen.queryByText(/free trial/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled()
  })
})
