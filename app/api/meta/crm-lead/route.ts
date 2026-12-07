import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient, createServerClient } from '@/lib/supabase/server'
import { sendMetaCrmLeadEvents, type MetaCrmLeadInput } from '@/lib/meta-capi'
import { apiError } from '@/lib/api-error'

const rawMetaItemSchema = z.object({
  action_source: z.string().optional(),
  event_name: z.string().min(1).max(64).default('Lead'),
  event_time: z.number().int().positive().optional(),
  custom_data: z
    .object({
      event_source: z.string().optional(),
      lead_event_source: z.string().optional(),
    })
    .passthrough()
    .optional(),
  user_data: z.object({
    em: z.union([z.string(), z.array(z.string())]).optional(),
    ph: z.union([z.string(), z.array(z.string())]).optional(),
    lead_id: z.union([z.number(), z.string()]).optional(),
  }),
})

const simpleLeadSchema = z.object({
  email: z.string().min(1).max(254).optional(),
  phone: z.string().min(1).max(128).optional(),
  leadId: z.union([z.number(), z.string()]).optional(),
  lead_id: z.union([z.number(), z.string()]).optional(),
  eventName: z.string().min(1).max(64).optional(),
  event_name: z.string().min(1).max(64).optional(),
  eventTime: z.number().int().positive().optional(),
  event_time: z.number().int().positive().optional(),
  leadEventSource: z.string().max(120).optional(),
  lead_event_source: z.string().max(120).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
  custom_data: z.record(z.string(), z.unknown()).optional(),
})

const crmWebhookSchema = z.union([
  z.object({
    data: z.array(rawMetaItemSchema).min(1).max(100),
  }),
  simpleLeadSchema,
])

function safeSecretMatches(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false
  const encoder = new TextEncoder()
  const a = encoder.encode(provided.trim())
  const b = encoder.encode(expected.trim())
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

async function isAuthorizedCrmCaller(req: Request): Promise<boolean> {
  const configuredSecret = process.env.META_CRM_WEBHOOK_SECRET?.trim()
  const headerSecret = req.headers.get('x-webhook-secret')
  const authHeader = req.headers.get('authorization')
  const bearerSecret = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null

  if (
    safeSecretMatches(headerSecret, configuredSecret) ||
    safeSecretMatches(bearerSecret, configuredSecret)
  ) {
    return true
  }

  // Fallback: allow authenticated WedVibe admin users
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    return profile?.role === 'admin'
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  try {
    const authorized = await isAuthorizedCrmCaller(req)
    if (!authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json().catch(() => null)
    const parsed = crmWebhookSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid CRM lead payload' },
        { status: 400 }
      )
    }

    let leads: MetaCrmLeadInput[] = []

    if ('data' in parsed.data) {
      leads = parsed.data.data.map((item) => {
        const em = item.user_data.em
        const ph = item.user_data.ph
        const { event_source: _es, lead_event_source: les, ...extraCustom } = item.custom_data || {}

        return {
          eventName: item.event_name || 'Lead',
          eventTime: item.event_time,
          leadId: item.user_data.lead_id,
          emails: Array.isArray(em) ? em : em ? [em] : [],
          phones: Array.isArray(ph) ? ph : ph ? [ph] : [],
          leadEventSource: les || 'WedVibe CRM',
          customData: extraCustom,
        }
      })
    } else {
      const s = parsed.data
      const leadId = s.leadId ?? s.lead_id
      if (!s.email && !s.phone && leadId === undefined) {
        return NextResponse.json(
          { error: 'At least one of email, phone, or lead_id is required' },
          { status: 400 }
        )
      }

      leads = [
        {
          eventName: s.eventName || s.event_name || 'Lead',
          eventTime: s.eventTime ?? s.event_time,
          leadId,
          emails: s.email ? [s.email] : [],
          phones: s.phone ? [s.phone] : [],
          leadEventSource: s.leadEventSource || s.lead_event_source || 'WedVibe CRM',
          customData: s.customData || s.custom_data,
        },
      ]
    }

    const result = await sendMetaCrmLeadEvents(leads)
    if (result.skipped) {
      return NextResponse.json(
        {
          success: false,
          skipped: true,
          message: result.reason,
        },
        { status: 503 }
      )
    }

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Meta CAPI delivery failed',
        },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      eventsReceived: result.eventsReceived ?? leads.length,
      fbtraceId: result.fbtraceId,
    })
  } catch (err: unknown) {
    return apiError('Meta CRM Lead CAPI', err, 500, 'Failed to process CRM lead event.')
  }
}
