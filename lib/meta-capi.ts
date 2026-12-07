import crypto from 'crypto'

const META_GRAPH_VERSION = 'v21.0'
const DEFAULT_META_PIXEL_ID = '1442648984698458'
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i

export type MetaWebsiteStandardEvent =
  | 'PageView'
  | 'ViewContent'
  | 'InitiateCheckout'
  | 'AddPaymentInfo'
  | 'Lead'
  | 'CompleteRegistration'
  | 'Purchase'

export interface MetaWebsiteUserDataInput {
  email?: string | null
  phone?: string | null
  firstName?: string | null
  lastName?: string | null
  externalId?: string | null
  fbp?: string | null
  fbc?: string | null
  clientIpAddress?: string | null
  clientUserAgent?: string | null
}

export interface MetaWebsiteCustomData {
  currency?: string
  value?: number
  content_ids?: string[]
  content_name?: string
  content_category?: string
  content_type?: string
  num_items?: number
  order_id?: string
  [key: string]: unknown
}

export interface MetaCrmLeadInput {
  eventName?: string
  eventTime?: number
  leadId?: string | number
  emails?: Array<string | null | undefined>
  phones?: Array<string | null | undefined>
  leadEventSource?: string
  customData?: Record<string, unknown>
}

export interface MetaCapiResult {
  ok: boolean
  skipped?: boolean
  reason?: string
  status?: number
  eventsReceived?: number
  fbtraceId?: string
  error?: string
}

function getPixelId(): string {
  return process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || DEFAULT_META_PIXEL_ID
}

function sha256Hex(normalized: string): string {
  return crypto.createHash('sha256').update(normalized).digest('hex')
}

export function hashMetaValue(value?: string | null): string | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (SHA256_HEX_REGEX.test(trimmed)) return trimmed.toLowerCase()
  return sha256Hex(trimmed.toLowerCase())
}

export function hashMetaEmail(email?: string | null): string | undefined {
  if (!email) return undefined
  const trimmed = email.trim().toLowerCase()
  if (!trimmed) return undefined
  if (SHA256_HEX_REGEX.test(trimmed)) return trimmed
  return sha256Hex(trimmed)
}

export function hashMetaPhone(phone?: string | null): string | undefined {
  if (!phone) return undefined
  const trimmed = phone.trim()
  if (!trimmed) return undefined
  if (SHA256_HEX_REGEX.test(trimmed)) return trimmed.toLowerCase()

  let digits = trimmed.replace(/\D/g, '')
  if (!digits) return undefined

  // Normalize Indian 10/11-digit local numbers to E.164 digits without '+'
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  }
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    digits = `91${digits}`
  }

  return sha256Hex(digits)
}

function splitName(fullName?: string | null): { firstName?: string; lastName?: string } {
  if (!fullName) return {}
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return {}
  if (parts.length === 1) return { firstName: parts[0] }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!cookieHeader) return cookies

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) cookies[key] = decodeURIComponent(val)
  }
  return cookies
}

export function extractMetaRequestContext(req?: Request): {
  fbp?: string
  fbc?: string
  clientIpAddress?: string
  clientUserAgent?: string
  eventSourceUrl?: string
} {
  if (!req) return {}

  const cookies = parseCookies(req.headers.get('cookie'))
  const forwardedFor = req.headers.get('x-forwarded-for')
  const clientIpAddress = forwardedFor
    ? forwardedFor.split(',')[0]?.trim()
    : req.headers.get('x-real-ip') || undefined
  const clientUserAgent = req.headers.get('user-agent') || undefined
  const eventSourceUrl = req.headers.get('referer') || undefined

  return {
    fbp: cookies._fbp || undefined,
    fbc: cookies._fbc || undefined,
    clientIpAddress,
    clientUserAgent,
    eventSourceUrl,
  }
}

