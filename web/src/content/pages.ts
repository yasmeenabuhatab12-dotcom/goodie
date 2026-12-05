/**
 * Text for the information pages (How it works, Partners, FAQ, Terms, Privacy).
 * Kept here rather than in the i18n JSON files so it's easy to edit as prose.
 *
 * NOTE: The Terms and Privacy texts are a plain-language starting point, not legal advice.
 * Have them reviewed by a lawyer in Jordan before launch.
 */
export type Lang = 'ar' | 'en';
type Section = { h: string; p?: string; list?: string[] };
export interface InfoPage { title: string; intro?: string; sections: Section[]; updated?: string }

/** Public contact email shown on info pages. Empty = hidden. TODO: set a real address before launch. */
export const CONTACT_EMAIL: string = '';
/** WhatsApp number shop owners can message about their application, e.g. '+962790000000'. Empty = hidden. */
export const SUPPORT_WHATSAPP: string = '';

export const HOW: Record<Lang, { title: string; intro: string; steps: { t: string; d: string }[]; why: { t: string; d: string }[] }> = {
  ar: {
    title: 'كيف يعمل قوتي؟',
    intro: 'كل يوم تبقى في مخابز ومطاعم عمّان كميات من الطعام الطازج الجيد. قوتي يجمعه في «أكياس مفاجئة» بنصف السعر أو أقل، لتوفّر أنت وننقذ الطعام من الهدر.',
    steps: [
      { t: 'اكتشف', d: 'تصفّح أكياس المحلات القريبة منك على القائمة أو الخريطة.' },
      { t: 'احجز', d: 'احجز كيسك في ثوانٍ وادفع نقداً عند الاستلام.' },
      { t: 'استلم', d: 'اذهب للمحل في موعد الاستلام وأظهر الرمز أو QR.' },
      { t: 'استمتع', d: 'طعام لذيذ بسعر أقل، وأقل هدراً لعمّان.' },
    ],
    why: [
      { t: 'وفّر حتى ٧٠٪', d: 'نفس الطعام الطازج بجزء من سعره الأصلي.' },
      { t: 'ادعم محلات حيّك', d: 'المخابز والمطاعم المحلية تبيع بدلاً من أن ترمي.' },
      { t: 'أنقذ الكوكب', d: 'كل كيس يُنقذ يقلّل الانبعاثات الناتجة عن هدر الطعام.' },
    ],
  },
  en: {
    title: 'How Goodie works',
    intro: "Every day, Amman's bakeries and restaurants have good, fresh food left over. Goodie packs it into Surprise Bags at half price or less — you save money, and good food doesn't go to waste.",
    steps: [
      { t: 'Discover', d: 'Browse bags from shops near you, in a list or on the map.' },
      { t: 'Reserve', d: 'Reserve in seconds and pay cash when you collect.' },
      { t: 'Collect', d: 'Visit the shop during the pickup window and show your code or QR.' },
      { t: 'Enjoy', d: 'Great food for less — and less waste in Amman.' },
    ],
    why: [
      { t: 'Save up to 70%', d: 'The same fresh food for a fraction of the price.' },
      { t: 'Support local shops', d: 'Neighbourhood bakeries and restaurants sell instead of throwing away.' },
      { t: 'Help the planet', d: 'Every rescued bag cuts the emissions caused by food waste.' },
    ],
  },
};

export const PARTNERS: Record<Lang, { title: string; intro: string; benefits: { t: string; d: string }[]; steps: string[]; cta: string; note: string }> = {
  ar: {
    title: 'انضم إلى قوتي كشريك',
    intro: 'حوّل فائض اليوم إلى دخل إضافي وزبائن جدد — بدون أي تكلفة للانضمام.',
    benefits: [
      { t: 'دخل من الفائض', d: 'بِع ما كان سيُرمى بدلاً من خسارته.' },
      { t: 'زبائن جدد', d: 'آلاف الطلاب والعائلات في عمّان يبحثون عن عروض قريبة.' },
      { t: 'أسرع من ٣٠ ثانية', d: 'زر «أضف فائضاً الآن» ينشر الكيس بضغطة واحدة.' },
      { t: 'سمعة خضراء', d: 'أظهر لزبائنك أنك تهتم بتقليل الهدر.' },
    ],
    steps: ['سجّل محلك في دقيقتين', 'نراجع طلبك خلال يوم عمل', 'انشر أول كيس واستقبل الحجوزات', 'سلّم الكيس بإدخال رمز الزبون'],
    cta: 'سجّل محلك الآن',
    note: 'الانضمام مجاني خلال المرحلة التجريبية.',
  },
  en: {
    title: 'Partner with Goodie',
    intro: "Turn today's surplus into extra income and new customers — free to join.",
    benefits: [
      { t: 'Earn from surplus', d: 'Sell what would have been thrown away instead of writing it off.' },
      { t: 'New customers', d: "Thousands of Amman's students and families look for deals nearby." },
      { t: 'Under 30 seconds', d: 'The "Post surplus now" button lists a bag in one tap.' },
      { t: 'A green reputation', d: 'Show your customers you care about cutting waste.' },
    ],
    steps: ['Register your shop in two minutes', 'We review it within one working day', 'Post your first bag and get reservations', 'Hand over the bag by entering the customer’s code'],
    cta: 'Register your shop',
    note: 'Joining is free during the pilot.',
  },
};

