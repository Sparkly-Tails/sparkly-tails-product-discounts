import { describe, it, expect } from 'vitest'
import { totalAtQuantity } from '../../extensions/product-tier-pricing/src/progress.js'
import { computeTierState, unitPriceAtTier } from '../../extensions/product-tier-pricing/src/tierMath.js'

/**
 * Shopify rounds a percentage discount on each unit, then multiplies. The widget has to do the same, or it
 * advertises a total that differs from the one in the cart.
 */
const BASE_PRICE = 749.95
const TIERS = [{ minQty: 1, percentOff: 0 }, { minQty: 2, percentOff: 20 }, { minQty: 3, percentOff: 30 }]
const readTotal = (quantity: number) => totalAtQuantity(BASE_PRICE, quantity, computeTierState(TIERS, quantity))

describe('the totals of a percentage tier', () => {
  it.each([
    { quantity: 2, total: 1199.92 },
    { quantity: 3, total: 1574.91 },
    { quantity: 6, total: 3149.82 },
  ])('are the rounded unit price times $quantity', ({ quantity, total }) => {
    expect(readTotal(quantity)).toBe(total)
  })

  it.each([
    { basePrice: 749.95, percentOff: 30, unitPrice: 524.97 },
    { basePrice: 10.05, percentOff: 50, unitPrice: 5.03 },
    { basePrice: 19.99, percentOff: 14.5, unitPrice: 17.09 },
  ])('round half a penny up: $basePrice less $percentOff%', ({ basePrice, percentOff, unitPrice }) => {
    expect(unitPriceAtTier(basePrice, { minQty: 2, percentOff })).toBe(unitPrice)
  })
})

describe('the total of a tier with an anchor price', () => {
  it('stays the anchor price, without rounding each unit first', () => {
    const tiers = [{ minQty: 8, percentOff: 14.5, anchorPrice: 13 }]
    expect(totalAtQuantity(1.9, 8, computeTierState(tiers, 8))).toBe(13)
  })
})
