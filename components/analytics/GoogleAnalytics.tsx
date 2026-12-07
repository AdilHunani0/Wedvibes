'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { isExcludedMetaPath } from '@/lib/meta-pixel'

const GA_MEASUREMENT_ID = 'G-GZQS5W9411'

export function GoogleAnalytics() {
  const pathname = usePathname()

  if (isExcludedMetaPath(pathname)) {
    return null
  }

  return (
    <>
      <Script
        id="google-analytics-gtag"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics-config" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}');
        `}
      </Script>
    </>
  )
}
