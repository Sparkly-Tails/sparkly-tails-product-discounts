import { after } from 'next/server'
import { getConfig } from '@/lib/config'
import { getRequestShop } from '@/lib/requestShop'
import { getShopCurrencyCode, getShopTimezone, zonedTimeToUtc } from '@/lib/shop'
import { ensureTierDiscountSafely } from '@/lib/tierDiscount'
import { computeLocalFlashStatus, DISCOUNT_STATE_TOOLS } from '@/flash/discountState'
import { loadDiscountRows } from '@/home/loadDiscountRows'
import { readBodyValues } from '@/home/readBodyValues'
import { ROW_TOOLS } from '@/home/rowTools'
import { TABLE_TOOLS, applyTableQuery, parseTableQuery } from '@/home/tableQuery'

const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * One page of the homepage table, with the counts for its tabs. The tab, search, sort and page come in the body of the
 * request, so nothing is put in the page address. The proxy has already checked the session token.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const shop = await getRequestShop()
    // So the store has its tier checkout discount. After the answer, so the table never waits for it; it never throws.
    after(() => ensureTierDiscountSafely(shop))
    const rows = await loadDiscountRows({
      loadTierDiscounts: async () => (await getConfig()).discounts,
      loadTimezone: getShopTimezone,
      loadCurrencyCode: getShopCurrencyCode,
      getFlashStatus: ({ startsAt, endsAt, timezone }) =>
        computeLocalFlashStatus({ startsAt, endsAt, timeZone: timezone, nowMs: new Date().getTime(), convertToUtc: zonedTimeToUtc, tools: DISCOUNT_STATE_TOOLS }),
      tools: ROW_TOOLS,
    })
    const body = await request.json().catch(() => null)
    const query = parseTableQuery({ raw: readBodyValues({ body }), tools: TABLE_TOOLS })
    return Response.json({ view: applyTableQuery({ rows, query, tools: TABLE_TOOLS }) }, { headers: NO_STORE })
  } catch (error) {
    console.log(`Could not load the discounts: ${error instanceof Error ? error.message : 'unknown error'}`)
    return Response.json({ view: null }, { status: 500, headers: NO_STORE })
  }
}
