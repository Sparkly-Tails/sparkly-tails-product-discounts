import type { ReactNode } from 'react'

// The green tag next to a card's title ("Active Plan", or the trial on offer).
function PlanPill({ text, hasDot }: { text: string | null; hasDot: boolean }) {
  if (!text) return null
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-form-tertiary-fixed text-form-on-tertiary-fixed-variant text-form-label-sm">
      {hasDot && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-form-on-tertiary-fixed-variant" />}
      {text}
    </span>
  )
}

// One plan: its name, tag and price, then what the plan's own card puts under them. The current plan has a dark border.
export default function PlanCard({ title, pill, isCurrent, price, period, children }: {
  title: string
  pill: string | null
  isCurrent: boolean
  price: string
  period: string
  children: ReactNode
}) {
  return (
    <section aria-label={`${title} plan`} className={`flex flex-col gap-form-md p-form-lg rounded-lg bg-form-surface-container-lowest shadow-xs border-2 ${isCurrent ? 'border-form-primary-container' : 'border-form-outline-variant/60'}`}>
      <div className="flex items-center justify-between gap-form-sm">
        <h2 className="text-form-headline-sm text-form-on-surface">{title}</h2>
        <PlanPill text={pill} hasDot={isCurrent} />
      </div>
      <p className="flex items-baseline gap-1">
        <span className="text-3xl font-bold tracking-tight">{price}</span>
        <span className="text-form-body-md text-form-on-surface-variant">/ {period}</span>
      </p>
      {children}
    </section>
  )
}
