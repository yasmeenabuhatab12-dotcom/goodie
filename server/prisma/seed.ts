/**
 * Seed: 1 admin, 2 vendor logins, 2 customers, 15 Amman vendors, 30 bags.
 * Bag pickup windows are generated relative to "today" in Asia/Amman so the
 * app always has live bags after seeding. Safe to re-run (wipes data first).
 */
import 'dotenv/config';
import { PrismaClient, type Category, type Neighbourhood } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const prisma = new PrismaClient();
const TZ = 'Asia/Amman';
const jod = (n: number) => Math.round(n * 1000);

export const PASSWORD = 'Goodie2026!';

type V = {
  key: string; businessName: string; businessNameAr: string; category: Category; neighbourhood: Neighbourhood;
  lat: number; lng: number; address: string; owner?: { name: string; phone: string; email: string };
};

const vendors: V[] = [
  { key: 'zalatimo', businessName: 'Abu Salem Bakery', businessNameAr: 'مخبز أبو سالم', category: 'BAKERY', neighbourhood: 'JABAL_AMMAN', lat: 31.9522, lng: 35.9181, address: 'Rainbow Street, near the 1st Circle',
    owner: { name: 'Salem Haddad', phone: '+962791000001', email: 'bakery@goodie.test' } },
  { key: 'kunafa', businessName: 'Al-Balad Kunafa House', businessNameAr: 'بيت الكنافة – البلد', category: 'SWEETS', neighbourhood: 'AL_BALAD', lat: 31.9516, lng: 35.9334, address: 'King Faisal Street, Downtown',
    owner: { name: 'Rana Khalil', phone: '+962791000002', email: 'kunafa@goodie.test' } },
  { key: 'abdoun-bakery', businessName: 'Abdoun Artisan Bakery', businessNameAr: 'مخبز عبدون الحرفي', category: 'BAKERY', neighbourhood: 'ABDOUN', lat: 31.9466, lng: 35.8826, address: 'Cairo Street, Abdoun Circle' },
  { key: 'sweifieh-shawarma', businessName: 'Shawarma Sweifieh', businessNameAr: 'شاورما الصويفية', category: 'RESTAURANT', neighbourhood: 'SWEIFIEH', lat: 31.9561, lng: 35.8613, address: 'Wakalat Street, Sweifieh' },
  { key: 'sweifieh-cafe', businessName: 'Bean & Olive Café', businessNameAr: 'مقهى البن والزيتون', category: 'CAFE', neighbourhood: 'SWEIFIEH', lat: 31.9549, lng: 35.8649, address: 'Ali Nasouh Al-Taher Street, Sweifieh' },
  { key: 'shmeisani-rest', businessName: 'Bait Sitti Kitchen', businessNameAr: 'مطبخ بيت ستي', category: 'RESTAURANT', neighbourhood: 'SHMEISANI', lat: 31.9727, lng: 35.9006, address: 'Abdul Hameed Sharaf Street, Shmeisani' },
  { key: 'shmeisani-sweets', businessName: 'Habibah Sweets Shmeisani', businessNameAr: 'حلويات حبيبة – الشميساني', category: 'SWEETS', neighbourhood: 'SHMEISANI', lat: 31.9741, lng: 35.8975, address: 'Al-Sharif Nasser Bin Jameel Street' },
  { key: 'abdali-cafe', businessName: 'Boulevard Coffee Lab', businessNameAr: 'مختبر قهوة البوليفارد', category: 'CAFE', neighbourhood: 'ABDALI', lat: 31.9632, lng: 35.9104, address: 'Abdali Boulevard, Building 5' },
  { key: 'abdali-hotel', businessName: 'Grand Abdali Hotel Buffet', businessNameAr: 'بوفيه فندق العبدلي الكبير', category: 'HOTEL', neighbourhood: 'ABDALI', lat: 31.9648, lng: 35.9085, address: 'Abdali Boulevard, Hotel lobby' },
  { key: 'khalda-market', businessName: 'Khalda Fresh Market', businessNameAr: 'سوق خلدا الطازج', category: 'SUPERMARKET', neighbourhood: 'KHALDA', lat: 31.9967, lng: 35.8378, address: 'Wasfi Al-Tal Street (Gardens), Khalda' },
  { key: 'khalda-bakery', businessName: 'Ka\'ak Al-Quds Bakery', businessNameAr: 'مخبز كعك القدس', category: 'BAKERY', neighbourhood: 'KHALDA', lat: 31.9989, lng: 35.8409, address: 'Amer Bin Malek Street, Khalda' },
  { key: 'tla-rest', businessName: 'Mansaf & More', businessNameAr: 'منسف وأكثر', category: 'RESTAURANT', neighbourhood: 'TLA_AL_ALI', lat: 31.9893, lng: 35.8664, address: 'Wasfi Al-Tal Street, Tla\' Al-Ali' },
  { key: 'jubeiha-sweets', businessName: 'Jubeiha Knafeh & Qatayef', businessNameAr: 'كنافة وقطايف الجبيهة', category: 'SWEETS', neighbourhood: 'JUBEIHA', lat: 32.0213, lng: 35.8693, address: 'Yajouz Street, near the University of Jordan' },
  { key: 'jubeiha-shawarma', businessName: 'Uni Street Shawarma', businessNameAr: 'شاورما شارع الجامعة', category: 'RESTAURANT', neighbourhood: 'JUBEIHA', lat: 32.0158, lng: 35.8726, address: 'University Street, Jubeiha' },
  { key: 'dabouq-cafe', businessName: 'Dabouq Garden Café', businessNameAr: 'مقهى حديقة دابوق', category: 'CAFE', neighbourhood: 'DABOUQ', lat: 31.9836, lng: 35.8152, address: 'King Hussein Business Park road, Dabouq' },
];