export const FAQ: Record<Lang, { title: string; items: { q: string; a: string }[] }> = {
  ar: {
    title: 'الأسئلة الشائعة',
    items: [
      { q: 'ماذا يوجد في الكيس المفاجئ؟', a: 'يعتمد على ما تبقى في المحل ذلك اليوم، لذلك هو مفاجأة! يكتب كل محل ما يحتويه الكيس عادةً، ومسببات الحساسية المحتملة.' },
      { q: 'هل الطعام آمن؟', a: 'نعم. هو طعام صالح تماماً لكنه لم يُبع في نفس اليوم أو يقترب من تاريخ «يُفضّل استهلاكه قبل». المحلات مسؤولة عن سلامة طعامها.' },
      { q: 'كيف أدفع؟', a: 'حالياً الدفع نقداً عند الاستلام. الدفع بالبطاقة قادم قريباً.' },
      { q: 'هل يمكنني إلغاء الحجز؟', a: 'نعم، حتى ساعتين قبل بداية موعد الاستلام، من صفحة الطلب.' },
      { q: 'ماذا لو لم أستطع الحضور؟', a: 'ألغِ الحجز مبكراً ليستفيد غيرك من الكيس. عدم الحضور المتكرر قد يؤثر على حسابك.' },
      { q: 'لدي حساسية من بعض الأطعمة', a: 'راجع قسم «قد يحتوي على» في صفحة الكيس، وتواصل مع المحل إن كان لديك أي شك.' },
      { q: 'أملك محلاً، كيف أنضم؟', a: 'سجّل حساباً كصاحب محل، أكمل بيانات محلك، وسنراجع طلبك خلال يوم عمل واحد.' },
    ],
  },
  en: {
    title: 'Frequently asked questions',
    items: [
      { q: "What's in a Surprise Bag?", a: "It depends on what the shop has left that day — that's the surprise! Each shop describes what a bag usually contains and lists possible allergens." },
      { q: 'Is the food safe?', a: "Yes. It's perfectly good food that didn't sell that day or is close to its best-before date. Shops are responsible for the safety of their food." },
      { q: 'How do I pay?', a: 'For now, you pay cash when you collect. Card payment is coming soon.' },
      { q: 'Can I cancel?', a: 'Yes — up to 2 hours before the pickup window starts, from your order page.' },
      { q: "What if I can't make it?", a: 'Please cancel early so someone else can rescue the bag. Repeated no-shows may affect your account.' },
      { q: 'I have food allergies', a: 'Check the "May contain" section on the bag page, and ask the shop if you are unsure.' },
      { q: 'I own a shop — how do I join?', a: "Sign up as a shop owner, complete your shop profile, and we'll review it within one working day." },
    ],
  },
};

