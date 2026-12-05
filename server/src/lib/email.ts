/**
 * Transactional email through Resend's HTTP API (free plan: 3,000 emails a month, 100 a day).
 * Set RESEND_API_KEY to turn it on; without it emails are only logged, so local dev and tests send nothing.
 * EMAIL_FROM must use a domain verified in Resend. Until one is, Resend only delivers
 * from onboarding@resend.dev to the Resend account owner's own address.
 */
type Lang = 'ar' | 'en';
export interface Recipient { email?: string | null; name: string; language: string }

const APP_URL = () => (process.env.APP_URL || 'https://goodie-jo.vercel.app').replace(/\/$/, '');
const FROM = () => process.env.EMAIL_FROM || 'Goodie <onboarding@resend.dev>';

/** Sent emails, kept in memory for tests. */
export const outbox: { to: string; subject: string; html: string; kind: string }[] = [];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function layout(lang: Lang, title: string, paragraphs: string[], cta?: { label: string; path: string }, note?: string | null) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const align = lang === 'ar' ? 'right' : 'left';
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#2b2b2b">${p}</p>`).join('');
  const noteHtml = note ? `<div style="margin:0 0 18px;padding:14px 16px;border-radius:12px;background:#fdecec;color:#2b2b2b;font-size:15px;line-height:1.6;white-space:pre-line">${esc(note)}</div>` : '';
  const button = cta ? `<a href="${APP_URL()}${cta.path}" style="display:inline-block;padding:14px 24px;border-radius:14px;background:#5b2a86;color:#fff;font-weight:bold;text-decoration:none;font-size:16px">${cta.label}</a>` : '';
  return `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#fbf7f1;font-family:Tahoma,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:28px 20px;text-align:${align}" dir="${dir}">
<p style="margin:0 0 20px;font-size:24px;font-weight:900;color:#5b2a86">goodie <span style="color:#e8792b;font-size:18px">قوتي</span></p>
<div style="background:#fff;border-radius:18px;padding:24px">
<h1 style="margin:0 0 16px;font-size:21px;color:#1f1f1f">${title}</h1>${body}${noteHtml}${button}</div>
<p style="margin:18px 0 0;font-size:12px;color:#888">${lang === 'ar' ? 'وصلك هذا البريد لأنك سجّلت في قوتي.' : 'You received this email because you signed up for Goodie.'}</p>
</div></body></html>`;
}

type Extra = { shop?: string; note?: string | null; code?: string };
type Kind = 'verifyCode' | 'welcomeCustomer' | 'welcomeBusiness' | 'applicationReceived' | 'approved' | 'rejected' | 'suspended' | 'reactivated';