type B = { v: string; titleAr: string; titleEn: string; descAr: string; descEn: string; value: number; price: number; qty: number; win: [string, string]; dayOffset?: number; allergens?: string[]; tags?: string[] };

const bags: B[] = [
  { v: 'zalatimo', titleAr: 'كيس خبز ومعجنات', titleEn: 'Bread & Pastry Bag', descAr: 'خبز طابون ومناقيش زعتر وجبنة', descEn: "Taboon bread, za'atar and cheese manakish", value: 5, price: 2, qty: 5, win: ['18:00', '20:00'], allergens: ['GLUTEN', 'SESAME', 'DAIRY'], tags: ['VEGETARIAN'] },
  { v: 'zalatimo', titleAr: 'كيس كعك الصباح', titleEn: 'Morning Ka\'ak Bag', descAr: 'كعك بالسمسم وبيض وفلافل', descEn: "Sesame ka'ak with egg and falafel", value: 4, price: 1.5, qty: 4, win: ['10:00', '12:00'], dayOffset: 1, allergens: ['GLUTEN', 'SESAME', 'EGGS'] },
  { v: 'kunafa', titleAr: 'كنافة نابلسية', titleEn: 'Nabulsi Kunafa Box', descAr: 'نصف كيلو كنافة ناعمة وخشنة', descEn: 'Half a kilo of fine and coarse kunafa', value: 8, price: 3.5, qty: 6, win: ['21:00', '23:00'], allergens: ['GLUTEN', 'DAIRY', 'NUTS'], tags: ['VEGETARIAN'] },
  { v: 'kunafa', titleAr: 'صينية حلويات مشكلة', titleEn: 'Mixed Sweets Tray', descAr: 'بقلاوة وبرازق وغريبة', descEn: 'Baklava, barazek and ghraybeh', value: 10, price: 4.5, qty: 3, win: ['20:00', '22:30'], allergens: ['GLUTEN', 'NUTS', 'SESAME', 'DAIRY'] },
  { v: 'abdoun-bakery', titleAr: 'كيس خبز العجين المخمر', titleEn: 'Sourdough Surprise Bag', descAr: 'رغيفان من خبز العجين المخمر مع كرواسون', descEn: 'Two sourdough loaves plus croissants', value: 9, price: 3.5, qty: 4, win: ['19:00', '21:00'], allergens: ['GLUTEN', 'DAIRY'], tags: ['VEGETARIAN'] },
  { v: 'abdoun-bakery', titleAr: 'كيس كرواسون وكيك', titleEn: 'Croissant & Cake Bag', descAr: 'كرواسون بالزبدة وقطع كيك', descEn: 'Butter croissants and cake slices', value: 7, price: 3, qty: 3, win: ['17:30', '19:30'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY', 'EGGS'] },
  { v: 'sweifieh-shawarma', titleAr: 'وجبة شاورما عائلية', titleEn: 'Family Shawarma Bag', descAr: 'شاورما دجاج مع بطاطا وثومية', descEn: 'Chicken shawarma with fries and garlic sauce', value: 12, price: 5, qty: 4, win: ['22:00', '23:45'], allergens: ['GLUTEN', 'EGGS'], tags: ['HALAL'] },
  { v: 'sweifieh-shawarma', titleAr: 'سندويشات شاورما', titleEn: 'Shawarma Sandwich Bag', descAr: 'ثلاث سندويشات شاورما لحمة ودجاج', descEn: 'Three beef and chicken shawarma sandwiches', value: 7.5, price: 3, qty: 5, win: ['15:00', '17:00'], dayOffset: 1, allergens: ['GLUTEN'], tags: ['HALAL'] },
  { v: 'sweifieh-cafe', titleAr: 'كيس المقهى المفاجئ', titleEn: 'Café Surprise Bag', descAr: 'سندويشات وكيك ومافن', descEn: 'Sandwiches, cake and muffins', value: 8, price: 3, qty: 4, win: ['20:00', '22:00'], allergens: ['GLUTEN', 'DAIRY', 'EGGS'] },
  { v: 'sweifieh-cafe', titleAr: 'كيس حلويات المقهى', titleEn: 'Café Desserts Bag', descAr: 'تشيز كيك وبراونيز', descEn: 'Cheesecake and brownies', value: 9, price: 4, qty: 2, win: ['21:00', '22:30'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY', 'EGGS', 'NUTS'], tags: ['VEGETARIAN'] },
  { v: 'shmeisani-rest', titleAr: 'وجبة مقلوبة', titleEn: 'Maqluba Meal Bag', descAr: 'مقلوبة دجاج مع لبن وسلطة', descEn: 'Chicken maqluba with yoghurt and salad', value: 11, price: 4.5, qty: 5, win: ['21:30', '23:00'], allergens: ['DAIRY'], tags: ['HALAL'] },
  { v: 'shmeisani-rest', titleAr: 'كيس مقبلات', titleEn: 'Mezze Bag', descAr: 'حمص ومتبل وتبولة وورق عنب', descEn: 'Hummus, mutabbal, tabbouleh and warak enab', value: 8, price: 3.5, qty: 4, win: ['16:00', '18:00'], dayOffset: 1, allergens: ['SESAME'], tags: ['VEGAN'] },
  { v: 'shmeisani-sweets', titleAr: 'علبة معمول', titleEn: 'Ma\'amoul Box', descAr: 'معمول بالتمر والفستق والجوز', descEn: "Date, pistachio and walnut ma'amoul", value: 7, price: 3, qty: 6, win: ['19:00', '22:00'], allergens: ['GLUTEN', 'NUTS', 'DAIRY'], tags: ['VEGETARIAN'] },
  { v: 'shmeisani-sweets', titleAr: 'كيس حلويات عربية', titleEn: 'Arabic Sweets Bag', descAr: 'تشكيلة بقلاوة وعش البلبل', descEn: "Assorted baklava and 'esh el bulbul", value: 12, price: 6, qty: 2, win: ['20:00', '22:00'], dayOffset: 1, allergens: ['GLUTEN', 'NUTS', 'DAIRY'] },
  { v: 'abdali-cafe', titleAr: 'كيس فطور مفاجئ', titleEn: 'Breakfast Surprise Bag', descAr: 'بيغل وكرواسون وعصير', descEn: 'Bagels, croissants and juice', value: 6.5, price: 2.5, qty: 5, win: ['18:00', '20:30'], allergens: ['GLUTEN', 'DAIRY', 'SESAME'], tags: ['VEGETARIAN'] },
  { v: 'abdali-cafe', titleAr: 'كيس سندويشات', titleEn: 'Sandwich Bag', descAr: 'سندويشات حلومي ودجاج مدخن', descEn: 'Halloumi and smoked chicken sandwiches', value: 7, price: 3, qty: 3, win: ['14:00', '16:00'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY'] },
  { v: 'abdali-hotel', titleAr: 'كيس بوفيه العشاء', titleEn: 'Dinner Buffet Bag', descAr: 'مشاوي وأرز وسلطات وحلويات من البوفيه', descEn: 'Grills, rice, salads and desserts from the buffet', value: 15, price: 6, qty: 8, win: ['22:30', '23:45'], allergens: ['GLUTEN', 'DAIRY', 'NUTS'], tags: ['HALAL'] },
  { v: 'abdali-hotel', titleAr: 'كيس معجنات الفندق', titleEn: 'Hotel Pastry Bag', descAr: 'معجنات فرنسية وكيك من مخبز الفندق', descEn: "French pastries and cakes from the hotel bakery", value: 10, price: 4, qty: 5, win: ['11:00', '13:00'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY', 'EGGS'], tags: ['VEGETARIAN'] },
  { v: 'khalda-market', titleAr: 'كيس خضار وفواكه', titleEn: 'Fruit & Veg Bag', descAr: 'خضار وفواكه طازجة بشكل غير مثالي', descEn: 'Fresh, slightly imperfect fruit and vegetables', value: 6, price: 2.5, qty: 10, win: ['19:00', '22:00'], tags: ['VEGAN'] },
  { v: 'khalda-market', titleAr: 'كيس ألبان وأجبان', titleEn: 'Dairy & Cheese Bag', descAr: 'لبنة وأجبان ولبن قريبة من تاريخ الانتهاء', descEn: 'Labneh, cheeses and laban near their best-before date', value: 9, price: 4, qty: 6, win: ['17:00', '20:00'], dayOffset: 1, allergens: ['DAIRY'], tags: ['VEGETARIAN'] },
  { v: 'khalda-bakery', titleAr: 'كيس كعك القدس', titleEn: 'Jerusalem Ka\'ak Bag', descAr: 'كعك القدس بالسمسم مع زعتر', descEn: "Jerusalem sesame ka'ak with za'atar", value: 4, price: 1.5, qty: 8, win: ['19:30', '21:30'], allergens: ['GLUTEN', 'SESAME'], tags: ['VEGAN'] },
  { v: 'khalda-bakery', titleAr: 'كيس فطائر', titleEn: 'Fatayer Bag', descAr: 'فطائر سبانخ وجبنة ولحمة', descEn: 'Spinach, cheese and meat fatayer', value: 5, price: 2, qty: 6, win: ['12:00', '14:00'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY'] },
  { v: 'tla-rest', titleAr: 'وجبة منسف', titleEn: 'Mansaf Meal Bag', descAr: 'منسف لحم بلدي مع جميد وأرز', descEn: 'Lamb mansaf with jameed and rice', value: 14, price: 6, qty: 3, win: ['21:00', '23:00'], allergens: ['DAIRY', 'NUTS'], tags: ['HALAL'] },
  { v: 'tla-rest', titleAr: 'كيس مشاوي', titleEn: 'Grill Bag', descAr: 'شيش طاووق وكباب مع خبز', descEn: 'Shish tawouk and kebab with bread', value: 10, price: 4.5, qty: 4, win: ['15:00', '17:00'], dayOffset: 1, allergens: ['GLUTEN'], tags: ['HALAL'] },
  { v: 'jubeiha-sweets', titleAr: 'علبة قطايف', titleEn: 'Qatayef Box', descAr: 'قطايف بالجوز والقشطة', descEn: 'Qatayef filled with walnuts and ashta', value: 6, price: 2.5, qty: 6, win: ['20:00', '23:00'], allergens: ['GLUTEN', 'NUTS', 'DAIRY'], tags: ['VEGETARIAN'] },
  { v: 'jubeiha-sweets', titleAr: 'كنافة طلاب', titleEn: 'Student Kunafa Bag', descAr: 'قطع كنافة للطلاب بسعر خاص', descEn: 'Kunafa pieces at a student-friendly price', value: 4, price: 1.5, qty: 10, win: ['16:00', '18:00'], dayOffset: 1, allergens: ['GLUTEN', 'DAIRY'] },
  { v: 'jubeiha-shawarma', titleAr: 'كيس شاورما الجامعة', titleEn: 'Uni Shawarma Bag', descAr: 'سندويشتان شاورما مع بطاطا', descEn: 'Two shawarma sandwiches with fries', value: 5, price: 2, qty: 6, win: ['22:00', '23:45'], allergens: ['GLUTEN', 'EGGS'], tags: ['HALAL'] },
  { v: 'jubeiha-shawarma', titleAr: 'كيس فلافل وحمص', titleEn: 'Falafel & Hummus Bag', descAr: 'فلافل وحمص وفول مع خبز', descEn: 'Falafel, hummus and foul with bread', value: 4, price: 1.5, qty: 8, win: ['09:00', '11:00'], dayOffset: 1, allergens: ['GLUTEN', 'SESAME'], tags: ['VEGAN'] },
  { v: 'dabouq-cafe', titleAr: 'كيس كيك ومعجنات', titleEn: 'Cake & Pastry Bag', descAr: 'كيك الجزر وكرواسون الزعتر', descEn: "Carrot cake and za'atar croissants", value: 8.5, price: 3.5, qty: 4, win: ['19:00', '21:00'], allergens: ['GLUTEN', 'DAIRY', 'EGGS', 'NUTS'], tags: ['VEGETARIAN'] },
  { v: 'dabouq-cafe', titleAr: 'كيس غداء صحي', titleEn: 'Healthy Lunch Bag', descAr: 'سلطات وبول كينوا', descEn: 'Salads and quinoa bowls', value: 9, price: 4, qty: 3, win: ['14:30', '16:30'], dayOffset: 1, tags: ['VEGETARIAN'] },
];

function at(dayOffset: number, hhmm: string) {
  const base = new Date(Date.now() + dayOffset * 86_400_000);
  const day = formatInTimeZone(base, TZ, 'yyyy-MM-dd');
  return fromZonedTime(`${day}T${hhmm}:00`, TZ);
}

/** If today's window has already closed for reservations, move it to tomorrow so the seed always has live bags. */
function windowFor(b: B) {
  let off = b.dayOffset ?? 0;
  let start = at(off, b.win[0]);
  let end = at(off, b.win[1]);
  if (end.getTime() - 30 * 60_000 <= Date.now()) { off += 1; start = at(off, b.win[0]); end = at(off, b.win[1]); }
  return { pickupStart: start, pickupEnd: end };
}

async function main() {
  if (bags.length !== 30 || vendors.length !== 15) throw new Error('seed counts are off');
  for (const b of bags) if (jod(b.price) * 2 > jod(b.value)) throw new Error(`price > 50% for ${b.titleEn}`);

  await prisma.review.deleteMany();
  await prisma.order.deleteMany();
  await prisma.bag.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  await prisma.user.create({ data: { name: "Goodie Admin", phone: '+962790000000', email: 'admin@goodie.test', role: 'ADMIN', passwordHash } });
  await prisma.user.create({ data: { name: 'Lina Mansour', phone: '+962781000001', email: 'lina@goodie.test', role: 'CUSTOMER', language: 'ar', passwordHash } });
  await prisma.user.create({ data: { name: 'Omar Nasser', phone: '+962771000002', email: 'omar@goodie.test', role: 'CUSTOMER', language: 'en', passwordHash } });

  const ids: Record<string, string> = {};
  for (const [i, v] of vendors.entries()) {
    const { key, owner, ...data } = v;
    const user = await prisma.user.create({
      data: owner
        ? { ...owner, role: 'VENDOR', passwordHash }
        // Vendors without a test login still need an owner account; random password.
        : { name: `${v.businessName} Owner`, phone: `+96279200${String(i).padStart(4, '0')}`, role: 'VENDOR', passwordHash: await bcrypt.hash(crypto.randomUUID(), 4) },
    });
    const vendor = await prisma.vendor.create({ data: { ...data, userId: user.id, status: 'APPROVED' } });
    ids[key] = vendor.id;
  }

  for (const b of bags) {
    const v = vendors.find((x) => x.key === b.v)!;
    await prisma.bag.create({
      data: {
        vendorId: ids[b.v], titleAr: b.titleAr, titleEn: b.titleEn, descriptionAr: b.descAr, descriptionEn: b.descEn,
        category: v.category, originalValue: jod(b.value), price: jod(b.price), quantity: b.qty, quantityLeft: b.qty,
        allergens: b.allergens ?? [], dietaryTags: b.tags ?? [], ...windowFor(b),
      },
    });
  }
  console.log(`Seeded ${vendors.length} vendors, ${bags.length} bags, 5 test logins (password: ${PASSWORD})`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
