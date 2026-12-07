/**
 * tests/meta-capi.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Unit tests for Meta CAPI hashing, cookie/request extraction, CRM lead payload
 * construction, and Meta Pixel path exclusions.
 */

import {
  hashMetaEmail,
  hashMetaPhone,
  hashMetaValue,
  extractMetaRequestContext,
  sendMetaCrmLeadEvents,
} from '../lib/meta-capi'
import { isExcludedMetaPath, buildTemplateMetaParams } from '../lib/meta-pixel'

function assert(condition: boolean, testName: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${testName}`)
    process.exitCode = 1
  } else {
    console.log(`✅ PASS: ${testName}`)
  }
}

async function run() {
  console.log('--- RUNNING META PIXEL & CAPI TESTS ---\n')

  // 1. Hashing & normalization
  const preHashed = '7b17fb0bd173f625b58636fb796407c22b3d16fc78302d79f0fd30c2fc2fc068'
  assert(hashMetaEmail(preHashed.toUpperCase()) === preHashed, 'hashMetaEmail preserves pre-hashed SHA-256 hex')
  assert(
    hashMetaEmail('  Test@WedVibe.in ') === hashMetaEmail('test@wedvibe.in'),
    'hashMetaEmail normalizes case and whitespace'
  )

  assert(
    hashMetaPhone('+91 98765-43210') === hashMetaPhone('9876543210'),
    'hashMetaPhone normalizes 10-digit Indian mobile numbers to 91 prefix'
  )
  assert(
    hashMetaPhone('09876543210') === hashMetaPhone('919876543210'),
    'hashMetaPhone strips leading 0 and applies 91 prefix'
  )
  assert(hashMetaValue('  Aarav ') === hashMetaValue('aarav'), 'hashMetaValue lowercases and trims')

  // 2. Request context extraction
  const mockReq = new Request('https://wedvibe.in/api/orders/verify', {
    headers: {
      cookie: '_fbp=fb.1.1700000000.123456; _fbc=fb.1.1700000000.IwAR0abc',
      'x-forwarded-for': '203.0.113.10, 10.0.0.1',
      'user-agent': 'Mozilla/5.0 TestBrowser',
      referer: 'https://wedvibe.in/customize/royal-wedding',
    },
  })
  const ctx = extractMetaRequestContext(mockReq)
  assert(ctx.fbp === 'fb.1.1700000000.123456', 'extracts _fbp cookie')
  assert(ctx.fbc === 'fb.1.1700000000.IwAR0abc', 'extracts _fbc cookie')
  assert(ctx.clientIpAddress === '203.0.113.10', 'extracts first client IP from x-forwarded-for')
  assert(ctx.clientUserAgent === 'Mozilla/5.0 TestBrowser', 'extracts user-agent')
  assert(ctx.eventSourceUrl === 'https://wedvibe.in/customize/royal-wedding', 'extracts referer')

  // 3. Path exclusions
  assert(isExcludedMetaPath('/card/abc123') === true, 'excludes /card/* guest pages')
  assert(isExcludedMetaPath('/admin') === true, 'excludes /admin pages')
  assert(isExcludedMetaPath('/admin/orders') === true, 'excludes /admin/* pages')
  assert(isExcludedMetaPath('/templates/royal-wedding') === false, 'tracks /templates/* pages')
  assert(isExcludedMetaPath('/') === false, 'tracks homepage')

  // 4. Template custom_data formatting
  const params = buildTemplateMetaParams({
    id: 'tpl-1',
    name: 'Royal Wedding',
    category: 'wedding',
    priceInPaise: 49900,
    includeNumItems: true,
  })
  assert(params.currency === 'INR' && params.value === 499, 'converts paise to INR correctly')
  assert(params.num_items === 1, 'includes num_items when requested')

  // 5. CRM Lead graceful skip when token is unset
  const prevToken = process.env.META_CAPI_ACCESS_TOKEN
  delete process.env.META_CAPI_ACCESS_TOKEN
  const res = await sendMetaCrmLeadEvents([
    {
      eventName: 'Lead',
      eventTime: 1673035686,
      leadId: 1234567890123456,
      emails: [preHashed],
      phones: ['6069d14bf122fdfd931dc7beb58e5dfbba395b1faf05bdcd42d12358d63d8599'],
      leadEventSource: 'Your CRM',
    },
  ])
  if (prevToken !== undefined) process.env.META_CAPI_ACCESS_TOKEN = prevToken
  assert(res.skipped === true && res.ok === false, 'skips gracefully without throwing when token is missing')
}

run().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
