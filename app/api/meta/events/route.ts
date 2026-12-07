import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'
import { sendMetaWebsiteEvent } from '@/lib/meta-capi'
import { apiError } from '@/lib/api-error'

const ALLOWED_BROWSER_EVENTS = [
  'PageView',
  'ViewContent',
  'InitiateCheckout',
  'Lead',
  'CompleteRegistration',
] as const

const browserEventSchema = z.object({
  eventName: z.enum(ALLOWED_BROWSER_EVENTS),
  eventId: z.string().min(1).max(128).optional(),
  eventSourceUrl: z.string().url().max(1000).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
  userData: z
    .object({
      email: z.string().email().max(254).nullable().optional(),
      phone: z.string().max(32).nullable().optional(),
      fullName: z.string().max(120).nullable().optional(),
      externalId: z.string().max(128).nullable().optional(),
    })
    .optional(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const parsed = browserEventSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid Meta event payload' },
        { status: 400 }
      )
    }

    const { eventName, eventId, eventSourceUrl, customData, userData } = parsed.data

    // Best-effort enrichment from authenticated session if present
    let sessionEmail: string | undefined
    let sessionUserId: string | undefined
    try {
      const supabase = await createServerClient()
      const { data } = await supabase.auth.getUser()
      sessionEmail = data.user?.email || undefined
      sessionUserId = data.user?.id || undefined
    } catch {
      // Anonymous visitor — proceed without session enrichment
    }

    const result = await sendMetaWebsiteEvent({
      eventName,
      eventId,
      eventSourceUrl,
      customData,
      fullName: userData?.fullName,
      userData: {
        email: userData?.email || sessionEmail,
        phone: userData?.phone,
        externalId: userData?.externalId || sessionUserId,
      },
      req,
    })

    return NextResponse.json({
      success: true,
      meta: result,
    })
  } catch (err: unknown) {
    return apiError('Meta browser CAPI event', err, 500, 'Failed to forward Meta event.')
  }
}
