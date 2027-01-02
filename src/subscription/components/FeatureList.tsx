import { CheckCircleIcon } from '@/form/components/icons'
import type { PlanFeature } from '@/subscription/plans'

// A feature the plan has: a green tick.
function IncludedRow({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-2.5 text-form-body-md text-form-on-surface">
      <CheckCircleIcon className="text-[18px] text-form-on-tertiary-fixed-variant flex-shrink-0" />
      <span>{label}</span>
    </li>
  )
}

// A feature the plan leaves out: a grey dash, and words for a screen reader.
function ExcludedRow({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-2.5 text-form-body-md text-form-outline">
      <span aria-hidden="true" className="w-[18px] text-center flex-shrink-0">–</span>
      <span>{label}</span>
      <span className="sr-only">Not included</span>
    </li>
  )
}

export default function FeatureList({ features }: { features: PlanFeature[] }) {
  return (
    <ul className="flex flex-col flex-1 gap-2.5 py-form-md border-y border-form-outline-variant/60">
      {features.map(({ label, isIncluded }) => (isIncluded ? <IncludedRow key={label} label={label} /> : <ExcludedRow key={label} label={label} />))}
    </ul>
  )
}
