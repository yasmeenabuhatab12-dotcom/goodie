/** Copy for the marketing homepage (shown at "/" to logged-out visitors). */
import type { Lang } from './pages';
import type { Category } from '../api/types';

export const LANDING: Record<Lang, {
  nav: { explore: string; shops: string; how: string; faq: string; login: string; start: string };
  hero: { eyebrow: string; title: string; titleAccent: string; sub: string; cta: string; cta2: string; facts: [string, string][] };
  cats: { title: string; sub: string; items: Record<Category, string> };
  how: { title: string; steps: { t: string; d: string }[] };
  shops: { eyebrow: string; title: string; points: string[]; cta: string; mockTitle: string; mockSub: string; mockBtn: string };
  impact: { title: string; sub: string };
  areas: { title: string; sub: string };
  app: { title: string; sub: string; ios: string; android: string; cta: string };
  footer: { tagline: string; customers: string; shops: string; company: string; explore: string; how: string; faq: string; partner: string; shopLogin: string; terms: string; privacy: string; rights: string };
  mock: { left: string; save: string; today: string };
}> = {
  ar: {
    nav: { explore: 'اكتشف الأكياس', shops: 'للمحلات', how: 'كيف يعمل', faq: 'الأسئلة', login: 'دخول', start: 'ابدأ الآن' },
    hero: {
      eyebrow: 'متوفر الآن في عمّان',
      title: 'طعام طيّب،', titleAccent: 'بنصف السعر.',
      sub: 'احجز «أكياساً مفاجئة» من فائض مخابز ومطاعم ومقاهي حيّك، وادفع عند الاستلام. وفّر أكثر، وأنقذ الطعام من الهدر.',
      cta: 'اكتشف أكياس اليوم', cta2: 'سجّل محلك',
      facts: [['حتى ٧٠٪', 'خصم على كل كيس'], ['١٠ مناطق', 'في عمّان'], ['الدفع', 'نقداً عند الاستلام']],
    },
    cats: {
      title: 'كل ما هو طيّب، بالقرب منك', sub: 'من خبز الصباح إلى بوفيهات الفنادق — اختر ما تشتهي.',
      items: { BAKERY: 'خبز ومعجنات طازجة', SWEETS: 'كنافة وحلويات عربية', RESTAURANT: 'وجبات ومشاوي وشاورما', CAFE: 'كيك وسندويشات وقهوة', HOTEL: 'مختارات من البوفيه', SUPERMARKET: 'بقالة وخضار وألبان' },
    },
    how: { title: 'ثلاث خطوات فقط', steps: [
      { t: 'اكتشف', d: 'تصفّح الأكياس القريبة على القائمة أو الخريطة.' },
      { t: 'احجز', d: 'احجز في ثوانٍ واحصل على رمز استلام.' },
      { t: 'استلم', d: 'أظهر الرمز في المحل وادفع نقداً.' },
    ] },
    shops: {
      eyebrow: 'لأصحاب المحلات', title: 'حوّل فائض اليوم إلى دخل وزبائن جدد',
      points: ['انشر كيساً في أقل من ٣٠ ثانية', 'زبائن جدد من حيّك كل يوم', 'تسليم سهل برمز من ٤ أرقام', 'الانضمام مجاني خلال المرحلة التجريبية'],
      cta: 'انضم كشريك', mockTitle: 'أضف فائضاً الآن', mockSub: 'بضغطة واحدة', mockBtn: 'انشر الآن',
    },
    impact: { title: 'كل كيس يصنع فرقاً', sub: 'أرقام حقيقية من طلبات تم استلامها في عمّان.' },
    areas: { title: 'نحن في حيّك', sub: 'اختر منطقتك وشاهد ما المتاح اليوم.' },
    app: { title: 'قوتي على هاتفك', sub: 'لا حاجة لمتجر التطبيقات — أضف قوتي إلى شاشتك الرئيسية خلال ثوانٍ.', ios: 'آيفون: Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية»', android: 'أندرويد: Chrome ← ⋮ ← «تثبيت التطبيق»', cta: 'افتح قوتي' },
    footer: { tagline: 'أنقذ الطعام، ووفّر أكثر.', customers: 'للزبائن', shops: 'للمحلات', company: 'قوتي', explore: 'اكتشف الأكياس', how: 'كيف يعمل', faq: 'الأسئلة الشائعة', partner: 'انضم كشريك', shopLogin: 'دخول المحلات', terms: 'الشروط', privacy: 'الخصوصية', rights: 'صُنع في عمّان' },
    mock: { left: 'بقي ٣', save: 'وفّر ٦٠٪', today: 'اليوم ٦–٨ م' },
  },
  en: {
    nav: { explore: 'Explore bags', shops: 'For shops', how: 'How it works', faq: 'FAQ', login: 'Log in', start: 'Get started' },
    hero: {
      eyebrow: 'Now live in Amman',
      title: 'Good food,', titleAccent: 'half the price.',
      sub: "Reserve Surprise Bags of surplus food from your neighbourhood's bakeries, restaurants and cafés, and pay when you collect. Save more, waste less.",
      cta: "Explore today's bags", cta2: 'List your shop',
      facts: [['Up to 70%', 'off every bag'], ['10 areas', 'across Amman'], ['Pay', 'cash at pickup']],
    },
    cats: {
      title: 'Everything good, near you', sub: 'From morning bread to hotel buffets — pick what you crave.',
      items: { BAKERY: 'Fresh bread & pastries', SWEETS: 'Kunafa & Arabic sweets', RESTAURANT: 'Meals, grills & shawarma', CAFE: 'Cakes, sandwiches & coffee', HOTEL: 'Buffet selections', SUPERMARKET: 'Groceries, veg & dairy' },
    },
    how: { title: 'Just three steps', steps: [
      { t: 'Discover', d: 'Browse bags nearby in a list or on the map.' },
      { t: 'Reserve', d: 'Reserve in seconds and get a pickup code.' },
      { t: 'Collect', d: 'Show your code at the shop and pay cash.' },
    ] },
    shops: {
      eyebrow: 'For shop owners', title: "Turn today's surplus into income and new customers",
      points: ['List a bag in under 30 seconds', 'New neighbourhood customers every day', 'Easy handover with a 4-digit code', 'Free to join during the pilot'],
      cta: 'Become a partner', mockTitle: 'Post surplus now', mockSub: 'One tap', mockBtn: 'Post now',
    },
    impact: { title: 'Every bag makes a difference', sub: 'Real numbers from collected orders in Amman.' },
    areas: { title: "We're in your neighbourhood", sub: "Pick your area and see what's available today." },
    app: { title: 'Goodie on your phone', sub: 'No app store needed — add Goodie to your home screen in seconds.', ios: 'iPhone: Safari → Share → "Add to Home Screen"', android: 'Android: Chrome → ⋮ → "Install app"', cta: 'Open Goodie' },
    footer: { tagline: 'Rescue good food, pay less.', customers: 'Customers', shops: 'Shops', company: 'Goodie', explore: 'Explore bags', how: 'How it works', faq: 'FAQ', partner: 'Become a partner', shopLogin: 'Shop login', terms: 'Terms', privacy: 'Privacy', rights: 'Made in Amman' },
    mock: { left: '3 left', save: 'Save 60%', today: 'Today 6–8 PM' },
  },
};
