'use client'

import { useEffect, useState } from 'react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { escapeHtml, safeUrl } from '@/lib/xss'
import type { CustomizationFormData } from '@/lib/types'

interface LivePreviewProps {
  templateSlug: string
  formData: CustomizationFormData
}

function formatDate(dateStr: string | undefined, fallback: string): string {
  if (!dateStr) return fallback
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    })
  } catch { return fallback }
}

function applyPlaceholders(templateSlug: string, html: string, f: CustomizationFormData): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = f as any
  const bride = d.person2_name || d.bride_name || 'Bride'
  const groom = d.person1_name || d.groom_name || 'Groom'

  const wTime = d.event_time || d.wedding_time || (templateSlug === 'royal-navy-door' ? '7:00 PM Onwards' : '11:00 AM onwards')
  const venue = d.venue_name || d.wedding_venue_name || 'Grand Palace Hall'
  const addr  = d.venue_address || d.wedding_venue_address || (templateSlug === 'royal-navy-door' ? '' : 'Palace Road, Bengaluru')
  const msg   = d.extra_message || d.couple_tagline || (templateSlug === 'royal-navy-door' ? 'Two families, one celebration — a day of joy' : 'Your presence is our biggest blessing.')

  const isBirthdayCard = templateSlug === 'birthday-love-card'
  const isRoyalDark = templateSlug === 'royal-dark-wedding'
  const isRoyalNavyDoor = templateSlug === 'royal-navy-door'
  const isEngagementNavy = templateSlug === 'engagement-navy-story'

  const FALLBACK_PHOTOS = (templateSlug === 'our-wedding-story' || isRoyalDark || isRoyalNavyDoor)
    ? [
        '/our-wedding-story-1.jpg',
        '/our-wedding-story-2.jpg',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
      ]
    : isEngagementNavy
    ? [
        '/eng-couple-v2.jpg',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
        'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        '/eng-couple-v2.jpg',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
      ]
    : isBirthdayCard
    ? [
        'https://images.unsplash.com/photo-1518199266791-5375a83190b7?q=80&w=600',
        'https://images.unsplash.com/photo-1529634597503-139d3726fed5?q=80&w=600',
        'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=600',
        'https://images.unsplash.com/photo-1502214651168-80321e897e44?q=80&w=600',
        'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?q=80&w=600',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
      ]
    : [
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=600',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=600',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=600',
        'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=600',
      ]

  // Names
  html = html.replace(/\{\{BRIDE_NAME\}\}/g, escapeHtml(bride))
  html = html.replace(/\{\{GROOM_NAME\}\}/g, escapeHtml(groom))
  html = html.replace(/\{\{PERSON1_NAME\}\}/g, escapeHtml(groom))
  html = html.replace(/\{\{PERSON2_NAME\}\}/g, escapeHtml(bride))

  // Dates
  const fallbackDate = 'Saturday, 12 December 2026'
  const wDate = formatDate(d.event_date || d.wedding_date || d.end_date, fallbackDate)
  html = html.replace(/\{\{WEDDING_DATE\}\}/g, wDate)
  html = html.replace(/\{\{EVENT_DATE\}\}/g, wDate)
  try {
    const dayLabel = (d.event_date || d.wedding_date || d.end_date) 
      ? new Date(d.event_date || d.wedding_date || d.end_date).toLocaleDateString('en-IN', { weekday: 'long' }) 
      : 'Saturday'
    html = html.replace(/\{\{WEDDING_DATE_LABEL\}\}/g, dayLabel)
  } catch { html = html.replace(/\{\{WEDDING_DATE_LABEL\}\}/g, 'Saturday') }
  html = html.replace(/\{\{END_DATE\}\}/g, formatDate(d.end_date, wDate))
  html = html.replace(/\{\{WEDDING_CEREMONY_DATE\}\}/g, formatDate(d.wedding_ceremony_date || d.event_date, wDate))
  html = html.replace(/\{\{HALDI_DATE\}\}/g, formatDate(d.haldi_date, wDate))
  html = html.replace(/\{\{RECEPTION_DATE\}\}/g, formatDate(d.reception_date, wDate))
  html = html.replace(/\{\{NIKKAH_DATE\}\}/g, formatDate(d.nikkah_date || d.event_date, wDate))
  html = html.replace(/\{\{WALIMA_DATE\}\}/g, formatDate(d.walima_date, wDate))

  // Times
  html = html.replace(/\{\{WEDDING_TIME\}\}/g, escapeHtml(wTime))
  html = html.replace(/\{\{EVENT_TIME\}\}/g, escapeHtml(wTime))
  html = html.replace(/\{\{EVENT_TIME_LABEL\}\}/g, escapeHtml(d.event_time_label || 'Muhurat Time'))
  html = html.replace(/\{\{WEDDING_CEREMONY_TIME\}\}/g, escapeHtml(d.wedding_ceremony_time || wTime))
  html = html.replace(/\{\{HALDI_TIME\}\}/g, escapeHtml(d.haldi_time || '10:00 AM'))
  html = html.replace(/\{\{RECEPTION_TIME\}\}/g, escapeHtml(d.reception_time || '7:00 PM'))
  html = html.replace(/\{\{NIKKAH_TIME\}\}/g, escapeHtml(d.nikkah_time || wTime))
  html = html.replace(/\{\{WALIMA_TIME\}\}/g, escapeHtml(d.walima_time || '7:00 PM'))

  // Venues
  html = html.replace(/\{\{VENUE_NAME\}\}/g, escapeHtml(venue))
  html = html.replace(/\{\{VENUE_ADDRESS\}\}/g, escapeHtml(addr))
  html = html.replace(/\{\{WEDDING_VENUE_NAME\}\}/g, escapeHtml(d.wedding_venue_name || venue))
  html = html.replace(/\{\{WEDDING_VENUE_ADDRESS\}\}/g, escapeHtml(d.wedding_venue_address || addr))
  html = html.replace(/\{\{HALDI_VENUE_NAME\}\}/g, escapeHtml(d.haldi_venue_name || venue))
  html = html.replace(/\{\{HALDI_VENUE_ADDRESS\}\}/g, escapeHtml(d.haldi_venue_address || addr))
  html = html.replace(/\{\{RECEPTION_VENUE_NAME\}\}/g, escapeHtml(d.reception_venue_name || venue))
  html = html.replace(/\{\{RECEPTION_VENUE_ADDRESS\}\}/g, escapeHtml(d.reception_venue_address || addr))
  html = html.replace(/\{\{NIKKAH_VENUE_NAME\}\}/g, escapeHtml(d.nikkah_venue_name || venue))
  html = html.replace(/\{\{NIKKAH_VENUE_ADDRESS\}\}/g, escapeHtml(d.nikkah_venue_address || addr))
  html = html.replace(/\{\{WALIMA_VENUE_NAME\}\}/g, escapeHtml(d.walima_venue_name || venue))

  // Extra / misc
  html = html.replace(/\{\{EXTRA_MESSAGE\}\}/g, escapeHtml(msg))
  html = html.replace(/\{\{COUPLE_TAGLINE\}\}/g, escapeHtml(d.couple_tagline || msg))
  html = html.replace(/\{\{WEDDING_MUHURAT_NOTE\}\}/g, escapeHtml(d.wedding_muhurat_note || (isRoyalNavyDoor ? 'Traditional attire is requested' : '')))
  html = html.replace(/\{\{HALDI_DRESS_CODE\}\}/g, escapeHtml(d.haldi_dress_code || 'Yellow / Pastels'))
  html = html.replace(/\{\{RECEPTION_NOTE\}\}/g, escapeHtml(d.reception_note || ''))
  html = html.replace(/\{\{NIKKAH_NOTE\}\}/g, escapeHtml(d.nikkah_note || ''))
  html = html.replace(/\{\{WALIMA_NOTE\}\}/g, escapeHtml(d.walima_note || ''))
  html = html.replace(/\{\{RSVP_NOTE\}\}/g, escapeHtml(d.rsvp_note || 'Kindly Respond By 1 February 2026'))
  html = html.replace(/\{\{MUSIC_URL\}\}/g, escapeHtml(safeUrl(d.music_url) || ''))
  
  // Custom templates specific fields
  html = html.replace(/\{\{SCRATCH_DATE\}\}/g, escapeHtml(formatDate(d.scratch_date, '21 November 2026')))
  html = html.replace(/\{\{SCRATCH_LOCATION\}\}/g, escapeHtml(d.scratch_location || (isRoyalNavyDoor ? 'Mumbai' : 'Friday through Sunday · Udaipur')))
  const defaultCountdown = d.scratch_date ? `${d.scratch_date}T10:00:00` : (d.event_date ? `${d.event_date}T10:00:00` : '2026-11-21T17:30:00+05:30')
  // countdown_target feeds directly into JS — strip to safe ISO chars only
  const rawCountdown = d.countdown_target || defaultCountdown
  html = html.replace(/\{\{COUNTDOWN_TARGET\}\}/g, rawCountdown.replace(/[^0-9T:+\-Z]/g, ''))
  html = html.replace(/\{\{FOOTER_DATE\}\}/g, escapeHtml(d.footer_date || '20–22 · November · 2026 · Goa'))
  if (d.wedding_date_label) {
    html = html.replace(/\{\{WEDDING_DATE_LABEL\}\}/g, escapeHtml(d.wedding_date_label))
  }

  // Family
  html = html.replace(/\{\{FAMILY_BRIDE_FATHER\}\}/g, escapeHtml(d.family_bride_father || 'Mr. Ramesh Sharma'))
  html = html.replace(/\{\{FAMILY_BRIDE_MOTHER\}\}/g, escapeHtml(d.family_bride_mother || 'Mrs. Savitha Sharma'))
  html = html.replace(/\{\{FAMILY_GROOM_FATHER\}\}/g, escapeHtml(d.family_groom_father || 'Mr. Suresh Kumar'))
  html = html.replace(/\{\{FAMILY_GROOM_MOTHER\}\}/g, escapeHtml(d.family_groom_mother || 'Mrs. Sunitha Kumar'))
  html = html.replace(/\{\{BRIDE_FATHER_NAME\}\}/g, escapeHtml(d.bride_father_name || d.family_bride_father || 'Mr. Ramesh Sharma'))
  html = html.replace(/\{\{BRIDE_MOTHER_NAME\}\}/g, escapeHtml(d.bride_mother_name || d.family_bride_mother || 'Mrs. Savitha Sharma'))
  html = html.replace(/\{\{GROOM_FATHER_NAME\}\}/g, escapeHtml(d.groom_father_name || d.family_groom_father || 'Mr. Suresh Kumar'))
  html = html.replace(/\{\{GROOM_MOTHER_NAME\}\}/g, escapeHtml(d.groom_mother_name || d.family_groom_mother || 'Mrs. Sunitha Kumar'))

  // Crimson Door extra fields
  html = html.replace(/\{\{COUPLE_INITIALS\}\}/g, `${escapeHtml(groom.charAt(0))}&amp;${escapeHtml(bride.charAt(0))}`)
  html = html.replace(/\{\{BRIDE_PARENTS\}\}/g, escapeHtml(d.bride_parents || 'D/o Mr. & Mrs. Sharma'))
  html = html.replace(/\{\{GROOM_PARENTS\}\}/g, escapeHtml(d.groom_parents || 'S/o Mr. & Mrs. Singh'))
  html = html.replace(/\{\{BRIDE_BIO\}\}/g, escapeHtml(d.bride_bio || 'A beautiful soul'))
  html = html.replace(/\{\{GROOM_BIO\}\}/g, escapeHtml(d.groom_bio || 'A handsome prince'))
  html = html.replace(/\{\{STORY_YEAR_1\}\}/g, escapeHtml(d.story_year_1 || '2021'))
  html = html.replace(/\{\{STORY_HEADING_1\}\}/g, escapeHtml(d.story_heading_1 || 'First Met'))
  html = html.replace(/\{\{STORY_TEXT_1\}\}/g, escapeHtml(d.story_text_1 || 'We met at a coffee shop...'))
  html = html.replace(/\{\{STORY_YEAR_2\}\}/g, escapeHtml(d.story_year_2 || '2023'))
  html = html.replace(/\{\{STORY_HEADING_2\}\}/g, escapeHtml(d.story_heading_2 || 'The Proposal'))
  html = html.replace(/\{\{STORY_TEXT_2\}\}/g, escapeHtml(d.story_text_2 || 'He got down on one knee...'))
  html = html.replace(/\{\{STORY_YEAR_3\}\}/g, escapeHtml(d.story_year_3 || '2026'))
  html = html.replace(/\{\{STORY_HEADING_3\}\}/g, escapeHtml(d.story_heading_3 || 'Forever'))
  html = html.replace(/\{\{STORY_TEXT_3\}\}/g, escapeHtml(d.story_text_3 || 'Tying the knot...'))

  // ── Birthday Love Card fields ──────────────────────────────────────────────
  if (isBirthdayCard) {
    html = html.replace(/\{\{RECIPIENT_NAME\}\}/g, escapeHtml(d.recipient_name || 'My Love'))
    html = html.replace(/\{\{SENDER_NAME\}\}/g, escapeHtml(d.sender_name || 'Your Love'))
    html = html.replace(/\{\{BIRTHDAY_DATE\}\}/g, escapeHtml(formatDate(d.birthday_date, 'A Special Day')))
    html = html.replace(/\{\{HERO_EYEBROW\}\}/g, escapeHtml(d.hero_eyebrow || 'A little something for you'))
    html = html.replace(/\{\{HERO_TAGLINE\}\}/g, escapeHtml(d.hero_tagline || 'To the one who makes my heart skip a beat\u2026'))
    html = html.replace(/\{\{LETTER_GREETING\}\}/g, escapeHtml(d.letter_greeting || 'My Dearest Love,'))
    html = html.replace(/\{\{LETTER_BODY\}\}/g, escapeHtml(d.letter_body || ''))
    html = html.replace(/\{\{LETTER_SIGN\}\}/g, escapeHtml(d.letter_sign || 'Forever yours, with all my love'))
    html = html.replace(/\{\{REASON_1\}\}/g, escapeHtml(d.reason_1 || 'The way your eyes light up\u2026'))
    html = html.replace(/\{\{REASON_2\}\}/g, escapeHtml(d.reason_2 || 'How you remember every tiny detail\u2026'))
    html = html.replace(/\{\{REASON_3\}\}/g, escapeHtml(d.reason_3 || 'Your hugs that make the world feel safe\u2026'))
    html = html.replace(/\{\{REASON_4\}\}/g, escapeHtml(d.reason_4 || 'Just\u2026 you. All of you.'))
    html = html.replace(/\{\{MEM1_CAPTION\}\}/g, escapeHtml(d.mem1_caption || 'The Day We Met'))
    html = html.replace(/\{\{MEM1_DATE\}\}/g, escapeHtml(d.mem1_date || 'Where it all began'))
    html = html.replace(/\{\{MEM2_CAPTION\}\}/g, escapeHtml(d.mem2_caption || 'Our First Date'))
    html = html.replace(/\{\{MEM2_DATE\}\}/g, escapeHtml(d.mem2_date || 'Nervous laughs & stolen glances'))
    html = html.replace(/\{\{MEM3_CAPTION\}\}/g, escapeHtml(d.mem3_caption || 'That Coffee Shop'))
    html = html.replace(/\{\{MEM3_DATE\}\}/g, escapeHtml(d.mem3_date || 'Our little corner of the world'))
    html = html.replace(/\{\{MEM4_CAPTION\}\}/g, escapeHtml(d.mem4_caption || 'Our First Trip'))
    html = html.replace(/\{\{MEM4_DATE\}\}/g, escapeHtml(d.mem4_date || 'Getting lost & finding ourselves'))
    html = html.replace(/\{\{MEM5_CAPTION\}\}/g, escapeHtml(d.mem5_caption || 'Sunset Together'))
    html = html.replace(/\{\{MEM5_DATE\}\}/g, escapeHtml(d.mem5_date || 'Golden hour with you'))
    html = html.replace(/\{\{MEM6_CAPTION\}\}/g, escapeHtml(d.mem6_caption || 'Just Us, Always'))
    html = html.replace(/\{\{MEM6_DATE\}\}/g, escapeHtml(d.mem6_date || 'My favourite photo in the world'))
    html = html.replace(/\{\{CANDLE_WISH\}\}/g, escapeHtml(d.candle_wish || 'May this year bring you all the joy you deserve\u2026'))
    html = html.replace(/\{\{PROMISE_ICON\}\}/g, escapeHtml(d.promise_icon || '\uD83D\uDC8D'))
    html = html.replace(/\{\{PROMISE_TEXT\}\}/g, escapeHtml(d.promise_text || 'I promise to be there for every birthday, every adventure\u2026'))
  }
  // ──────────────────────────────────────────────────────────────────────────

  // Photos & Captions
  const photos: string[] = (d.photo_urls && d.photo_urls.length > 0) ? d.photo_urls : (d.couple_photos || [])
  const galleryPhotos: string[] = (d.gallery_photos && d.gallery_photos.length > 0) ? d.gallery_photos : []
  const ROYAL_NAVY_CAPTIONS = ['Us', 'Forever', 'First Date', 'The Proposal', 'Adventures', 'Pre-Wedding']
  for (let i = 1; i <= 6; i++) {
    const url = escapeHtml(safeUrl(photos[i - 1]) || safeUrl(FALLBACK_PHOTOS[(i - 1) % FALLBACK_PHOTOS.length]) || '')
    const galleryUrl = escapeHtml(safeUrl(galleryPhotos[i - 1]) || safeUrl(FALLBACK_PHOTOS[(i - 1) % FALLBACK_PHOTOS.length]) || '')
    html = html.replace(new RegExp(`\\{\\{COUPLE_PHOTOS_${i}\\}\\}`, 'g'), url)
    html = html.replace(new RegExp(`\\{\\{PHOTO_${i}\\}\\}`, 'g'), url)
    html = html.replace(new RegExp(`\\{\\{GALLERY_PHOTOS_${i}\\}\\}`, 'g'), galleryUrl)
    const fallbackCaption = isRoyalNavyDoor ? ROYAL_NAVY_CAPTIONS[i - 1] : ''
    html = html.replace(new RegExp(`\\{\\{GALLERY_CAPTION_${i}\\}\\}`, 'g'), escapeHtml(d[`gallery_caption_${i}`] || fallbackCaption))
  }

  // Rose Bloom polaroid memory labels
  html = html.replace(/\{\{PHOTO_LABEL_1\}\}/g, escapeHtml(d.photo_label_1 || 'Us ♡'))
  html = html.replace(/\{\{PHOTO_LABEL_2\}\}/g, escapeHtml(d.photo_label_2 || 'Her Family'))
  html = html.replace(/\{\{PHOTO_LABEL_3\}\}/g, escapeHtml(d.photo_label_3 || 'Always ♡'))
  html = html.replace(/\{\{PHOTO_LABEL_4\}\}/g, escapeHtml(d.photo_label_4 || 'His Family'))

  const brideFamilyPhoto = escapeHtml(safeUrl((d.bride_family_photo && d.bride_family_photo[0])) || safeUrl(FALLBACK_PHOTOS[0]) || '')
  const groomFamilyPhoto = escapeHtml(safeUrl((d.groom_family_photo && d.groom_family_photo[0])) || safeUrl(FALLBACK_PHOTOS[1]) || '')
  html = html.replace(/\{\{BRIDE_FAMILY_PHOTO_1\}\}/g, brideFamilyPhoto)
  html = html.replace(/\{\{GROOM_FAMILY_PHOTO_1\}\}/g, groomFamilyPhoto)

  // Resolve {{#if FIELD}}...{{else}}...{{/if}} blocks based on actual field values.
  // Handles both plain keys (e.g. add_music) and indexed array keys (e.g. couple_photos_0,
  // gallery_photos_2) by looking up the parent array when the direct key is not found.
  html = html.replace(/\{\{#if ([^}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_match, key: string, content: string) => {
    const fieldKey = key.trim().toLowerCase()
    let fieldValue = d[fieldKey]

    // If no direct match, try to resolve indexed array keys like "couple_photos_0"
    if (fieldValue === undefined || fieldValue === null) {
      const lastUnder = fieldKey.lastIndexOf('_')
      if (lastUnder > 0) {
        const parentKey = fieldKey.slice(0, lastUnder)
        const idx = parseInt(fieldKey.slice(lastUnder + 1), 10)
        const parentArr = d[parentKey]
        if (Array.isArray(parentArr) && !isNaN(idx)) {
          fieldValue = parentArr[idx] ?? undefined
        }
      }
    }

    const isTruthy = Array.isArray(fieldValue)
      ? fieldValue.length > 0
      : typeof fieldValue === 'boolean'
        ? fieldValue
        : !!(fieldValue && String(fieldValue).trim())
    const elseIdx = content.indexOf('{{else}}')
    if (isTruthy) {
      return elseIdx >= 0 ? content.slice(0, elseIdx) : content
    } else {
      return elseIdx >= 0 ? content.slice(elseIdx + 8) : ''
    }
  })

  // Strip any remaining raw {{PLACEHOLDER}} tokens
  html = html.replace(/\{\{[^}]+\}\}/g, '')

  return html
}

