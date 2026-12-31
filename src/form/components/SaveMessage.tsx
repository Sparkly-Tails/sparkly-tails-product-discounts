'use client'

import { useEffect, useRef } from 'react'
import type { SaveState } from '@/form/components/TierDiscountForm'

// Why the last save did not go through, above the footer; nothing after a save that went through.
// It is brought into view, since Save is in Shopify's bar and can be pressed from far down the form.
export default function SaveMessage({ state }: { state: SaveState }) {
  const messageRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => { messageRef.current?.scrollIntoView?.({ block: 'center' }) }, [state])
  if (!state) return null
  return <p ref={messageRef} role="alert" className="text-form-body-md text-form-error">{state.error}</p>
}
