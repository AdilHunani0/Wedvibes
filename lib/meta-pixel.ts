'use client'

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1442648984698458'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    _fbq?: unknown
  }
}

const firedPurchaseIds = new Set<string>()
const firedCheckoutIds = new Set<string>()
const firedCreditsUsedIds = new Set<string>()

export function isExcludedMetaPath(pathname?: string | null): boolean {
  if (!pathname) return false
  return (
    pathname === '/card' ||
    pathname.startsWith('/card/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  )
}

export function generateMetaEventId(prefix = 'ev'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export function buildTemplateMetaParams({
  id,
  name,
  category,
  priceInPaise,
  includeNumItems = false,
}: {
  id: string
  name?: string | null
  category?: string | null
  priceInPaise?: number | null
  includeNumItems?: boolean
}): Record<string, unknown> {
  return {
    currency: 'INR',
    value: Number((((priceInPaise || 0) as number) / 100).toFixed(2)),
    content_ids: [id],
    ...(name ? { content_name: name } : {}),
    ...(category ? { content_category: category } : {}),
    content_type: 'product',
    ...(includeNumItems ? { num_items: 1 } : {}),
  }
}

function hasSessionFlag(key: string): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function setSessionFlag(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, '1')
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function trackMetaPixelEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventId?: string
): void {
  if (typeof window === 'undefined') return
  if (isExcludedMetaPath(window.location.pathname)) return
  if (typeof window.fbq !== 'function') return

  if (eventId) {
    window.fbq('track', eventName, params || {}, { eventID: eventId })
  } else {
    window.fbq('track', eventName, params || {})
  }
}

export function trackMetaCustomEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventId?: string
): void {
  if (typeof window === 'undefined') return
  if (isExcludedMetaPath(window.location.pathname)) return
  if (typeof window.fbq !== 'function') return

  if (eventId) {
    window.fbq('trackCustom', eventName, params || {}, { eventID: eventId })
  } else {
    window.fbq('trackCustom', eventName, params || {})
  }
}

/**
 * Fires Meta Pixel Purchase at most once per orderId / paymentId across renders,
 * back-button navigation, and page refreshes (guarded in memory + sessionStorage).
 */
export function trackMetaPurchaseOnce({
  orderOrPaymentId,
  params,
}: {
  orderOrPaymentId: string
  params: Record<string, unknown>
}): boolean {
  if (!orderOrPaymentId) return false
  const storageKey = `wedvibe_meta_purchase_${orderOrPaymentId}`
  if (firedPurchaseIds.has(orderOrPaymentId) || hasSessionFlag(storageKey)) {
    return false
  }

  firedPurchaseIds.add(orderOrPaymentId)
  setSessionFlag(storageKey)
  trackMetaPixelEvent('Purchase', params, orderOrPaymentId)
  return true
}

/**
 * Fires Meta Pixel InitiateCheckout at most once per checkout/orderId when the
 * payment modal opens, and mirrors it to CAPI for deduplication.
 */
export function trackMetaInitiateCheckoutOnce({
  checkoutId,
  params,
}: {
  checkoutId: string
  params: Record<string, unknown>
}): boolean {
  if (!checkoutId) return false
  const storageKey = `wedvibe_meta_ic_${checkoutId}`
  if (firedCheckoutIds.has(checkoutId) || hasSessionFlag(storageKey)) {
    return false
  }

  firedCheckoutIds.add(checkoutId)
  setSessionFlag(storageKey)
  const eventId = `ic_${checkoutId}`
  trackMetaPixelAndCapi({
    eventName: 'InitiateCheckout',
    eventId,
    customData: params,
  })
  return true
}

/**
 * Fires custom Meta Pixel event "CreditsUsed" (no rupee Purchase event) when an
 * order is paid using planner credits.
 */
export function trackMetaCreditsUsedOnce({
  orderId,
  templateId,
  templateName,
  creditsUsed,
}: {
  orderId: string
  templateId: string
  templateName?: string | null
  creditsUsed: number
}): boolean {
  if (!orderId) return false
  const storageKey = `wedvibe_meta_credits_${orderId}`
  if (firedCreditsUsedIds.has(orderId) || hasSessionFlag(storageKey)) {
    return false
  }

  firedCreditsUsedIds.add(orderId)
  setSessionFlag(storageKey)
  trackMetaCustomEvent(
    'CreditsUsed',
    {
      content_ids: [templateId],
      ...(templateName ? { content_name: templateName } : {}),
      content_type: 'product',
      credits_used: creditsUsed,
    },
    `cu_${orderId}`
  )
  return true
}

export function trackMetaPixelAndCapi({
  eventName,
  eventId,
  customData,
  userData,
}: {
  eventName: 'PageView' | 'ViewContent' | 'InitiateCheckout' | 'Lead' | 'CompleteRegistration'
  eventId?: string
  customData?: Record<string, unknown>
  userData?: {
    email?: string | null
    phone?: string | null
    fullName?: string | null
    externalId?: string | null
  }
}): string {
  if (typeof window === 'undefined' || isExcludedMetaPath(window.location.pathname)) {
    return ''
  }

  const resolvedEventId = eventId || generateMetaEventId(eventName.toLowerCase())
  // Never pass PII (names, emails, phones) to browser fbq
  trackMetaPixelEvent(eventName, customData, resolvedEventId)

  fetch('/api/meta/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      eventName,
      eventId: resolvedEventId,
      eventSourceUrl: window.location.href,
      customData,
      userData,
    }),
  }).catch(() => {
    // Non-blocking analytics call
  })

  return resolvedEventId
}