export function LivePreview({ templateSlug, formData }: LivePreviewProps) {
  const [templateHtml, setTemplateHtml] = useState<string | null>(null)
  const [previewHtml, setPreviewHtml]   = useState<string>('')
  const [loading, setLoading]           = useState(true)

  // Fetch template HTML once
  useEffect(() => {
    setLoading(true)
    setTemplateHtml(null)
    fetch(`/templates/${templateSlug}.html`)
      .then(r => { if (!r.ok) throw new Error('not found'); return r.text() })
      .then(html => setTemplateHtml(html))
      .catch(err => console.error('LivePreview: failed to load template', err))
      .finally(() => setLoading(false))
  }, [templateSlug])

  // Apply replacements with debounce
  useEffect(() => {
    if (!templateHtml) return
    const timer = setTimeout(() => {
      setPreviewHtml(applyPlaceholders(templateSlug, templateHtml, formData))
    }, 300)
    return () => clearTimeout(timer)
  }, [templateSlug, templateHtml, formData])

  return (
    <div className="flex flex-col h-full bg-[#f7efe8]/20 border border-[#e8c97e]/20 rounded-2xl overflow-hidden shadow-inner">
      {/* Top bar */}
      <div className="bg-white px-4 py-3 border-b border-[#e8c97e]/20 flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
        <span className="text-xs font-semibold text-[#6b3d2a]">Live Interactive Preview</span>
      </div>

      {/* Frame */}
      <div className="flex-1 flex flex-col bg-white overflow-hidden min-h-[600px]">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 bg-[#f7efe8]/10 flex-1">
            <LoadingSpinner size="lg" className="text-[#a0522d]" />
            <p className="text-xs font-semibold text-[#6b3d2a]">Loading template layout...</p>
          </div>
        ) : (
          <div className="w-full flex-1 flex justify-center items-center bg-[#f7efe8]/10 py-6 px-4">
            {/* max-w-[390px] handles mobile while preventing squishing/overflow */}
            <div className="w-full max-w-[390px] h-[600px] shadow-lg rounded-2xl overflow-hidden border border-neutral-200">
              <iframe
                srcDoc={previewHtml}
                className="w-full h-full border-none bg-white"
                title="Live Card Preview"
                style={{ display: 'block' }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
