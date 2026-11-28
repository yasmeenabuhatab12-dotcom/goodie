import type { Category } from '../api/types';

/** Soft background + strong foreground per food type. */
export const CATEGORY_STYLE: Record<Category, { bg: string; fg: string }> = {
  BAKERY: { bg: '#FDF0DC', fg: '#B26A12' },
  SWEETS: { bg: '#FCE7F1', fg: '#C02D72' },
  RESTAURANT: { bg: '#FDE8E1', fg: '#C2410C' },
  CAFE: { bg: '#F1E8E1', fg: '#7A4A2A' },
  HOTEL: { bg: '#E8EAFB', fg: '#3F45B5' },
  SUPERMARKET: { bg: '#E3F4E8', fg: '#1E7B43' },
};

const paths: Record<Category, JSX.Element> = {
  // Bread loaf with score marks
  BAKERY: (
    <>
      <path d="M5 11a4 4 0 0 1 2-7.4C8.4 2.6 10.1 2 12 2s3.6.6 5 1.6A4 4 0 0 1 19 11v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
      <path d="M9.5 9.5 11 11M13 8.5l1.5 1.5M9.5 14l1.5 1.5M13 13l1.5 1.5" />
    </>
  ),
  // Cupcake
  SWEETS: (
    <>
      <path d="M6 12h12l-1.6 8.1a1.2 1.2 0 0 1-1.2.9H8.8a1.2 1.2 0 0 1-1.2-.9z" />
      <path d="M5 12a3 3 0 0 1 1.8-2.8A5.2 5.2 0 0 1 12 5a5.2 5.2 0 0 1 5.2 4.2A3 3 0 0 1 19 12" />
      <path d="M12 5V3M10 15.5v3M14 15.5v3" />
    </>
  ),
  // Fork and knife
  RESTAURANT: (
    <>
      <path d="M7 2v8a2 2 0 0 0 2 2v10M11 2v8a2 2 0 0 1-2 2M7 2v5M9 2v5M11 2v5" />
      <path d="M17 22V2c-2 1.5-3 4-3 7v4h3" />
    </>
  ),
  // Coffee cup with steam
  CAFE: (
    <>
      <path d="M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 2.5c-.6.8-.6 1.7 0 2.5s.6 1.7 0 2.5M12 2.5c-.6.8-.6 1.7 0 2.5s.6 1.7 0 2.5" />
    </>
  ),
  // Serving cloche
  HOTEL: (
    <>
      <path d="M4 17a8 8 0 0 1 16 0" />
      <path d="M2.5 17h19M12 7V5.5M10.5 5.5h3M3 20.5h18" />
    </>
  ),
  // Shopping basket
  SUPERMARKET: (
    <>
      <path d="M3 9h18l-1.8 9.2a2 2 0 0 1-2 1.8H6.8a2 2 0 0 1-2-1.8z" />
      <path d="m8 9 3-6M16 9l-3-6M9 13v4M12 13v4M15 13v4" />
    </>
  ),
};

/** Line icon for a food category. */
export function CategoryIcon({ category, size = 20, className = '' }: { category: Category; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {paths[category]}
    </svg>
  );
}

/** Rounded tile with the category icon in its colour — used as the shop avatar when there is no logo. */
export function CategoryBadge({ category, size = 56 }: { category: Category; size?: number }) {
  const s = CATEGORY_STYLE[category];
  return (
    <div aria-hidden className="grid shrink-0 place-items-center rounded-2xl" style={{ width: size, height: size, background: s.bg, color: s.fg }}>
      <CategoryIcon category={category} size={Math.round(size * 0.52)} />
    </div>
  );
}

/** Decorative banner used when a bag has no photo: category colour + a scattered icon pattern. */
export function CategoryArt({ category, className = '' }: { category: Category; className?: string }) {
  const st = CATEGORY_STYLE[category];
  const spots = [[8, 22, 26, -12], [30, 62, 20, 10], [52, 18, 30, 6], [74, 58, 22, -8], [92, 24, 18, 14], [64, 88, 16, 0], [18, 86, 18, 8]];
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${st.bg}, #fff 140%)`, color: st.fg }}>
      {spots.map(([x, y, s, r], i) => (
        <span key={i} className="absolute opacity-25" style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-50%,-50%) rotate(${r}deg)` }}>
          <CategoryIcon category={category} size={s} />
        </span>
      ))}
      <span className="absolute inset-0 grid place-items-center"><CategoryIcon category={category} size={44} /></span>
    </div>
  );
}