export const TERMS: Record<Lang, InfoPage> = {
  ar: {
    title: 'شروط الاستخدام', updated: 'آخر تحديث: نوفمبر ٢٠٢٦ (مسودة)',
    intro: 'باستخدامك قوتي فإنك توافق على هذه الشروط. يرجى قراءتها بعناية.',
    sections: [
      { h: 'الخدمة', p: 'قوتي منصة تربط الزبائن بمحلات طعام في عمّان تبيع فائضها بأسعار مخفّضة. قوتي ليس بائع الطعام؛ البيع يتم بين الزبون والمحل.' },
      { h: 'الحساب', p: 'يجب أن تكون معلوماتك صحيحة، وأنت مسؤول عن الحفاظ على سرية كلمة المرور.' },
      { h: 'الحجز والاستلام', list: ['الحجز يضمن لك كيساً واحداً أو أكثر حسب اختيارك.', 'يجب الاستلام خلال موعد الاستلام المحدد.', 'يُغلق الحجز قبل نهاية موعد الاستلام بـ٣٠ دقيقة.', 'يمكن الإلغاء حتى ساعتين قبل بداية موعد الاستلام.'] },
      { h: 'الدفع', p: 'تُعرض الأسعار بالدينار الأردني. يتم الدفع حالياً نقداً للمحل عند الاستلام.' },
      { h: 'المحلات الشريكة', p: 'المحل مسؤول عن جودة الطعام وسلامته ودقة وصفه ومسببات الحساسية. يحق لقوتي مراجعة المحلات وإيقافها عند مخالفة هذه الشروط.' },
      { h: 'السلوك', p: 'يُمنع إساءة استخدام المنصة، بما في ذلك الحجوزات الوهمية المتكررة أو الإساءة للمحلات أو الزبائن.' },
      { h: 'المسؤولية', p: 'تُقدَّم الخدمة «كما هي». في حدود ما يسمح به القانون، لا يتحمل قوتي مسؤولية الأضرار غير المباشرة.' },
      { h: 'القانون المطبّق', p: 'تخضع هذه الشروط لقوانين المملكة الأردنية الهاشمية.' },
    ],
  },
  en: {
    title: 'Terms of use', updated: 'Last updated: November 2026 (draft)',
    intro: 'By using Goodie you agree to these terms. Please read them carefully.',
    sections: [
      { h: 'The service', p: 'Goodie is a platform connecting customers with food shops in Amman that sell their surplus at a discount. Goodie is not the seller of the food; the sale is between the customer and the shop.' },
      { h: 'Your account', p: 'Your details must be accurate, and you are responsible for keeping your password secret.' },
      { h: 'Reservations and pickup', list: ['A reservation holds one or more bags for you.', 'You must collect during the stated pickup window.', 'Reservations close 30 minutes before the pickup window ends.', 'You may cancel up to 2 hours before the pickup window starts.'] },
      { h: 'Payment', p: 'Prices are shown in Jordanian Dinars. For now, you pay the shop in cash when you collect.' },
      { h: 'Partner shops', p: 'Shops are responsible for the quality and safety of their food, accurate descriptions and allergen information. Goodie may review and suspend shops that break these terms.' },
      { h: 'Conduct', p: 'Misuse of the platform is not allowed, including repeated fake reservations or abuse of shops or customers.' },
      { h: 'Liability', p: 'The service is provided "as is". To the extent permitted by law, Goodie is not liable for indirect damages.' },
      { h: 'Governing law', p: 'These terms are governed by the laws of the Hashemite Kingdom of Jordan.' },
    ],
  },
};

export const PRIVACY: Record<Lang, InfoPage> = {
  ar: {
    title: 'سياسة الخصوصية', updated: 'آخر تحديث: نوفمبر ٢٠٢٦ (مسودة)',
    intro: 'نحترم خصوصيتك ونجمع أقل قدر ممكن من البيانات لتشغيل الخدمة.',
    sections: [
      { h: 'ما الذي نجمعه', list: ['الاسم ورقم الهاتف والبريد الإلكتروني (اختياري).', 'طلباتك وتقييماتك.', 'لأصحاب المحلات: بيانات المحل وموقعه وصوره.', 'موقعك التقريبي فقط إذا سمحت بذلك، لترتيب الأكياس حسب القرب، ولا نخزّنه.'] },
      { h: 'كيف نستخدمها', list: ['لتشغيل الحجوزات والاستلام.', 'ليتعرّف المحل على طلبك (يرى اسمك ورمز الاستلام).', 'لتحسين الخدمة ومنع إساءة الاستخدام.'] },
      { h: 'ما الذي يراه الآخرون', p: 'تظهر تقييماتك للعامة باسمك الأول فقط. لا نبيع بياناتك لأي جهة.' },
      { h: 'التخزين والأمان', p: 'تُخزّن البيانات لدى مزوّدي خدمات سحابية موثوقين، وكلمات المرور مشفّرة.' },
      { h: 'حقوقك', p: `يمكنك طلب نسخة من بياناتك أو حذف حسابك بالتواصل معنا${CONTACT_EMAIL ? ` على ${CONTACT_EMAIL}` : ''}.` },
    ],
  },
  en: {
    title: 'Privacy policy', updated: 'Last updated: November 2026 (draft)',
    intro: 'We respect your privacy and collect as little data as we need to run the service.',
    sections: [
      { h: 'What we collect', list: ['Your name, phone number and (optionally) email.', 'Your orders and ratings.', "For shop owners: the shop's details, location and photos.", "Your approximate location only if you allow it, to sort bags by distance — we don't store it."] },
      { h: 'How we use it', list: ['To run reservations and pickups.', 'So the shop can recognise your order (they see your name and pickup code).', 'To improve the service and prevent misuse.'] },
      { h: 'What others see', p: 'Your ratings are shown publicly with your first name only. We never sell your data.' },
      { h: 'Storage and security', p: 'Data is stored with trusted cloud providers, and passwords are encrypted.' },
      { h: 'Your rights', p: `You can ask for a copy of your data or for your account to be deleted by contacting us${CONTACT_EMAIL ? ` at ${CONTACT_EMAIL}` : ''}.` },
    ],
  },
};
