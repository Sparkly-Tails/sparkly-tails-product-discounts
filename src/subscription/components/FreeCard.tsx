'use client'

import { useState } from 'react'
import { pickFreeButton } from '@/subscription/cardButtons'
import FeatureList from '@/subscription/components/FeatureList'
import PlanButton from '@/subscription/components/PlanButton'
import PlanCard from '@/subscription/components/PlanCard'
import { FREE_FEATURES } from '@/subscription/plans'

// Only a free store has the Free card as its plan: [free, paid].
const PILL_BY_PAID = ['Active Plan', null]

// The second step of a downgrade: it stops a paid plan, so one click is not enough.
function DowngradeQuestion({ isBusy, onConfirm, onKeep }: { isBusy: boolean; onConfirm: () => void; onKeep: () => void }) {
  return (
    <div className="mt-auto flex flex-col gap-form-sm">
      <p className="text-form-body-md">Downgrade to Free? Paid billing stops and unused time is refunded.</p>
      <PlanButton label="Yes, downgrade" isOff={isBusy} onPress={onConfirm} />
      <button type="button" onClick={onKeep} className="text-form-label-md text-form-secondary hover:underline">Keep Paid</button>
    </div>
  )
}

export default function FreeCard({ isPaid, isBusy, onDowngrade }: { isPaid: boolean; isBusy: boolean; onDowngrade: () => void }) {
  const [isAsking, setIsAsking] = useState(false)
  const button = pickFreeButton({ isPaid })

  function confirmDowngrade() {
    setIsAsking(false)
    onDowngrade()
  }

  return (
    <PlanCard title="Free" pill={PILL_BY_PAID[Number(isPaid)]} isCurrent={!isPaid} price="$0" period="month">
      <p className="text-form-body-md text-form-on-surface-variant">A real taste—ideal for a single multibuy deal.</p>
      <FeatureList features={FREE_FEATURES} />
      {isAsking
        ? <DowngradeQuestion isBusy={isBusy} onConfirm={confirmDowngrade} onKeep={() => setIsAsking(false)} />
        : <PlanButton label={button.label} isOff={button.isOff || isBusy} onPress={() => setIsAsking(true)} />}
    </PlanCard>
  )
}
