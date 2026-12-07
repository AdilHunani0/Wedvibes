import { NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { apiError } from '@/lib/api-error'
import { validateAndSanitizeCustomization } from '@/lib/validations/customization'
import { sendMetaWebsiteEvent } from '@/lib/meta-capi'

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    const { templateId, guestEmail, customization, metaEventId } = await req.json()

    if (!templateId || !customization) {
      return NextResponse.json(
        { error: 'Missing template ID or customization details' },
        { status: 400 }
      )
    }

    // Server-side Zod validation & XSS payload rejection
    const validation = validateAndSanitizeCustomization(customization)
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error || 'Invalid customization input' },
        { status: 400 }
      )
    }
    const validatedCustomization = validation.data!

    const adminSupabase = createAdminClient()

    // Get template info to check if price is 0 (free)
    const { data: tData } = await adminSupabase
      .from('templates')
      .select('id, name, category, price')
      .eq('id', templateId)
      .single()

    const isFree = (tData?.price || 0) === 0

    if (!user && !guestEmail && !isFree) {
      return NextResponse.json(
        { error: 'Authentication required or guest email must be provided' },
        { status: 400 }
      )
    }

    // Insert order (bypass RLS)
    const { data: order, error: orderError } = await adminSupabase
      .from('orders')
      .insert({
        user_id: user?.id || null,
        guest_email: guestEmail || (user ? null : 'guest@wedvibe.in'),
        template_id: templateId,
        status: isFree ? 'paid' : 'pending',
        payment_method: null,
        amount_paid: 0,
      })
      .select()
      .single()

    if (orderError || !order) {
      throw new Error(orderError?.message || 'Failed to create order record')
    }

    // Extract known fields to avoid polluting extra_fields with them
    const {
      person1_name,
      person2_name,
      event_date,
      event_time,
      venue_name,
      venue_address,
      family_bride_father,
      family_bride_mother,
      family_groom_father,
      family_groom_mother,
      photo_urls,
      extra_message,
      ...restOfCustomization
    } = validatedCustomization || {}

    // Insert customization (bypass RLS)
    const { error: customError } = await adminSupabase
      .from('customizations')
      .insert({
        order_id: order.id,
        person1_name: person1_name || null,
        person2_name: person2_name || null,
        event_date: event_date || null,
        event_time: event_time || null,
        venue_name: venue_name || null,
        venue_address: venue_address || null,
        family_bride_father: family_bride_father || null,
        family_bride_mother: family_bride_mother || null,
        family_groom_father: family_groom_father || null,
        family_groom_mother: family_groom_mother || null,
        photo_urls: photo_urls || [],
        extra_message: extra_message || null,
        extra_fields: restOfCustomization || {},
      })

    if (customError) {
      // Rollback order creation
      await adminSupabase.from('orders').delete().eq('id', order.id)
      throw new Error(customError.message)
    }

    await sendMetaWebsiteEvent({
      eventName: isFree ? 'Lead' : 'InitiateCheckout',
      eventId: typeof metaEventId === 'string' ? metaEventId : undefined,
      userData: {
        email: guestEmail || user?.email || undefined,
        externalId: user?.id || undefined,
      },
      customData: {
        currency: 'INR',
        value: Number((((tData?.price || 0) as number) / 100).toFixed(2)),
        content_ids: [templateId],
        content_name: tData?.name || undefined,
        content_category: tData?.category || undefined,
        content_type: 'product',
        num_items: 1,
        order_id: order.id,
      },
      req,
    })

    return NextResponse.json({ orderId: order.id })
  } catch (err: unknown) {
    return apiError('Order creation', err, 500, 'Failed to create order. Please try again.')
  }
}
