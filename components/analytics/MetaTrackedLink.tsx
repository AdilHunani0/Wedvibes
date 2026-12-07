'use client'

import React from 'react'
import { trackMetaPixelAndCapi } from '@/lib/meta-pixel'

interface MetaTrackedLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  eventName?: 'Lead'
  leadLabel: string
  children: React.ReactNode
}

export function MetaTrackedLink({
  eventName = 'Lead',
  leadLabel,
  onClick,
  children,
  ...props
}: MetaTrackedLinkProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    trackMetaPixelAndCapi({
      eventName,
      customData: {
        content_name: leadLabel,
        content_category: 'contact',
      },
    })
    onClick?.(e)
  }

  return (
    <a {...props} onClick={handleClick}>
      {children}
    </a>
  )
}
