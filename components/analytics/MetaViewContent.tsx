'use client'

import { useEffect, useRef } from 'react'
import { buildTemplateMetaParams, trackMetaPixelAndCapi } from '@/lib/meta-pixel'

interface MetaViewContentProps {
  templateId: string
  templateName: string
  category: string
  priceInPaise: number
}

export function MetaViewContent({
  templateId,
  templateName,
  category,
  priceInPaise,
}: MetaViewContentProps) {
  const trackedRef = useRef<string | null>(null)

  useEffect(() => {
    if (trackedRef.current === templateId) return
    trackedRef.current = templateId

    trackMetaPixelAndCapi({
      eventName: 'ViewContent',
      customData: buildTemplateMetaParams({
        id: templateId,
        name: templateName,
        category,
        priceInPaise,
      }),
    })
  }, [templateId, templateName, category, priceInPaise])

  return null
}
