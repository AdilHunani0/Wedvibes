// <!-- DRAFT: owner must review before publishing -->
import Link from 'next/link'

export const metadata = {
  title: 'Terms of Service | WedVibe',
  description: 'Terms of Service for using WedVibe animated digital wedding invitation services.',
  alternates: { canonical: 'https://wedvibe.in/terms' },
}

export default function TermsPage() {
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918200736691').replace(/\D/g, '')
  const whatsappUrl = `https://wa.me/${whatsappNumber}`

  return (
    <main className="min-h-screen bg-[#fcf9f5] py-20 px-6 sm:px-12 relative">
      <div
        hidden
        dangerouslySetInnerHTML={{ __html: '<!-- DRAFT: owner must review before publishing -->' }}
      />
      <div className="absolute top-0 right-0 w-full h-96 bg-gradient-to-b from-[#f2e6d9]/30 to-transparent pointer-events-none" />

      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-16 space-y-4">
          <span className="text-[#a0522d] tracking-[0.2em] text-xs font-semibold uppercase">Legal</span>
          <h1 className="font-playfair text-4xl md:text-5xl lg:text-6xl text-[#2a1810] font-extrabold tracking-tight">
            Terms of Service
          </h1>
          <div className="w-24 h-px bg-gradient-to-r from-transparent via-[#c9a96e] to-transparent mx-auto mt-6" />
          <p className="text-[#6b3d2a] text-sm pt-4">Last updated: December 22, 2026</p>
        </div>

        <div className="bg-white/80 backdrop-blur-sm p-8 md:p-12 rounded-3xl shadow-lg border border-[#e8c97e]/30 space-y-10">
          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">1. Using WedVibe</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              By accessing or purchasing from WedVibe (wedvibe.in), you agree to these Terms of Service. WedVibe provides customisable animated digital invitation cards that you can preview online, purchase, and share via a web link.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">2. Orders, Pricing, and Validity</h2>
            <ul className="list-disc pl-5 space-y-2 text-[#6b3d2a]">
              <li>All prices are listed in Indian Rupees (INR) and processed securely through Razorpay.</li>
              <li>Basic plan cards remain active and shareable for 30 days from purchase.</li>
              <li>Premium plan cards remain active and shareable for 365 days from purchase.</li>
              <li>Planner credit packs do not expire and can be used across eligible templates in your planner account.</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">3. Edits After Purchase</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Minor text, date, venue, or photo edits within 48 hours of purchase are free. You can also update your card details from your dashboard within the active edit window.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">4. Your Content and Photos</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              You are responsible for the names, event details, music links, and photos you upload or enter. Please make sure you have the right to use any photos or media you upload. You must not upload unlawful, offensive, or infringing content.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">5. Intellectual Property</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              All card designs, animations, code, and templates belong to WedVibe. Purchasing a card gives you a personal licence to share the generated invitation link with your guests for your event, not to resell or redistribute the underlying template source code.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">6. Refunds</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Please review our{' '}
              <Link href="/refund-policy" className="text-[#a0522d] font-semibold hover:underline">
                Refund &amp; Cancellation Policy
              </Link>{' '}
              for details on duplicate payments, technical faults, and cancellations.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">7. Contact</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Questions about these terms? Reach us on{' '}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#a0522d] font-semibold hover:underline"
              >
                WhatsApp (+91 8200736691)
              </a>{' '}
              or email{' '}
              <a href="mailto:support@wedvibe.in" className="text-[#a0522d] font-semibold hover:underline">
                support@wedvibe.in
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