export async function sendMetaRawEvents(events: Array<Record<string, unknown>>): Promise<MetaCapiResult> {
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim()
  if (!accessToken) {
    return {
      ok: false,
      skipped: true,
      reason: 'META_CAPI_ACCESS_TOKEN is not configured',
    }
  }

  const pixelId = getPixelId()
  const testEventCode = process.env.META_TEST_EVENT_CODE?.trim()

  const payload: Record<string, unknown> = { data: events }
  if (testEventCode) {
    payload.test_event_code = testEventCode
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      }
    )

    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      console.error('[Meta CAPI] Graph API error:', response.status, body)
      return {
        ok: false,
        status: response.status,
        error: body?.error?.message || `Meta CAPI returned ${response.status}`,
      }
    }

    return {
      ok: true,
      status: response.status,
      eventsReceived: typeof body?.events_received === 'number' ? body.events_received : undefined,
      fbtraceId: typeof body?.fbtrace_id === 'string' ? body.fbtrace_id : undefined,
    }
  } catch (err) {
    console.error('[Meta CAPI] Network failure:', err)
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Meta CAPI request failed',
    }
  }
}

export async function sendMetaWebsiteEvent({
  eventName,
  eventId,
  eventTime,
  eventSourceUrl,
  userData = {},
  customData,
  req,
  fullName,
}: {
  eventName: MetaWebsiteStandardEvent | string
  eventId?: string
  eventTime?: number
  eventSourceUrl?: string
  userData?: MetaWebsiteUserDataInput
  customData?: MetaWebsiteCustomData
  req?: Request
  fullName?: string | null
}): Promise<MetaCapiResult> {
  const ctx = extractMetaRequestContext(req)
  const split = splitName(fullName)

  const emHash = hashMetaEmail(userData.email)
  const phHash = hashMetaPhone(userData.phone)
  const fnHash = hashMetaValue(userData.firstName ?? split.firstName)
  const lnHash = hashMetaValue(userData.lastName ?? split.lastName)
  const extHash = hashMetaValue(userData.externalId)

  const formattedUserData: Record<string, unknown> = {}
  if (emHash) formattedUserData.em = [emHash]
  if (phHash) formattedUserData.ph = [phHash]
  if (fnHash) formattedUserData.fn = [fnHash]
  if (lnHash) formattedUserData.ln = [lnHash]
  if (extHash) formattedUserData.external_id = [extHash]

  const fbp = userData.fbp ?? ctx.fbp
  const fbc = userData.fbc ?? ctx.fbc
  const ip = userData.clientIpAddress ?? ctx.clientIpAddress
  const ua = userData.clientUserAgent ?? ctx.clientUserAgent

  if (fbp) formattedUserData.fbp = fbp
  if (fbc) formattedUserData.fbc = fbc
  if (ip) formattedUserData.client_ip_address = ip
  if (ua) formattedUserData.client_user_agent = ua

  const event: Record<string, unknown> = {
    event_name: eventName,
    event_time: eventTime || Math.floor(Date.now() / 1000),
    action_source: 'website',
    event_source_url: eventSourceUrl || ctx.eventSourceUrl || process.env.NEXT_PUBLIC_APP_URL || 'https://wedvibe.in',
    user_data: formattedUserData,
  }

  if (eventId) {
    event.event_id = eventId
  }

  if (customData && Object.keys(customData).length > 0) {
    event.custom_data = customData
  }

  return sendMetaRawEvents([event])
}

export async function sendMetaCrmLeadEvents(leads: MetaCrmLeadInput[]): Promise<MetaCapiResult> {
  const events = leads.map((lead) => {
    const em = (lead.emails || [])
      .map((item) => hashMetaEmail(item))
      .filter((v): v is string => Boolean(v))
    const ph = (lead.phones || [])
      .map((item) => hashMetaPhone(item))
      .filter((v): v is string => Boolean(v))

    const userData: Record<string, unknown> = {}
    if (em.length > 0) userData.em = em
    if (ph.length > 0) userData.ph = ph

    if (lead.leadId !== undefined && lead.leadId !== null && String(lead.leadId).trim() !== '') {
      const numericLeadId = Number(lead.leadId)
      userData.lead_id = Number.isSafeInteger(numericLeadId) ? numericLeadId : String(lead.leadId).trim()
    }

    return {
      action_source: 'system_generated',
      custom_data: {
        event_source: 'crm',
        lead_event_source: lead.leadEventSource || 'WedVibe CRM',
        ...(lead.customData || {}),
      },
      event_name: lead.eventName || 'Lead',
      event_time: lead.eventTime || Math.floor(Date.now() / 1000),
      user_data: userData,
    }
  })

  return sendMetaRawEvents(events)
}
