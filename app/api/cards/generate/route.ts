import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { sendCardDeliveredEmail } from '@/lib/resend'
import { generateSlug } from '@/lib/utils'
import {
  resolveConditionals,
  computeEventVisibility,
  applyEventMetadata,
  type ResolvedEventTextValues,
} from '@/lib/template-utils'
import { escapeHtml, safeUrl } from '@/lib/xss'
import { nanoid } from 'nanoid'
import fs from 'fs'
import path from 'path'
import { apiError } from '@/lib/api-error'

export async function POST(req: Request) {
  let orderId: string | null = null
  try {
    const body = await req.json()
    orderId = body.orderId
    const forceRegenerate = body.forceRegenerate === true

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 })
    }

    const supabaseAdmin = createAdminClient()

    // 1. Fetch Order details
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*, template:templates(*), customization:customizations(*), profile:profiles(*)')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      throw new Error('Order not found')
    }

    if (order.status === 'delivered' && !forceRegenerate) {
      return NextResponse.json({ success: true, message: 'Card already generated', cardUrl: order.card_url })
    }

    if (order.status === 'generating' && !forceRegenerate) {
      const updatedAt = order.updated_at ? new Date(order.updated_at).getTime() : 0
      if (Date.now() - updatedAt < 12000) {
        return NextResponse.json({ success: true, message: 'Generation already in progress', cardUrl: order.card_url })
      }
      // If generating for more than 12s, previous attempt is stale — recover and continue generation below
    }

    if (order.status !== 'paid' && order.status !== 'generating' && !forceRegenerate) {
      return NextResponse.json({ error: 'Card cannot be generated at this time.' }, { status: 400 })
    }

    // 2. Generate card_url FIRST and save immediately so it's always recoverable
    // even if the rest of the generation times out
    const template = Array.isArray(order.template) ? order.template[0] : order.template
    const customization = Array.isArray(order.customization) ? order.customization[0] : order.customization
    const rawExtra = (customization?.extra_fields || {}) as Record<string, string>
    const p1Slug = generateSlug(customization?.person1_name || rawExtra.groom_name || 'groom')
    const p2Slug = generateSlug(customization?.person2_name || rawExtra.bride_name || 'bride')
    let cardUrl: string = order.card_url || ''

    // Claim card_url atomically if not yet assigned so concurrent calls never overwrite each other's URL
    if (!cardUrl) {
      const candidateUrl = `${p1Slug}-and-${p2Slug}-${nanoid(6)}`
      const { data: claimed } = await supabaseAdmin
        .from('orders')
        .update({
          status: 'generating',
          card_url: candidateUrl,
        })
        .eq('id', order.id)
        .is('card_url', null)
        .select('card_url')
        .maybeSingle()

      if (claimed?.card_url) {
        cardUrl = claimed.card_url
      } else {
        const { data: refetched } = await supabaseAdmin
          .from('orders')
          .select('card_url')
          .eq('id', order.id)
          .single()
        cardUrl = refetched?.card_url || candidateUrl
        if (!forceRegenerate && refetched?.card_url) {
          return NextResponse.json({
            success: true,
            message: 'Generation already in progress',
            cardUrl,
          })
        }
      }
    } else {
      await supabaseAdmin.from('orders').update({
        status: 'generating',
      }).eq('id', order.id)
    }

    if (!template || !customization) {
      throw new Error('Template or customization details are missing')
    }

    // 3. Load template HTML file
    // Templates are stored in public/templates/[slug].html
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    let html = ''
    try {
      const filePath = path.join(process.cwd(), 'public', 'templates', `${template.slug}.html`)
      html = await fs.promises.readFile(filePath, 'utf-8')
    } catch (fsErr) {
      console.warn(`Filesystem read failed for template ${template.slug}, falling back to HTTP fetch:`, fsErr)
      const templateResponse = await fetch(`${appUrl}/templates/${template.slug}.html`)
      if (!templateResponse.ok) {
        throw new Error(`Template HTML file not found for ${template.slug}`)
      }
      html = await templateResponse.text()
    }

    // 4. Substitution logic
    const extraFields = customization.extra_fields || {}

    // Resolve names: standard fields first, then fall back to template-specific extra_fields
    const groomName = escapeHtml(customization.person1_name || (extraFields as Record<string, string>).groom_name || 'Groom')
    const brideName = escapeHtml(customization.person2_name || (extraFields as Record<string, string>).bride_name || 'Bride')

    html = html.replace(/\{\{PERSON1_NAME\}\}/g, groomName)
    html = html.replace(/\{\{PERSON2_NAME\}\}/g, brideName)
    html = html.replace(/\{\{GROOM_NAME\}\}/g, groomName)
    html = html.replace(/\{\{BRIDE_NAME\}\}/g, brideName)
    // Initials: safe — single chars, but escape & between them
    const coupleInitials = `${groomName.trim().charAt(0)}&amp;${brideName.trim().charAt(0)}`
    html = html.replace(/\{\{COUPLE_INITIALS\}\}/g, coupleInitials)
    html = html.replace(/\{\{EVENT_DATE\}\}/g, customization.event_date ? new Date(customization.event_date).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '')
    html = html.replace(/\{\{EVENT_TIME\}\}/g, escapeHtml(customization.event_time || ''))
    html = html.replace(/\{\{VENUE_NAME\}\}/g, escapeHtml(customization.venue_name || ''))
    html = html.replace(/\{\{VENUE_ADDRESS\}\}/g, escapeHtml(customization.venue_address || ''))
    html = html.replace(/\{\{FAMILY_BRIDE_FATHER\}\}/g, escapeHtml(customization.family_bride_father || ''))
    html = html.replace(/\{\{FAMILY_BRIDE_MOTHER\}\}/g, escapeHtml(customization.family_bride_mother || ''))
    html = html.replace(/\{\{FAMILY_GROOM_FATHER\}\}/g, escapeHtml(customization.family_groom_father || ''))
    html = html.replace(/\{\{FAMILY_GROOM_MOTHER\}\}/g, escapeHtml(customization.family_groom_mother || ''))
    html = html.replace(/\{\{EXTRA_MESSAGE\}\}/g, escapeHtml(customization.extra_message || ''))

    const fallbackPhotos = (template.slug === 'our-wedding-story' || template.slug === 'royal-dark-wedding' || template.slug === 'royal-navy-door')
      ? [
        '/our-wedding-story-1.jpg',
        '/our-wedding-story-2.jpg',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
      ]
      : template.slug === 'engagement-navy-story'
        ? [
          '/eng-couple-v2.jpg',      // PHOTO_1 — hero background fallback
          'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600', // PHOTO_2
          'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600', // PHOTO_3
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600', // PHOTO_4
        ]
        : [
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
          'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
          'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
          'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
          'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
          'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
          'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
          'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        ]

    const photo_urls = customization.photo_urls || []
    for (let i = 1; i <= 4; i++) {
      const photoUrl = safeUrl(photo_urls[i - 1]) || safeUrl(fallbackPhotos[(i - 1) % fallbackPhotos.length]) || ''
      html = html.replace(new RegExp(`\\{\\{PHOTO_${i}\\}\\}`, 'g'), escapeHtml(photoUrl))
    }

    // ef must be declared before any usage of couple_photos / gallery_photos below
    const ef = extraFields as Record<string, unknown>

    // Assign user uploaded photos (or fallbacks) to floating parallax photo placeholders
    const userPhotos = [
      ...photo_urls,
      ...(Array.isArray(ef.couple_photos) ? ef.couple_photos as string[] : []),
      ...(Array.isArray(ef.gallery_photos) ? ef.gallery_photos as string[] : []),
    ].filter(p => typeof p === 'string' && p.trim() && !p.startsWith('{{'))
    const photoPool = userPhotos.length > 0 ? userPhotos : fallbackPhotos

    for (let i = 1; i <= 6; i++) {
      const floatUrl = safeUrl(photoPool[(i - 1) % photoPool.length]) || ''
      html = html.replace(new RegExp(`\\{\\{FLOAT_PHOTOS_${i}\\}\\}`, 'g'), escapeHtml(floatUrl))
    }

    // Auto-derive countdown_target if the user left it blank
    // Prefer: countdown_target → scratch_date → nikkah_date → wedding_date → wedding_ceremony_date → haldi_date → customization.event_date
    const rawCountdown = typeof ef['countdown_target'] === 'string' ? (ef['countdown_target'] as string).trim() : ''
    let derivedIso = ''
    if (rawCountdown) {
      derivedIso = rawCountdown.includes('T') ? rawCountdown : `${rawCountdown}T12:00:00+05:30`
    } else {
      const fallbackDateKey = ['scratch_date', 'nikkah_date', 'wedding_date', 'wedding_ceremony_date', 'haldi_date', 'reception_date', 'walima_date']
        .find(k => typeof ef[k] === 'string' && (ef[k] as string).trim())
      if (fallbackDateKey) {
        const d = (ef[fallbackDateKey] as string).trim()
        derivedIso = d.includes('T') ? d : `${d}T12:00:00+05:30`
      } else if (customization.event_date) {
        const d = String(customization.event_date).trim()
        derivedIso = d.includes('T') ? d : `${d}T12:00:00+05:30`
      } else {
        derivedIso = '2026-11-21T17:30:00+05:30'
      }
    }
    html = html.replace(/\{\{COUNTDOWN_TARGET\}\}/g, derivedIso)

    // Dynamic field replacement from extra_fields
    // Skip groom_name/bride_name — already handled above as PERSON1/PERSON2/GROOM/BRIDE_NAME
    const resolvedExtraFields: Record<string, unknown> = { ...extraFields }
    if (template.slug === 'royal-navy-door') {
      const defaultCaptions = ['Us', 'Forever', 'First Date', 'The Proposal', 'Adventures', 'Pre-Wedding']
      for (let i = 1; i <= 6; i++) {
        if (!String(resolvedExtraFields[`gallery_caption_${i}`] || '').trim()) {
          resolvedExtraFields[`gallery_caption_${i}`] = defaultCaptions[i - 1]
        }
      }
      if (!String(resolvedExtraFields.couple_tagline || '').trim()) {
        resolvedExtraFields.couple_tagline = 'Two families, one celebration — a day of joy'
      }
      if (!String(resolvedExtraFields.wedding_muhurat_note || '').trim()) {
        resolvedExtraFields.wedding_muhurat_note = 'Traditional attire is requested'
      }
      if (!String(resolvedExtraFields.rsvp_note || '').trim()) {
        resolvedExtraFields.rsvp_note = 'Kindly Confirm Your Presence'
      }
    }

    const nameAliases = new Set(['groom_name', 'bride_name'])
    Object.keys(resolvedExtraFields).forEach((key) => {
      const value = resolvedExtraFields[key]
      if (Array.isArray(value)) {
        for (let i = 1; i <= 10; i++) {
          const rawUrl = (value[i - 1] as string) || fallbackPhotos[(i - 1) % fallbackPhotos.length]
          // Array fields are always photo URLs — validate and escape
          const safePhotoUrl = safeUrl(rawUrl) || safeUrl(fallbackPhotos[0]) || ''
          html = html.replace(new RegExp(`\\{\\{${key.toUpperCase()}_${i}\\}\\}`, 'g'), escapeHtml(safePhotoUrl))
        }
      } else if (typeof value === 'string') {
        let displayValue = value || ''
        // countdown_target must stay as raw ISO string for JS countdown — do NOT format it
        const isIsoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
        const isDateField = key.includes('date') && key !== 'countdown_target'
        if (isDateField && value && isIsoDateOnly) {
          displayValue = new Date(value).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
        }
        if (!nameAliases.has(key)) {
          // countdown_target is a raw ISO date string consumed by JS — only allow safe date chars
          if (key === 'countdown_target') {
            // Strip anything that isn't a date/time character
            const safeIso = displayValue.replace(/[^0-9T:+\-Z]/g, '')
            html = html.replace(new RegExp(`\\{\\{${key.toUpperCase()}\\}\\}`, 'g'), safeIso)
          } else {
            html = html.replace(new RegExp(`\\{\\{${key.toUpperCase()}\\}\\}`, 'g'), escapeHtml(displayValue))
          }
        }
      } else if (typeof value === 'boolean') {
        // Checkbox fields (e.g. add_music) — substitute 'true' or '' so {{#if}} conditionals resolve correctly
        html = html.replace(new RegExp(`\\{\\{${key.toUpperCase()}\\}\\}`, 'g'), value ? 'true' : '')
      }
    })

    // Rose Bloom & Royal Navy Door fallbacks for optional labels not present in extraFields
    const efStrings = resolvedExtraFields as Record<string, string>
    html = html.replace(/\{\{PHOTO_LABEL_1\}\}/g, escapeHtml(efStrings.photo_label_1 || 'Us ♡'))
    html = html.replace(/\{\{PHOTO_LABEL_2\}\}/g, escapeHtml(efStrings.photo_label_2 || 'Her Family'))
    html = html.replace(/\{\{PHOTO_LABEL_3\}\}/g, escapeHtml(efStrings.photo_label_3 || 'Always ♡'))
    html = html.replace(/\{\{PHOTO_LABEL_4\}\}/g, escapeHtml(efStrings.photo_label_4 || 'His Family'))
    html = html.replace(/\{\{EVENT_TIME_LABEL\}\}/g, escapeHtml(efStrings.event_time_label || 'Muhurat Time'))
    html = html.replace(/\{\{RSVP_NOTE\}\}/g, escapeHtml(efStrings.rsvp_note || 'Kindly Confirm Your Presence'))

    // 5. Resolve conditional blocks — strip sections whose key fields are empty
    const conditionalData: Record<string, string | string[] | undefined | null> = {}
    // Add standard fields
    conditionalData['person1_name'] = customization.person1_name || ''
    conditionalData['person2_name'] = customization.person2_name || ''
    conditionalData['event_date'] = customization.event_date || ''
    conditionalData['event_time'] = customization.event_time || ''
    conditionalData['venue_name'] = customization.venue_name || ''
    conditionalData['venue_address'] = customization.venue_address || ''
    conditionalData['family_bride_father'] = customization.family_bride_father || ''
    conditionalData['family_bride_mother'] = customization.family_bride_mother || ''
    conditionalData['family_groom_father'] = customization.family_groom_father || ''
    conditionalData['family_groom_mother'] = customization.family_groom_mother || ''
    conditionalData['extra_message'] = customization.extra_message || ''
    // Add extra_fields
    Object.keys(extraFields).forEach((key) => {
      const v = (extraFields as Record<string, unknown>)[key]
      const resolved = Array.isArray(v)
        ? (v as string[])
        : typeof v === 'string'
          ? v
          : typeof v === 'boolean'
            ? v ? 'true' : ''
            : ''

      conditionalData[key] = resolved

      if (Array.isArray(resolved)) {
        resolved.forEach((item, index) => {
          if (item) {
            conditionalData[`${key}_${index}`] = item
          }
        })
      }
    })
    const eventRawData: Record<string, unknown> = {
      ...resolvedExtraFields,
      event_date: customization.event_date || '',
      event_time: customization.event_time || '',
      venue_name: customization.venue_name || '',
      venue_address: customization.venue_address || '',
    }
    const eventState = computeEventVisibility(template.slug, eventRawData, {
      fallbackAllIfNoneEntered: false,
    })

    const formatExtraDate = (rawVal: unknown): string => {
      if (typeof rawVal !== 'string' || !rawVal.trim()) return ''
      if (/^\d{4}-\d{2}-\d{2}$/.test(rawVal)) {
        return new Date(rawVal).toLocaleDateString('en-IN', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      }
      return rawVal
    }
    const strVal = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

    const resolvedEventValues: ResolvedEventTextValues = {
      haldi_date: formatExtraDate(resolvedExtraFields['haldi_date']),
      haldi_time: strVal(resolvedExtraFields['haldi_time']),
      haldi_venue_name: strVal(resolvedExtraFields['haldi_venue_name']),
      haldi_venue_address: strVal(resolvedExtraFields['haldi_venue_address']),
      haldi_dress_code: strVal(resolvedExtraFields['haldi_dress_code']),
      wedding_date_display: eventState.usesCeremonyPrefix
        ? formatExtraDate(resolvedExtraFields['wedding_ceremony_date'])
        : formatExtraDate(resolvedExtraFields['wedding_date']),
      wedding_time_display: eventState.usesCeremonyPrefix
        ? strVal(resolvedExtraFields['wedding_ceremony_time'])
        : strVal(resolvedExtraFields['wedding_time']),
      wedding_venue_name: strVal(resolvedExtraFields['wedding_venue_name']),
      wedding_venue_address: strVal(resolvedExtraFields['wedding_venue_address']),
      wedding_muhurat_note: strVal(resolvedExtraFields['wedding_muhurat_note']),
      reception_date: formatExtraDate(resolvedExtraFields['reception_date']),
      reception_time: strVal(resolvedExtraFields['reception_time']),
      reception_venue_name: strVal(resolvedExtraFields['reception_venue_name']),
      reception_venue_address: strVal(resolvedExtraFields['reception_venue_address']),
      reception_note: strVal(resolvedExtraFields['reception_note']),
      nikkah_date: formatExtraDate(resolvedExtraFields['nikkah_date']),
      nikkah_time: strVal(resolvedExtraFields['nikkah_time']),
      nikkah_venue_name: strVal(resolvedExtraFields['nikkah_venue_name']),
      nikkah_venue_address: strVal(resolvedExtraFields['nikkah_venue_address']),
      nikkah_note: strVal(resolvedExtraFields['nikkah_note']),
      walima_date: formatExtraDate(resolvedExtraFields['walima_date']),
      walima_time: strVal(resolvedExtraFields['walima_time']),
      walima_venue_name: strVal(resolvedExtraFields['walima_venue_name']),
      walima_note: strVal(resolvedExtraFields['walima_note']),
    }

    html = applyEventMetadata(html, eventState, resolvedEventValues, conditionalData)
    html = resolveConditionals(html, conditionalData)
    // Strip any unpopulated uppercase placeholder tokens (e.g. optional fields omitted from extra_fields)
    html = html.replace(/\{\{[A-Z0-9_]+\}\}/g, '')

    // 6. Build OG tags (card_url already determined above)
    // Inject Open Graph tags for previews (WhatsApp, iMessage, etc.)
    const fullCardUrl = `${appUrl}/card/${cardUrl}`
    const ogTitle = `You're invited to the wedding of ${groomName} & ${brideName}!`
    const displayDate = customization.event_date ? new Date(customization.event_date).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : ''
    const ogDescription = `Join us on ${displayDate} at ${customization.venue_name || 'our wedding venue'}. Click to open our interactive invitation.`
    // Find the first available uploaded photo across all photo fields
    let firstUploadedPhoto = null
    if (photo_urls && photo_urls.length > 0) {
      firstUploadedPhoto = photo_urls[0]
    } else {
      for (const key of Object.keys(extraFields)) {
        const val = (extraFields as Record<string, unknown>)[key]
        if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string' && val[0].startsWith('http')) {
          firstUploadedPhoto = val[0]
          break
        }
      }
    }

    const ogImage = firstUploadedPhoto || fallbackPhotos[0]

    const safeOgTitle = escapeHtml(ogTitle)
    const safeOgDescription = escapeHtml(ogDescription)
    const safeOgImage = escapeHtml(ogImage)
    const safeFullCardUrl = escapeHtml(fullCardUrl)

    const ogTags = `
    <!-- Open Graph / Social Media Preview Tags -->
    <meta property="og:title" content="${safeOgTitle}" />
    <meta property="og:description" content="${safeOgDescription}" />
    <meta property="og:image" content="${safeOgImage}" />
    <meta property="og:url" content="${safeFullCardUrl}" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeOgTitle}" />
    <meta name="twitter:description" content="${safeOgDescription}" />
    <meta name="twitter:image" content="${safeOgImage}" />`

    html = html.replace('</head>', `${ogTags}\n</head>`)

    // 7. Save generated HTML to Supabase generated-cards bucket
    const fileName = `${order.id}-${nanoid(8)}.html`
    // @ts-ignore
    const fileBuffer = Buffer.from(html, 'utf8')

    const { error: uploadError } = await supabaseAdmin.storage
      .from('generated-cards')
      .upload(fileName, fileBuffer, {
        contentType: 'text/html',
        cacheControl: '31536000',
        upsert: true,
      })

    if (uploadError) {
      throw uploadError
    }

    // 8. Update order in Supabase (never overwrite card_url once claimed)
    const { error: finalUpdateError } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'delivered',
        generated_card_path: fileName,
      })
      .eq('id', order.id)

    if (finalUpdateError) {
      throw finalUpdateError
    }

    // 8. Send delivered email
    const recipientEmail = order.guest_email || order.profile?.email || ''
    const recipientName = order.profile?.full_name || 'Valued Customer'
    if (recipientEmail) {
      try {
        await sendCardDeliveredEmail(recipientEmail, recipientName, cardUrl)
      } catch (emailErr) {
        console.error('Failed to send card delivered email:', emailErr)
      }
    }

    return NextResponse.json({ success: true, cardUrl })
  } catch (err: unknown) {
    console.error('Card generation error:', err)
    // Mark order as failed — orderId is captured in closure above, NOT from req.json() again
    if (orderId) {
      try {
        const supabaseAdmin = createAdminClient()
        await supabaseAdmin.from('orders').update({ status: 'failed' }).eq('id', orderId)
      } catch (markErr) {
        console.error('Failed to mark order as failed:', markErr)
      }
    }

    return apiError('Card generation', err, 500, 'Card generation failed. Please contact support.')
  }
}
