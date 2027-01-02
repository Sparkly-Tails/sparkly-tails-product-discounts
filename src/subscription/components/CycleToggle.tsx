import type { BillingCycle } from '@/subscription/plans'

const CYCLES: { cycle: BillingCycle; label: string; saving?: string }[] = [
  { cycle: 'monthly', label: 'Monthly' },
  { cycle: 'annual', label: 'Annual', saving: 'Save 17%' },
]

// What paying by this cycle saves, inside its button.
function SavingBadge({ text }: { text?: string }) {
  if (!text) return null
  return <span className="ml-2 px-2 py-0.5 rounded-full bg-form-tertiary-fixed text-form-on-tertiary-fixed-variant text-form-label-sm">{text}</span>
}

// The Monthly / Annual switch of the paid card, with what paying by the year saves.
export default function CycleToggle({ cycle, onCycleChange }: { cycle: BillingCycle; onCycleChange: (next: BillingCycle) => void }) {
  return (
    <div className="self-start inline-flex gap-1 p-1 rounded-lg bg-form-surface-container border border-form-outline-variant/60">
      {CYCLES.map((option) => (
        <button
          key={option.cycle}
          type="button"
          aria-pressed={cycle === option.cycle}
          onClick={() => onCycleChange(option.cycle)}
          className={`px-3 py-1 rounded-md text-form-label-md ${cycle === option.cycle ? 'bg-form-surface-container-lowest shadow-xs text-form-on-surface' : 'text-form-on-surface-variant'}`}
        >
          {option.label}
          <SavingBadge text={option.saving} />
        </button>
      ))}
    </div>
  )
}
