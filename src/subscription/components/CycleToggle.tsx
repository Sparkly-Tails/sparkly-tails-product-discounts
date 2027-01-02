import type { BillingCycle } from '@/subscription/plans'

const CYCLES: { cycle: BillingCycle; label: string }[] = [
  { cycle: 'monthly', label: 'Monthly' },
  { cycle: 'annual', label: 'Annual' },
]

// The Monthly / Annual switch of the paid card, with what paying by the year saves.
export default function CycleToggle({ cycle, onCycleChange }: { cycle: BillingCycle; onCycleChange: (next: BillingCycle) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-form-sm">
      <div className="inline-flex gap-1 p-1 rounded-lg bg-form-surface-container">
        {CYCLES.map((option) => (
          <button
            key={option.cycle}
            type="button"
            aria-pressed={cycle === option.cycle}
            onClick={() => onCycleChange(option.cycle)}
            className={`px-3 py-1 rounded-md text-form-label-md ${cycle === option.cycle ? 'bg-form-surface-container-lowest shadow-xs text-form-on-surface' : 'text-form-on-surface-variant'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <span className="px-2 py-0.5 rounded-full bg-form-tertiary-fixed text-form-on-tertiary-fixed-variant text-form-label-sm">Save 17%</span>
    </div>
  )
}
