/**
 * Shared template conditional resolution and multi-event visibility helpers.
 * Safe to import in both Server Components / API routes and Client Components.
 */

export const MULTI_EVENT_TEMPLATES = new Set([
  'classic-maroon-wedding',
  'crimson-door-wedding',
  'destination-beach-wedding',
  'emerald-nikkah-wedding',
  'our-wedding-story',
  'royal-dark-wedding',
  'vintage-story-book-wedding',
])

/**
 * Templates where Function 2 (Wedding Ceremony) uses wedding_ceremony_date / wedding_ceremony_time
 * while wedding_date / wedding_time belong to a separate Overview / Save-the-Date step.
 */
export const CEREMONY_PREFIX_TEMPLATES = new Set([
  'royal-dark-wedding',
  'destination-beach-wedding',
  'vintage-story-book-wedding',
])

const INNER_NO_NEST = '(?:(?!\\{\\{#if|\\{\\{\\/if\\}\\}|\\{\\{else\\}\\})[\\s\\S])*?'
const NO_ELSE_RE = new RegExp(`\\{\\{#if ([A-Za-z0-9_]+)\\}\\}(${INNER_NO_NEST})\\{\\{\\/if\\}\\}`, 'g')
const WITH_ELSE_RE = new RegExp(
  `\\{\\{#if ([A-Za-z0-9_]+)\\}\\}(${INNER_NO_NEST})\\{\\{else\\}\\}(${INNER_NO_NEST})\\{\\{\\/if\\}\\}`,
  'g'
)

/**
 * Resolves {{#if FIELD_KEY}} ... {{else}} ... {{/if}} conditional blocks in a template HTML string.
 * Supports arbitrarily nested blocks (innermost-first) and indexed array keys like couple_photos_0.
 */
export function resolveConditionals(
  html: string,
  data: Record<string, string | string[] | boolean | undefined | null>
): string {
  function lookup(key: string): string | string[] | boolean | undefined | null {
    const fieldKey = key.toLowerCase()
    let value = data[fieldKey] ?? data[key]

    // Support indexed array keys like couple_photos_0 / gallery_photos_2
    if (value === undefined || value === null) {
      const lastUnder = fieldKey.lastIndexOf('_')
      if (lastUnder > 0) {
        const parentKey = fieldKey.slice(0, lastUnder)
        const idx = parseInt(fieldKey.slice(lastUnder + 1), 10)
        const parentArr = data[parentKey]
        if (Array.isArray(parentArr) && !isNaN(idx)) {
          value = parentArr[idx] ?? undefined
        }
      }
    }

    return value
  }

  function hasValue(key: string): boolean {
    const value = lookup(key)
    return (
      value !== undefined &&
      value !== null &&
      value !== false &&
      value !== 'false' &&
      (Array.isArray(value) ? value.length > 0 : String(value).trim() !== '')
    )
  }

  let previous = ''
  let current = html
  let safety = 0

  while (current !== previous && safety < 40) {
    previous = current
    current = current.replace(NO_ELSE_RE, (_match, key, content) => (hasValue(key) ? content : ''))
    current = current.replace(WITH_ELSE_RE, (_match, key, ifContent, elseContent) =>
      hasValue(key) ? ifContent : elseContent
    )
    safety++
  }

  return current
}

function hasAnyField(rawData: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((k) => {
    const v = rawData[k]
    return typeof v === 'string' && v.trim() !== ''
  })
}

export interface EventVisibilityState {
  isMultiEvent: boolean
  isNikkahTemplate: boolean
  usesCeremonyPrefix: boolean
  hasAnyEventEntered: boolean
  useSampleFallbacks: boolean
  showEventsSection: boolean
  showHaldi: boolean
  showWedding: boolean
  showReception: boolean
  showNikkah: boolean
  showWalima: boolean
  showDividerAfterHaldi: boolean
  showDividerAfterWedding: boolean
  eventCount: number
  eventsLayoutClass: string
  haldiDayNum: string
  weddingDayNum: string
  receptionDayNum: string
  nikkahDayNum: string
  walimaDayNum: string
  haldiDayNumPad: string
  nikkahDayNumPad: string
  walimaDayNumPad: string
  haldiDayLabel: string
  weddingDayLabel: string
  receptionDayLabel: string
  eventsEyebrow: string
  eventsSubtitle: string
}

