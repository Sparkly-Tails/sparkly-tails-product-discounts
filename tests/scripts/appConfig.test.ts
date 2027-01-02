import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/** What each Shopify app (production and dev) asks for so it can run and collect the homepage metrics. */
const ROOT = path.resolve(__dirname, '../..')
const SHARED_SCOPES = [
  'read_discounts', 'read_products', 'write_discounts', 'write_products',
  'read_orders', 'write_pixels', 'read_customer_events',
]
// The dev app belongs to a Partner organization, where read_all_orders needs Shopify's approval first.
const CONFIGS = [
  { file: 'shopify.app.toml', scopes: [...SHARED_SCOPES, 'read_all_orders', 'read_reports'] },
  { file: 'shopify.app.dev.toml', scopes: SHARED_SCOPES },
]

const readConfig = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8')
const readScopes = (text: string) => (/^scopes = "([^"]*)"/m.exec(text)?.[1] ?? '').split(',')

describe.each(CONFIGS)('$file', ({ file, scopes }) => {
  const text = readConfig(file)

  it('asks for exactly the scopes it needs', () => {
    expect(readScopes(text).sort()).toEqual([...scopes].sort())
  })

  it('subscribes orders/paid to the orders webhook route', () => {
    const block = text.split('[[webhooks.subscriptions]]').find((part) => part.includes('uri = "/webhooks/orders/paid"'))
    expect(block).toBeDefined()
    expect(block).toContain('topics = [ "orders/paid" ]')
  })
})

describe('shopify.app.dev.toml network access', () => {
  it('declares the app address, which the metrics pixel sends views to', () => {
    const text = readConfig('shopify.app.dev.toml')
    const appUrl = /^application_url = "([^"]*)"/m.exec(text)?.[1]
    expect(text).toContain(`allowed_sources = [ "${appUrl}" ]`)
  })
})
