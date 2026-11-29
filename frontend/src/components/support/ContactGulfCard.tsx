'use client';

import { useLocale } from 'use-intl';
import { Mail, MessageCircle, Phone } from 'lucide-react';

const PHONE_DISPLAY = '+965 6776 6846';
const PHONE_TEL = '+96567766846';
const WHATSAPP_NUMBER = '96567766846';
const EMAIL = 'gulfteccctv@gmail.com';
const WEBSITE = 'https://gulfcctv.com/';

/** Support contact card. Replaces the old online ticket form: GULF POS is local-first and sends nothing to a vendor cloud. */
export function ContactGulfCard() {
  const ar = useLocale().startsWith('ar');
  const rowClass =
    'flex min-h-12 items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-foreground hover:bg-accent';
  return (
    <div className="space-y-4" data-testid="contact-gulf-card">
      <div className="flex items-center gap-3">
        <img
          src={ar ? '/gulfcctv-logo-ar.png' : '/gulfcctv-logo.png'}
          alt="GULF CCTV"
          className="gulf-company-logo w-36"
        />
        <span dir="ltr" className="font-extrabold text-foreground">
          GULF POS
        </span>
      </div>
      <div className="gulf-panel space-y-3 p-6">
        <h2 className="text-lg font-bold text-foreground">
          {ar ? 'تواصل مع جلف للكاميرات' : 'Contact GULF CCTV'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {ar
            ? 'للدعم الفني أو الاستفسار أو طلب مفتاح ترخيص، تواصل معنا مباشرة. لا يتم إرسال أي بيانات من البرنامج.'
            : 'For support, questions or a licence key, contact us directly. The program does not send any data.'}
        </p>
        <a className={rowClass} href={`tel:${PHONE_TEL}`}>
          <Phone className="size-5 text-brand" />
          <span dir="ltr">{PHONE_DISPLAY}</span>
        </a>
        <a
          className={rowClass}
          href={`https://wa.me/${WHATSAPP_NUMBER}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle className="size-5 text-brand" />
          <span>{ar ? 'واتساب' : 'WhatsApp'}</span>
          <span dir="ltr" className="text-muted-foreground">
            {PHONE_DISPLAY}
          </span>
        </a>
        <a className={rowClass} href={`mailto:${EMAIL}`}>
          <Mail className="size-5 text-brand" />
          <span dir="ltr">{EMAIL}</span>
        </a>
        <a
          className="inline-flex text-sm text-brand hover:underline"
          href={WEBSITE}
          target="_blank"
          rel="noopener noreferrer"
        >
          gulfcctv.com
        </a>
      </div>
    </div>
  );
}
