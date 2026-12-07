'use client'

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1442648984698458'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    _fbq?: unknown
  }
}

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
