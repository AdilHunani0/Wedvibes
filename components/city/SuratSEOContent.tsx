import Link from 'next/link'

const SURAT_FAQS = [
  {
    q: 'How much does a digital wedding invitation cost in Surat?',
    a: 'WedVibe animated invitations cost ₹499.',
  },
  {
    q: 'Can I get the card in Gujarati?',
    a: 'Yes, you can enter your wedding details in Gujarati or English.',
  },
  {
    q: 'How long does it take?',
    a: 'Most cards are ready within minutes of completing the form.',
  },
  {
    q: 'How do I send it to guests?',
    a: 'Share the link or video on WhatsApp, including family groups and broadcast lists.',
  },
  {
    q: 'Can I preview before paying?',
    a: 'Yes, you can preview templates before you order. Message us on WhatsApp and we can also show a preview with your names.',
  },
]

const ORDER_STEPS = [
  'Choose a template',
  'Enter names, date, venue and function details',
  'Pay securely with Razorpay',
  'Share on WhatsApp with family and friends',
]

export function SuratSEOContent() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: SURAT_FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  }

  return (
    <section className="bg-white py-20 px-4 sm:px-6 lg:px-8 border-t border-[#e8c97e]/20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c'),
        }}
      />
      <div className="max-w-3xl mx-auto space-y-10">
        <div className="space-y-4">
          <h2 className="font-playfair text-3xl sm:text-4xl font-bold text-[#2a1810] leading-tight">
            Wedding Invitations in Surat, Made for WhatsApp
          </h2>
          <p className="text-[#6b3d2a] text-base sm:text-lg leading-relaxed">
            Surat families usually share wedding news in WhatsApp groups first: family groups,
            society groups, business groups and friends. A printed card takes days to design and
            print, and then it still has to reach relatives in other cities and abroad. Browse our{' '}
            <Link
              href="/templates"
              className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]"
            >
              templates
            </Link>{' '}
            — a WedVibe animated invitation is ready in minutes and goes to everyone with one tap.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="font-playfair text-2xl sm:text-3xl font-bold text-[#2a1810]">
            Gujarati and English Wedding Invitation Cards
          </h3>
          <p className="text-[#6b3d2a] text-base sm:text-lg leading-relaxed">
            Many Surat weddings need the invitation in Gujarati, English or both. You can add your
            names, the date, the venue and the ceremony details in the language your family prefers.
            Include every function in one card: mehendi, haldi, garba or sangeet night, lagna and
            reception.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="font-playfair text-2xl sm:text-3xl font-bold text-[#2a1810]">
            Designs for Every Surat Wedding Style
          </h3>
          <p className="text-[#6b3d2a] text-base sm:text-lg leading-relaxed">
            Whether it is a Patel, Jain, Marwari or Muslim wedding, or a mix of traditions, choose a
            template that fits the celebration: royal and dark, soft floral, or clean and modern.
            Browse the{' '}
            <Link
              href="/templates"
              className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]"
            >
              templates
            </Link>{' '}
            and preview them before you pay.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="font-playfair text-2xl sm:text-3xl font-bold text-[#2a1810]">
            Printed Card vs Digital Card in Surat
          </h3>
          <p className="text-[#6b3d2a] text-base sm:text-lg leading-relaxed">
            A printed wedding card in Surat can cost thousands of rupees for a full set and take one
            to two weeks, plus courier costs for outstation guests. A WedVibe digital card costs ₹499
            for any number of guests. Many families still print a small number for elders and send
            the animated card to everyone else on WhatsApp.
          </p>
        </div>

        <div className="space-y-5">
          <h3 className="font-playfair text-2xl sm:text-3xl font-bold text-[#2a1810]">
            How to Order Your Surat Wedding Card
          </h3>
          <ol className="space-y-3 pl-0 list-none">
            {ORDER_STEPS.map((step, idx) => (
              <li
                key={step}
                className="flex items-start gap-4 p-4 rounded-xl bg-[#fdf8f4] border border-[#e8c97e]/35 shadow-sm"
              >
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6b1d2f] to-[#4a101f] text-gold-light font-bold text-sm flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-sm sm:text-base text-[#6b3d2a] leading-relaxed pt-1">
                  {step}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-[#6b3d2a] text-base sm:text-lg leading-relaxed">
            Need a small change after you order? Message us on WhatsApp and we will help. See{' '}
            <Link
              href="/how-it-works"
              className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]"
            >
              how it works
            </Link>{' '}
            step by step, or read our guide on{' '}
            <Link
              href="/blog/how-to-send-wedding-invitation-on-whatsapp"
              className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]"
            >
              how to send a wedding invitation on WhatsApp
            </Link>
            .
          </p>
        </div>

        <div className="space-y-5">
          <h3 className="font-playfair text-2xl sm:text-3xl font-bold text-[#2a1810]">
            Surat Wedding Invitation FAQs
          </h3>
          <div className="space-y-4">
            {SURAT_FAQS.map((item) => (
              <div
                key={item.q}
                className="p-5 rounded-xl bg-[#fdf8f4] border border-[#e8c97e]/35 space-y-2"
              >
                <p className="font-semibold text-[#2a1810] text-base sm:text-lg">
                  Q: {item.q}
                </p>
                <p className="text-[#6b3d2a] text-sm sm:text-base leading-relaxed">
                  A: {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Button */}
        <div className="pt-2">
          <Link
            href="/templates"
            className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full bg-gradient-to-r from-[#6b1d2f] to-[#4a101f] text-gold-light font-semibold text-base hover:shadow-luxury-hover transition-all duration-300 hover:-translate-y-0.5 shadow-luxury border border-maroon/50"
          >
            Create Your Surat Wedding Card
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* Internal links */}
        <div className="flex flex-wrap gap-4 pt-6 border-t border-[#e8c97e]/20 text-sm">
          <Link href="/templates" className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]">
            Browse all animated templates
          </Link>
          <Link href="/pricing" className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]">
            View full pricing
          </Link>
          <Link href="/how-it-works" className="text-[#a0522d] underline underline-offset-4 hover:text-[#7a3a20]">
            How does WedVibe work?
          </Link>
        </div>
      </div>
    </section>
  )
}
