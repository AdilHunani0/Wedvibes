// <!-- DRAFT: owner must review before publishing -->
export const metadata = {
  title: 'Refund & Cancellation Policy | WedVibe',
  description:
    'Refund and cancellation policy for WedVibe digital wedding invitations, duplicate payments, and free minor edits.',
  alternates: { canonical: 'https://wedvibe.in/refund-policy' },
}

export default function RefundPolicyPage() {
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
            Refund &amp; Cancellation Policy
          </h1>
          <div className="w-24 h-px bg-gradient-to-r from-transparent via-[#c9a96e] to-transparent mx-auto mt-6" />
          <p className="text-[#6b3d2a] text-sm pt-4">Last updated: December 22, 2026</p>
        </div>

        <div className="bg-white/80 backdrop-blur-sm p-8 md:p-12 rounded-3xl shadow-lg border border-[#e8c97e]/30 space-y-10">
          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">1. Duplicate or Accidental Payments</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Duplicate or accidental payments are refunded in full to the original payment method within 5–7 working days. Please contact us with your payment reference or order details so we can process it right away.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">2. Free Minor Edits Within 48 Hours</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Minor edits within 48 hours of purchase are free. If you notice a spelling mistake, date or time update, or venue change, you can update your details from your dashboard or reach out to us on WhatsApp and we will help you fix it at no extra charge.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">3. Delivered Cards &amp; Technical Faults</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              Once a card is delivered and shared, payments are non-refundable except for technical faults. If your card fails to generate or has a technical issue that our team cannot resolve promptly, we will issue a full refund to your original payment method.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-playfair text-2xl text-[#2a1810] font-bold">4. Contact Us for Refunds or Support</h2>
            <p className="text-[#6b3d2a] leading-relaxed">
              For any refund request or help with an order, message us on WhatsApp at{' '}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#a0522d] font-semibold hover:underline"
              >
                +91 8200736691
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
