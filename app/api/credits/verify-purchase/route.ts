import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { createAdminClient, createServerClient } from '@/lib/supabase/server'
import { apiError } from '@/lib/api-error'
import { sendMetaWebsiteEvent } from '@/lib/meta-capi'

const CREDIT_PLANS = {
  starter: { name: 'Starter', price: 299900, credits: 24 },
  growth: { name: 'Growth', price: 499900, credits: 42 },
  agency: { name: 'Agency', price: 699900, credits: 60 },
}

export async function POST(req: Request) {
  try {
    const { planId, razorpayOrderId, razorpayPaymentId, razorpaySignature, metaEventId } = await req.json()

    if (!planId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ error: 'Missing payment signature verification details' }, { status: 400 })
    }

    const plan = CREDIT_PLANS[planId as keyof typeof CREDIT_PLANS]
    if (!plan) {
      return NextResponse.json({ error: 'Invalid plan selected' }, { status: 400 })
    }

    // Verify signature
    const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`)
    const generatedSignature = hmac.digest('hex')

    const isSignatureValid = generatedSignature === razorpaySignature

    if (!isSignatureValid) {
      return NextResponse.json({ error: 'Invalid verification signature' }, { status: 400 })
    }

    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Auth session expired' }, { status: 401 })
    }

    const supabaseAdmin = createAdminClient()

    // 2. Fetch current profile
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('credits, full_name, phone')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      throw new Error('User profile not found')
    }

    // 3. Add credits
    const finalCredits = profile.credits + plan.credits

    const { error: profileUpdateError } = await supabaseAdmin
      .from('profiles')
      .update({ credits: finalCredits })
      .eq('id', user.id)

    if (profileUpdateError) throw profileUpdateError

    // 4. Record credit transaction
    const { error: txError } = await supabaseAdmin.from('credit_transactions').insert({
      user_id: user.id,
      type: 'purchase',
      credits_delta: plan.credits,
      amount_paid: plan.price,
      description: `Purchased ${plan.name} Credits Pack via Razorpay`,
    })

    if (txError) throw txError

    // 5. Send receipt email
    if (user.email) {
      import('@/lib/resend').then(({ sendCreditPurchaseEmail }) => {
        sendCreditPurchaseEmail(
          user.email as string,
          profile.full_name || 'Planner',
          plan.name,
          plan.credits,
          plan.price
        ).catch(console.error)
      }).catch(console.error)
    }

    // 6. Server-side Meta CAPI Purchase event (deduplicated with browser Pixel via metaEventId)
    await sendMetaWebsiteEvent({
      eventName: 'Purchase',
      eventId: typeof metaEventId === 'string' ? metaEventId : `credit_${razorpayPaymentId}`,
      fullName: profile.full_name,
      userData: {
        email: user.email || undefined,
        phone: profile.phone || undefined,
        externalId: user.id,
      },
      customData: {
        currency: 'INR',
        value: Number((plan.price / 100).toFixed(2)),
        content_ids: [planId],
        content_name: `${plan.name} Credits Pack`,
        content_category: 'planner_credits',
        content_type: 'product',
        num_items: 1,
        order_id: razorpayOrderId,
      },
      req,
    })

    return NextResponse.json({ success: true, credits: finalCredits })
  } catch (err: unknown) {
    return apiError('Credits verification', err, 500, 'Payment verification failed. Please contact support.')
  }
}
