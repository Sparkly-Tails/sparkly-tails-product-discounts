// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import CycleToggle from '@/subscription/components/CycleToggle'
import FeatureList from '@/subscription/components/FeatureList'

afterEach(cleanup)

describe('FeatureList', () => {
  it('says which features the plan leaves out', () => {
    render(<FeatureList features={[{ label: 'Reporting', isIncluded: true }, { label: 'POS', isIncluded: false }]} />)
    const [included, excluded] = screen.getAllByRole('listitem')
    expect(included).toHaveTextContent('Reporting')
    expect(included).not.toHaveTextContent('Not included')
    expect(excluded).toHaveTextContent('POS')
    expect(excluded).toHaveTextContent('Not included')
  })
})

describe('CycleToggle', () => {
  it('marks the chosen cycle and reports the one clicked', () => {
    const onCycleChange = vi.fn()
    render(<CycleToggle cycle="annual" onCycleChange={onCycleChange} />)
    expect(screen.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Save 17%')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Monthly' }))
    expect(onCycleChange).toHaveBeenCalledWith('monthly')
  })
})
