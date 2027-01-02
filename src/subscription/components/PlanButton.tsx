// The full-width button at the foot of a plan card.
export default function PlanButton({ label, isOff, onPress }: { label: string; isOff: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      disabled={isOff}
      onClick={onPress}
      className="mt-auto w-full rounded-lg px-4 py-2.5 text-form-label-md bg-form-primary-container text-form-on-primary hover:bg-form-primary disabled:bg-form-surface-container disabled:text-form-on-surface-variant"
    >
      {label}
    </button>
  )
}
