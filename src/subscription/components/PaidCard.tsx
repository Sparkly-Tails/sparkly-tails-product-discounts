import { pickPaidButton } from '@/subscription/cardButtons'
import CycleToggle from '@/subscription/components/CycleToggle'
import FeatureList from '@/subscription/components/FeatureList'
import PlanButton from '@/subscription/components/PlanButton'
import PlanCard from '@/subscription/components/PlanCard'
import { PAID_FEATURES, PRICE_BY_CYCLE, type BillingCycle } from '@/subscription/plans'

const PERIOD_BY_CYCLE: Record<BillingCycle, string> = { monthly: 'month', annual: 'year' }

// The tag of the paid card: the cycle the store pays is its plan; a free store sees the trial still on offer.
function pickPill({ currentCycle, selectedCycle, trialDaysLeft }: { currentCycle: BillingCycle | null; selectedCycle: BillingCycle; trialDaysLeft: number }): string | null {
  if (currentCycle === selectedCycle) return 'Active Plan'
  return [null, `${trialDaysLeft}-day free trial`][Number(currentCycle === null && trialDaysLeft > 0)]
}

export default function PaidCard({ currentCycle, selectedCycle, trialDaysLeft, isBusy, onCycleChange, onSubscribe }: {
  currentCycle: BillingCycle | null
  selectedCycle: BillingCycle
  trialDaysLeft: number
  isBusy: boolean
  onCycleChange: (next: BillingCycle) => void
  onSubscribe: () => void
}) {
  const button = pickPaidButton({ currentCycle, selectedCycle, trialDaysLeft })
  return (
    <PlanCard
      title="Paid"
      pill={pickPill({ currentCycle, selectedCycle, trialDaysLeft })}
      isCurrent={currentCycle === selectedCycle}
      price={`$${PRICE_BY_CYCLE[selectedCycle]}`}
      period={PERIOD_BY_CYCLE[selectedCycle]}
    >
      <CycleToggle cycle={selectedCycle} onCycleChange={onCycleChange} />
      <FeatureList features={PAID_FEATURES} />
      <PlanButton label={button.label} isOff={button.isOff || isBusy} onPress={onSubscribe} />
    </PlanCard>
  )
}