const SINGLE_EVENT_TITLES: Record<string, string> = {
  Haldi: 'Haldi Ceremony',
  Wedding: 'Wedding Ceremony',
  Reception: 'Reception & Dinner',
  Nikkah: 'Nikkah Ceremony',
  Walima: 'Walima (Reception)',
}

function formatEventList(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return SINGLE_EVENT_TITLES[names[0]] || names[0]
  if (names.length === 2) return `${names[0]} & ${names[1]}`
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

export function computeEventVisibility(
  templateSlug: string,
  rawData: Record<string, unknown>,
  options: { fallbackAllIfNoneEntered: boolean }
): EventVisibilityState {
  const isMultiEvent = MULTI_EVENT_TEMPLATES.has(templateSlug)
  const isNikkahTemplate = templateSlug === 'emerald-nikkah-wedding'
  const usesCeremonyPrefix = CEREMONY_PREFIX_TEMPLATES.has(templateSlug)

  const hasHaldi = hasAnyField(rawData, [
    'haldi_date',
    'haldi_time',
    'haldi_venue_name',
    'haldi_venue_address',
    'haldi_dress_code',
  ])

  const weddingFields = usesCeremonyPrefix
    ? ['wedding_ceremony_date', 'wedding_ceremony_time', 'wedding_venue_name', 'wedding_venue_address', 'wedding_muhurat_note']
    : ['wedding_date', 'wedding_time', 'wedding_venue_name', 'wedding_venue_address', 'wedding_muhurat_note']
  const hasWedding = !isNikkahTemplate && hasAnyField(rawData, weddingFields)

  const hasReception = !isNikkahTemplate && hasAnyField(rawData, [
    'reception_date',
    'reception_time',
    'reception_venue_name',
    'reception_venue_address',
    'reception_note',
  ])

  const hasNikkah = isNikkahTemplate && hasAnyField(rawData, [
    'nikkah_date',
    'nikkah_time',
    'nikkah_venue_name',
    'nikkah_venue_address',
    'nikkah_note',
  ])

  const hasWalima = isNikkahTemplate && hasAnyField(rawData, [
    'walima_date',
    'walima_time',
    'walima_venue_name',
    'walima_note',
  ])

  const hasAnyEventEntered = isNikkahTemplate
    ? hasHaldi || hasNikkah || hasWalima
    : hasHaldi || hasWedding || hasReception

  const useSampleFallbacks = options.fallbackAllIfNoneEntered && !hasAnyEventEntered

  const showHaldi = isMultiEvent && (useSampleFallbacks || hasHaldi)
  const showWedding = isMultiEvent && !isNikkahTemplate && (useSampleFallbacks || hasWedding)
  const showReception = isMultiEvent && !isNikkahTemplate && (useSampleFallbacks || hasReception)
  const showNikkah = isNikkahTemplate && (useSampleFallbacks || hasNikkah)
  const showWalima = isNikkahTemplate && (useSampleFallbacks || hasWalima)

  const activeNames: string[] = []
  let dayIdx = 0
  let haldiDay = 0
  let weddingDay = 0
  let receptionDay = 0
  let nikkahDay = 0
  let walimaDay = 0

  if (showHaldi) {
    dayIdx++
    haldiDay = dayIdx
    activeNames.push('Haldi')
  }
  if (isNikkahTemplate) {
    if (showNikkah) {
      dayIdx++
      nikkahDay = dayIdx
      activeNames.push('Nikkah')
    }
    if (showWalima) {
      dayIdx++
      walimaDay = dayIdx
      activeNames.push('Walima')
    }
  } else {
    if (showWedding) {
      dayIdx++
      weddingDay = dayIdx
      activeNames.push('Wedding')
    }
    if (showReception) {
      dayIdx++
      receptionDay = dayIdx
      activeNames.push('Reception')
    }
  }

  const eventCount = activeNames.length
  const showEventsSection = eventCount > 0
  const eventsLayoutClass = eventCount === 1 ? 'single-event' : ''

  const showDividerAfterHaldi = showHaldi && (showWedding || showReception || showNikkah || showWalima)
  const showDividerAfterWedding = showWedding && showReception

  const pad = (n: number) => (n > 0 ? `0${n}` : '')
  const usePaddedDay = templateSlug === 'destination-beach-wedding'
  const dayLabel = (n: number) => (n > 0 ? (usePaddedDay ? `Day 0${n}` : `Day ${n}`) : '')

  let eventsEyebrow = ''
  if (templateSlug === 'classic-maroon-wedding' || templateSlug === 'destination-beach-wedding') {
    eventsEyebrow =
      eventCount === 3
        ? 'Three Days, Indian Tradition'
        : eventCount === 2
        ? 'Two Days, Indian Tradition'
        : 'One Sacred Celebration'
  } else if (templateSlug === 'emerald-nikkah-wedding') {
    eventsEyebrow =
      eventCount === 3
        ? 'Three Days Of Celebration'
        : eventCount === 2
        ? 'Two Days Of Celebration'
        : 'A Blessed Celebration'
  } else if (templateSlug === 'crimson-door-wedding') {
    eventsEyebrow =
      eventCount === 3
        ? 'Three Days of Celebration'
        : eventCount === 2
        ? 'Two Days of Celebration'
        : 'One Special Celebration'
  } else if (templateSlug === 'our-wedding-story') {
    eventsEyebrow =
      eventCount === 3
        ? 'Three Days, One Celebration'
        : eventCount === 2
        ? 'Two Days, One Celebration'
        : 'One Celebration'
  } else if (templateSlug === 'royal-dark-wedding') {
    eventsEyebrow =
      eventCount === 3
        ? 'Three Days, One Story'
        : eventCount === 2
        ? 'Two Days, One Story'
        : 'One Special Day'
  }

  const joined = formatEventList(activeNames)
  let eventsSubtitle = joined
  if (templateSlug === 'classic-maroon-wedding' || templateSlug === 'emerald-nikkah-wedding') {
    eventsSubtitle = joined ? `${joined} — with love` : ''
  } else if (templateSlug === 'destination-beach-wedding') {
    eventsSubtitle = joined ? `${joined} — by the sea` : ''
  } else if (templateSlug === 'royal-dark-wedding') {
    eventsSubtitle =
      eventCount >= 2 ? 'Every function has its own colour, its own mood' : joined
  }

  return {
    isMultiEvent,
    isNikkahTemplate,
    usesCeremonyPrefix,
    hasAnyEventEntered,
    useSampleFallbacks,
    showEventsSection,
    showHaldi,
    showWedding,
    showReception,
    showNikkah,
    showWalima,
    showDividerAfterHaldi,
    showDividerAfterWedding,
    eventCount,
    eventsLayoutClass,
    haldiDayNum: haldiDay ? String(haldiDay) : '',
    weddingDayNum: weddingDay ? String(weddingDay) : '',
    receptionDayNum: receptionDay ? String(receptionDay) : '',
    nikkahDayNum: nikkahDay ? String(nikkahDay) : '',
    walimaDayNum: walimaDay ? String(walimaDay) : '',
    haldiDayNumPad: pad(haldiDay),
    nikkahDayNumPad: pad(nikkahDay),
    walimaDayNumPad: pad(walimaDay),
    haldiDayLabel: dayLabel(haldiDay),
    weddingDayLabel: dayLabel(weddingDay),
    receptionDayLabel: dayLabel(receptionDay),
    eventsEyebrow,
    eventsSubtitle,
  }
}

export interface ResolvedEventTextValues {
  haldi_date: string
  haldi_time: string
  haldi_venue_name: string
  haldi_venue_address: string
  haldi_dress_code: string
  wedding_date_display: string
  wedding_time_display: string
  wedding_venue_name: string
  wedding_venue_address: string
  wedding_muhurat_note: string
  reception_date: string
  reception_time: string
  reception_venue_name: string
  reception_venue_address: string
  reception_note: string
  nikkah_date: string
  nikkah_time: string
  nikkah_venue_name: string
  nikkah_venue_address: string
  nikkah_note: string
  walima_date: string
  walima_time: string
  walima_venue_name: string
  walima_note: string
}

/**
 * Populates dynamic event placeholders in HTML and populates conditional flags in conditionalData.
 */
export function applyEventMetadata(
  html: string,
  state: EventVisibilityState,
  values: ResolvedEventTextValues,
  conditionalData: Record<string, string | string[] | boolean | undefined | null>
): string {
  const nonEmpty = (s: string | undefined | null) => !!(s && s.trim())

  // Replace layout & label placeholders
  let out = html
    .replace(/\{\{EVENTS_EYEBROW\}\}/g, state.eventsEyebrow)
    .replace(/\{\{EVENTS_SUBTITLE\}\}/g, state.eventsSubtitle)
    .replace(/\{\{EVENTS_LAYOUT_CLASS\}\}/g, state.eventsLayoutClass)
    .replace(/\{\{HALDI_DAY_NUM\}\}/g, state.haldiDayNum)
    .replace(/\{\{WEDDING_DAY_NUM\}\}/g, state.weddingDayNum)
    .replace(/\{\{RECEPTION_DAY_NUM\}\}/g, state.receptionDayNum)
    .replace(/\{\{HALDI_DAY_NUM_PAD\}\}/g, state.haldiDayNumPad)
    .replace(/\{\{NIKKAH_DAY_NUM_PAD\}\}/g, state.nikkahDayNumPad)
    .replace(/\{\{WALIMA_DAY_NUM_PAD\}\}/g, state.walimaDayNumPad)
    .replace(/\{\{HALDI_DAY_LABEL\}\}/g, state.haldiDayLabel)
    .replace(/\{\{WEDDING_DAY_LABEL\}\}/g, state.weddingDayLabel)
    .replace(/\{\{RECEPTION_DAY_LABEL\}\}/g, state.receptionDayLabel)

  // Event visibility conditionals
  conditionalData['show_events_section'] = state.showEventsSection ? 'true' : ''
  conditionalData['show_haldi'] = state.showHaldi ? 'true' : ''
  conditionalData['show_wedding'] = state.showWedding ? 'true' : ''
  conditionalData['show_reception'] = state.showReception ? 'true' : ''
  conditionalData['show_nikkah'] = state.showNikkah ? 'true' : ''
  conditionalData['show_walima'] = state.showWalima ? 'true' : ''
  conditionalData['show_divider_after_haldi'] = state.showDividerAfterHaldi ? 'true' : ''
  conditionalData['show_divider_after_wedding'] = state.showDividerAfterWedding ? 'true' : ''

  // Sub-field presence conditionals (based on final displayed values)
  conditionalData['haldi_date'] = values.haldi_date
  conditionalData['haldi_time'] = values.haldi_time
  conditionalData['haldi_venue_name'] = values.haldi_venue_name
  conditionalData['haldi_venue_address'] = values.haldi_venue_address
  conditionalData['haldi_dress_code'] = values.haldi_dress_code
  conditionalData['haldi_date_and_time'] = nonEmpty(values.haldi_date) && nonEmpty(values.haldi_time) ? 'true' : ''
  conditionalData['haldi_date_or_time'] = nonEmpty(values.haldi_date) || nonEmpty(values.haldi_time) ? 'true' : ''
  conditionalData['haldi_venue_and_address'] = nonEmpty(values.haldi_venue_name) && nonEmpty(values.haldi_venue_address) ? 'true' : ''
  conditionalData['haldi_venue_or_address'] = nonEmpty(values.haldi_venue_name) || nonEmpty(values.haldi_venue_address) ? 'true' : ''

  conditionalData['wedding_date_display'] = values.wedding_date_display
  conditionalData['wedding_time_display'] = values.wedding_time_display
  conditionalData['wedding_venue_name'] = values.wedding_venue_name
  conditionalData['wedding_venue_address'] = values.wedding_venue_address
  conditionalData['wedding_muhurat_note'] = values.wedding_muhurat_note
  conditionalData['wedding_date_and_time'] = nonEmpty(values.wedding_date_display) && nonEmpty(values.wedding_time_display) ? 'true' : ''
  conditionalData['wedding_date_or_time'] = nonEmpty(values.wedding_date_display) || nonEmpty(values.wedding_time_display) ? 'true' : ''
  conditionalData['wedding_venue_and_address'] = nonEmpty(values.wedding_venue_name) && nonEmpty(values.wedding_venue_address) ? 'true' : ''
  conditionalData['wedding_venue_or_address'] = nonEmpty(values.wedding_venue_name) || nonEmpty(values.wedding_venue_address) ? 'true' : ''

  conditionalData['reception_date'] = values.reception_date
  conditionalData['reception_time'] = values.reception_time
  conditionalData['reception_venue_name'] = values.reception_venue_name
  conditionalData['reception_venue_address'] = values.reception_venue_address
  conditionalData['reception_note'] = values.reception_note
  conditionalData['reception_date_and_time'] = nonEmpty(values.reception_date) && nonEmpty(values.reception_time) ? 'true' : ''
  conditionalData['reception_date_or_time'] = nonEmpty(values.reception_date) || nonEmpty(values.reception_time) ? 'true' : ''
  conditionalData['reception_venue_and_address'] = nonEmpty(values.reception_venue_name) && nonEmpty(values.reception_venue_address) ? 'true' : ''
  conditionalData['reception_venue_or_address'] = nonEmpty(values.reception_venue_name) || nonEmpty(values.reception_venue_address) ? 'true' : ''
  conditionalData['crimson_reception_venue_or_address'] =
    nonEmpty(values.reception_venue_name) ||
    nonEmpty(values.reception_venue_address) ||
    nonEmpty(values.wedding_venue_name) ||
    nonEmpty(values.wedding_venue_address)
      ? 'true'
      : ''

  conditionalData['nikkah_date'] = values.nikkah_date
  conditionalData['nikkah_time'] = values.nikkah_time
  conditionalData['nikkah_venue_name'] = values.nikkah_venue_name
  conditionalData['nikkah_venue_address'] = values.nikkah_venue_address
  conditionalData['nikkah_note'] = values.nikkah_note
  conditionalData['nikkah_date_and_time'] = nonEmpty(values.nikkah_date) && nonEmpty(values.nikkah_time) ? 'true' : ''
  conditionalData['nikkah_date_or_time'] = nonEmpty(values.nikkah_date) || nonEmpty(values.nikkah_time) ? 'true' : ''
  conditionalData['nikkah_venue_or_address'] = nonEmpty(values.nikkah_venue_name) || nonEmpty(values.nikkah_venue_address) ? 'true' : ''

  conditionalData['walima_date'] = values.walima_date
  conditionalData['walima_time'] = values.walima_time
  conditionalData['walima_venue_name'] = values.walima_venue_name
  conditionalData['walima_note'] = values.walima_note
  conditionalData['walima_date_and_time'] = nonEmpty(values.walima_date) && nonEmpty(values.walima_time) ? 'true' : ''
  conditionalData['walima_date_or_time'] = nonEmpty(values.walima_date) || nonEmpty(values.walima_time) ? 'true' : ''

  return out
}