function build(kind: Kind, lang: Lang, name: string, extra: Extra) {
  const n = esc(name); const shop = esc(extra.shop ?? '');
  const ar = lang === 'ar';
  switch (kind) {
    case 'verifyCode': {
      const code = `<span dir="ltr" style="display:inline-block;margin:4px 0 8px;padding:12px 20px;border-radius:12px;background:#f3ecfa;color:#5b2a86;font-size:30px;font-weight:900;letter-spacing:8px">${esc(extra.code ?? '')}</span>`;
      return {
        subject: ar ? `رمز تأكيد قوتي: ${extra.code}` : `Your Goodie code: ${extra.code}`,
        html: layout(lang, ar ? 'أكّد بريدك الإلكتروني' : 'Confirm your email', ar
          ? [`أهلاً ${n}، أدخل هذا الرمز في قوتي لتأكيد بريدك:`, code, 'الرمز صالح لمدة 15 دقيقة. إذا لم تطلبه، تجاهل هذا البريد.']
          : [`Hi ${n}, enter this code in Goodie to confirm your email:`, code, "The code works for 15 minutes. If you didn't ask for it, you can ignore this email."]),
      };
    }
    case 'welcomeCustomer': return {
      subject: ar ? 'أهلاً بك في قوتي!' : 'Welcome to Goodie!',
      html: layout(lang, ar ? `أهلاً ${n}!` : `Welcome, ${n}!`, ar
        ? ['شكراً لانضمامك إلى قوتي. كل يوم تعرض مخابز ومطاعم عمّان طعامها الطازج المتبقي في «أكياس مفاجئة» بنصف السعر أو أقل.', 'احجز كيسك، وادفع عند الاستلام، وأنقذ الطعام من الهدر.']
        : ["Thanks for joining Goodie. Every day, Amman's bakeries and restaurants offer their fresh leftover food in Surprise Bags at half price or less.", 'Reserve a bag, pay at pickup, and help stop good food going to waste.'],
        { label: ar ? 'اكتشف الأكياس' : 'Find bags near you', path: '/explore' }),
    };
    case 'welcomeBusiness': return {
      subject: ar ? 'أهلاً بك في قوتي، خطوة أخيرة لمحلك' : 'Welcome to Goodie: one more step for your shop',
      html: layout(lang, ar ? `أهلاً ${n}!` : `Welcome, ${n}!`, ar
        ? ['تم إنشاء حسابك. الخطوة التالية: أرسل تفاصيل محلك (النوع، الاسم، العنوان وموقعه على الخريطة) لنراجعها.', 'يستغرق ذلك بضع دقائق فقط.']
        : ['Your account is ready. Next step: send us your shop details (type, name, address and map location) so we can review them.', 'It only takes a few minutes.'],
        { label: ar ? 'أكمل تفاصيل المحل' : 'Finish your shop details', path: '/vendor' }),
    };
    case 'applicationReceived': return {
      subject: ar ? `وصلنا طلب ${extra.shop}` : `We received ${extra.shop}'s application`,
      html: layout(lang, ar ? 'وصلنا طلبك' : 'We received your application', ar
        ? [`شكراً ${n}! وصلنا طلب <b>${shop}</b> للانضمام إلى قوتي.`, 'نراجع الطلبات عادة خلال يوم عمل واحد، وسنرسل لك بريداً فور اعتماد محلك.']
        : [`Thanks ${n}! We received <b>${shop}</b>'s application to join Goodie.`, "We usually review applications within one working day. We'll email you as soon as your shop is approved."],
        { label: ar ? 'تابع حالة الطلب' : 'Check your application', path: '/vendor' }),
    };
    case 'approved': return {
      subject: ar ? `تم اعتماد ${extra.shop} على قوتي 🎉` : `${extra.shop} is approved on Goodie 🎉`,
      html: layout(lang, ar ? 'مبروك! تم اعتماد محلك' : 'Congratulations, your shop is approved!', ar
        ? [`أهلاً ${n}، تم اعتماد <b>${shop}</b> وأصبح ظاهراً للزبائن على قوتي.`, 'انشر أول كيس مفاجئ الآن، يكفي ضغطة واحدة على «انشر الفائض الآن».', 'عندما يحجز زبون، سيعطيك رمزاً من 4 أرقام عند الاستلام. أدخله في صفحة «الاستلام».']
        : [`Hi ${n}, <b>${shop}</b> is approved and customers can now find it on Goodie.`, 'Post your first Surprise Bag now. One tap on "Post surplus now" is enough.', 'When a customer reserves, they show you a 4-digit code at pickup. Enter it on the Pickups screen.'],
        { label: ar ? 'انشر أول كيس' : 'Post your first bag', path: '/vendor' }),
    };
    case 'reactivated': return {
      subject: ar ? `أُعيد تفعيل ${extra.shop} على قوتي` : `${extra.shop} is active again on Goodie`,
      html: layout(lang, ar ? 'أُعيد تفعيل محلك' : 'Your shop is active again', ar
        ? [`أهلاً ${n}، أُعيد تفعيل <b>${shop}</b> وأصبح ظاهراً للزبائن مرة أخرى.`]
        : [`Hi ${n}, <b>${shop}</b> is active again and visible to customers.`],
        { label: ar ? 'افتح قوتي' : 'Open Goodie', path: '/vendor' }),
    };
    case 'rejected': return {
      subject: ar ? `طلب ${extra.shop} بحاجة لبعض التعديلات` : `${extra.shop}'s application needs a few changes`,
      html: layout(lang, ar ? 'طلبك بحاجة لبعض التعديلات' : 'Your application needs a few changes', ar
        ? [`أهلاً ${n}، راجعنا طلب <b>${shop}</b> ونحتاج منك تعديل بعض التفاصيل:`]
        : [`Hi ${n}, we reviewed <b>${shop}</b>'s application and need you to fix a few details:`],
        { label: ar ? 'عدّل وأرسل مرة أخرى' : 'Fix and send again', path: '/vendor' }, extra.note),
    };
    case 'suspended': return {
      subject: ar ? `تم إيقاف ${extra.shop} على قوتي` : `${extra.shop} has been suspended on Goodie`,
      html: layout(lang, ar ? 'تم إيقاف محلك مؤقتاً' : 'Your shop has been suspended', ar
        ? [`أهلاً ${n}، تم إيقاف <b>${shop}</b> ولن تظهر أكياسه للزبائن حالياً.`, extra.note ? 'السبب:' : 'تواصل مع فريق قوتي لمعرفة التفاصيل وإعادة التفعيل.']
        : [`Hi ${n}, <b>${shop}</b> has been suspended and its bags are hidden from customers for now.`, extra.note ? 'The reason:' : 'Please contact the Goodie team to find out more and get reactivated.'],
        undefined, extra.note),
    };
  }
}

/** Send one email. Never throws: a failed email must not fail the sign-up or the approval. */
export async function sendEmail(kind: Kind, to: Recipient, extra: Extra = {}) {
  if (!to.email) return false;
  const lang: Lang = to.language === 'en' ? 'en' : 'ar';
  const { subject, html } = build(kind, lang, to.name, extra);
  outbox.push({ to: to.email, subject, html, kind });
  if (outbox.length > 50) outbox.shift();
  const key = process.env.RESEND_API_KEY;
  if (!key) { if (process.env.NODE_ENV !== 'test') console.log(`[email:${kind}] (RESEND_API_KEY not set, not sent) → ${to.email}: ${subject}`); return false; }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM(), to: [to.email], subject, html, ...(process.env.EMAIL_REPLY_TO && { reply_to: process.env.EMAIL_REPLY_TO }) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) { console.error(`[email:${kind}] Resend ${res.status}: ${(await res.text()).slice(0, 300)}`); return false; }
    return true;
  } catch (e) {
    console.error(`[email:${kind}] failed`, e);
    return false;
  }
}

/** The shop's name in the owner's language. */
export const shopNameFor = (v: { businessName: string; businessNameAr: string | null }, lang: string) =>
  lang === 'ar' && v.businessNameAr ? v.businessNameAr : v.businessName;
