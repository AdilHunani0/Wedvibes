'use client'

import { useEffect, useRef } from 'react'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import {
  META_PIXEL_ID,
  isExcludedMetaPath,
  trackMetaPixelAndCapi,
} from '@/lib/meta-pixel'

function ensureFbqInitialized(pixelId: string): void {
  if (typeof window === 'undefined' || !pixelId) return

  if (!window.fbq) {
    type FbqFn = ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void
      queue: unknown[][]
      push: FbqFn
      loaded: boolean
      version: string
    }

    const fbqStub: FbqFn = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args)
      } else {
        fbqStub.queue.push(args)
      }
    } as FbqFn

    fbqStub.push = fbqStub
    fbqStub.loaded = true
    fbqStub.version = '2.0'
    fbqStub.queue = []

    window.fbq = fbqStub
    if (!window._fbq) {
      window._fbq = fbqStub
    }
  }

  if (typeof window.fbq === 'function') {
    window.fbq('init', pixelId)
  }
}

export function MetaPixel() {
  const pathname = usePathname()
  const isExcluded = isExcludedMetaPath(pathname)
  const initializedRef = useRef(false)
  const lastTrackedPathRef = useRef<string | null>(null)

  useEffect(() => {
    if (!META_PIXEL_ID || isExcluded || !pathname) return

    if (!initializedRef.current) {
      ensureFbqInitialized(META_PIXEL_ID)
      initializedRef.current = true
    }

    if (lastTrackedPathRef.current === pathname) return
    lastTrackedPathRef.current = pathname

    trackMetaPixelAndCapi({ eventName: 'PageView' })
  }, [pathname, isExcluded])

  if (!META_PIXEL_ID || isExcluded) {
    return null
  }

  return (
    <>
      <Script
        id="meta-pixel-sdk"
        src="https://connect.facebook.net/en_US/fbevents.js"
        strategy="afterInteractive"
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  )
}
