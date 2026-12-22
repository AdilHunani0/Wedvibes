import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { createAdminClient } from '@/lib/supabase/server'
import { sendOrderConfirmationEmail } from '@/lib/resend'
import { apiError } from '@/lib/api-error'
import { sendMetaWebsiteEvent } from '@/lib/meta-capi'

export async function POST(req: Request) {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, metaEventId, skipBackgroundGenerate } = await req.json()

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ error: 'Missing payment details' }, { status: 400 })
    }

    // Verify signature
    const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`)
    const generatedSignature = hmac.digest('hex')

    const isSignatureValid = generatedSignature === razorpaySignature

    if (!isSignatureValid) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 })
    }

    const supabaseAdmin = createAdminClient()

    // Get order info
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*, template:templates(*), profile:profiles(*)')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      throw new Error(orderError?.message || 'Order not found')
    }

    const wasAlreadyPaid =
      order.status === 'paid' || order.status === 'generating' || order.status === 'delivered'

    if (wasAlreadyPaid) {
      return NextResponse.json({ success: true })
    }

    // Update order status to paid
    const { error: updateError } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'paid',
        payment_method: 'razorpay',
        amount_paid: order.template?.price || 0,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
      })
      .eq('id', order.id)

    if (updateError) {
      throw updateError
    }

    // Send confirmation email
    const recipientEmail = order.guest_email || order.profile?.email || ''
    const recipientName = order.profile?.full_name || 'Valued Customer'
    if (recipientEmail) {
      try {
        await sendOrderConfirmationEmail(
          recipientEmail,
          recipientName,
          order.template?.name || 'Wedding Card',
          order.template?.tier || 'Basic'
        )
      } catch (emailErr) {
        console.error('Failed to send order confirmation email:', emailErr)
      }
    }

    // Trigger card generation in the background only when the caller won't immediately call /api/cards/generate itself
    // (e.g. /checkout/[orderId] via RazorpayButton). CustomizeClient passes skipBackgroundGenerate: true and awaits generation directly.
    if (!skipBackgroundGenerate) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
      fetch(`${appUrl}/api/cards/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      }).catch((err) => console.error('Background card generation start failed:', err))
    }

    // Server-side Meta CAPI Purchase event (deduplicated with browser Pixel via order.id)
    await sendMetaWebsiteEvent({
      eventName: 'Purchase',
      eventId: typeof metaEventId === 'string' ? metaEventId : order.id,
      fullName: order.profile?.full_name,
      userData: {
        email: recipientEmail || undefined,
        phone: order.profile?.phone || undefined,
        externalId: order.user_id || undefined,
      },
      customData: {
        currency: 'INR',
        value: Number((((order.template?.price || 0) as number) / 100).toFixed(2)),
        content_ids: [order.template_id],
        content_name: order.template?.name || 'Wedding Card',
        content_category: order.template?.category || undefined,
        content_type: 'product',
        num_items: 1,
        order_id: order.id,
      },
      req,
    })

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return apiError('Payment verification', err, 500, 'Payment verification failed. Please contact support.')
  }
}
