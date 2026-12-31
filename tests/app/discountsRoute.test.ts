import { describe, it, expect, vi, beforeEach } from 'vitest'
import { after } from 'next/server'
import { POST } from '@/app/api/discounts/route'
import { getConfig, type Discount } from '@/lib/config'
import { ensureTierDiscountSafely } from '@/lib/tierDiscount'

vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('@/lib/config', () => ({ getConfig: vi.fn() }))
vi.mock('@/lib/tierDiscount', () => ({ ensureTierDiscountSafely: vi.fn(async () => 'exists') }))
vi.mock('@/lib/requestShop', () => ({ getRequestShop: vi.fn(async () => 'demo.myshopify.com') }))
vi.mock('@/lib/shop', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/shop')>()), getShopTimezone: vi.fn(async () => 'UTC'), getShopCurrencyCode: vi.fn(async () => 'GBP') }))

// Twelve discounts, "Discount 01" to "Discount 12"; the last one is a draft.
const DISCOUNTS: Discount[] = Array.from({ length: 12 }, (_value, index) => ({
  discountId: 'id-' + (index + 1),
  name: 'Discount ' + String(index + 1).padStart(2, '0'),
  title: '',
  status: index === 11 ? 'draft' : 'live',
  pricingMode: 'percent',
  members: [],
  tiers: [{ minQty: 3, percentOff: 10 }],
}))

const ask = (body: string) => POST(new Request('https://my-app.vercel.app/api/discounts', { method: 'POST', body }))
const readView = async (body: object) => (await (await ask(JSON.stringify(body))).json()).view
const listTitles = (view: { visibleRows: { title: string }[] }) => view.visibleRows.map((row) => row.title)

describe('POST /api/discounts', () => {
  beforeEach(() => {
    vi.mocked(after).mockReset()
    vi.mocked(ensureTierDiscountSafely).mockClear()
    vi.mocked(getConfig).mockReset()
    vi.mocked(getConfig).mockResolvedValue({ discounts: DISCOUNTS })
  })

  it('gives only the first 10 discounts, with the counts of all of them', async () => {
    const view = await readView({})
    expect(view.visibleRows).toHaveLength(10)
    expect(view.counts).toEqual({ all: 12, active: 11, inactive: 1 })
    expect([view.matchCount, view.page, view.pageCount]).toEqual([12, 1, 2])
  })

  it('gives the page asked for, after the tab, search and sort in the body', async () => {
    expect(listTitles(await readView({ page: 2 }))).toEqual(['Discount 11', 'Discount 12'])
    expect(listTitles(await readView({ tab: 'inactive' }))).toEqual(['Discount 12'])
    expect(listTitles(await readView({ search: ' discount 1', sort: 'title-desc' }))).toEqual(['Discount 12', 'Discount 11', 'Discount 10'])
  })

  it('falls back to the first page of everything for a body it cannot use', async () => {
    const view = await (await ask('not json')).json()
    expect(view.view.visibleRows).toHaveLength(10)
    expect((await readView({ tab: ['active'], search: { text: 'x' }, page: null })).matchCount).toBe(12)
  })

  it('checks the checkout discount only after answering', async () => {
    await readView({})
    expect(ensureTierDiscountSafely).not.toHaveBeenCalled()
    const task = vi.mocked(after).mock.calls[0][0] as () => unknown
    await task()
    expect(ensureTierDiscountSafely).toHaveBeenCalledWith('demo.myshopify.com')
  })

  it('answers that it failed, and lets no cache keep it, when the discounts cannot be read', async () => {
    vi.mocked(getConfig).mockRejectedValue(new Error('Shopify is down'))
    const response = await ask('{}')
    expect(response.status).toBe(500)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({ view: null })
  })
})
