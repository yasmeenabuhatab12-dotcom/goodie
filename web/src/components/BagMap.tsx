import { MapContainer, TileLayer, Marker, useMapEvents, CircleMarker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import type { Bag } from '../api/types';
import { bagTitle, jod, vendorName, pickupWindow } from '../lib/format';
import { Price } from './ui';

export const AMMAN: [number, number] = [31.9539, 35.8900];
const TILE = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** `stack` lifts pins that share a location so each one stays tappable. */
const pill = (label: string, dim: boolean, active: boolean, stack = 0) => L.divIcon({
  className: '',
  html: `<div class="goodie-pin-anchor"><div class="goodie-pin ${dim ? 'is-dim' : ''} ${active ? 'is-active' : ''}" style="bottom:${7 + stack * 40}px">${label}</div></div>`,
  iconSize: [0, 0], iconAnchor: [0, 0],
});

/** Map of bags; markers are price pills grouped per vendor. */
export function BagMap({ bags, me }: { bags: Bag[]; me?: { lat: number; lng: number } | null }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);
  const byVendor = useMemo(() => {
    const m = new Map<string, Bag[]>();
    for (const b of bags) m.set(b.vendorId, [...(m.get(b.vendorId) ?? []), b]);
    // Vendors within ~10 m of each other get stacked pins
    const seen = new Map<string, number>();
    return [...m.values()].map((g) => {
      const k = `${g[0].vendor!.lat.toFixed(4)},${g[0].vendor!.lng.toFixed(4)}`;
      const stack = seen.get(k) ?? 0; seen.set(k, stack + 1);
      return { bags: g, stack };
    });
  }, [bags]);
  const sel = byVendor.find((g) => g.bags[0].vendorId === selected)?.bags;

  return (
    <div className="relative isolate z-0 h-full w-full" dir="ltr">
      <MapContainer center={me ? [me.lat, me.lng] : AMMAN} zoom={12} className="h-full w-full" zoomControl={false} attributionControl>
        <TileLayer url={TILE} attribution={ATTR} />
        <ClickAway onClick={() => setSelected(null)} />
        <FitBounds points={byVendor.map((g) => [g.bags[0].vendor!.lat, g.bags[0].vendor!.lng] as [number, number])} />
        {me && <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }} />}
        {byVendor.map(({ bags: g, stack }) => {
          const v = g[0].vendor!;
          const live = g.filter((b) => b.canReserve);
          const cheapest = Math.min(...(live.length ? live : g).map((b) => b.price));
          return (
            <Marker key={v.id} position={[v.lat, v.lng]} icon={pill(jod(cheapest), live.length === 0, selected === v.id, stack)}
              eventHandlers={{ click: () => setSelected(v.id) }} title={vendorName(v)} />
          );
        })}
      </MapContainer>
      {sel && (
        <div className="absolute inset-x-3 bottom-3 z-[500] space-y-2" dir={document.documentElement.dir}>
          {sel.map((b) => (
            <button key={b.id} onClick={() => nav(`/bags/${b.id}`)} data-testid="map-bag"
              className="flex w-full items-center gap-3 rounded-card bg-white p-3 text-start shadow-lg">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink-soft">{vendorName(b.vendor!)}</p>
                <p className="truncate font-bold">{bagTitle(b)}</p>
                <p className="truncate text-sm text-ink-soft">{pickupWindow(b.pickupStart, b.pickupEnd)} · {b.canReserve ? t('bag.left', { count: b.quantityLeft }) : t('bag.soldOut')}</p>
              </div>
              <Price value={b.originalValue} price={b.price} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMapEvents({});
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 15);
    else map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function ClickAway({ onClick }: { onClick: () => void }) { useMapEvents({ click: onClick }); return null; }

/** Small map for picking a location (vendor onboarding). */
export function LocationPicker({ value, onChange }: { value: [number, number]; onChange: (p: [number, number]) => void }) {
  return (
    <div className="relative isolate z-0 h-56 overflow-hidden rounded-xl border-2 border-cream-200" dir="ltr">
      <MapContainer center={value} zoom={15} className="h-full w-full" attributionControl>
        <TileLayer url={TILE} attribution={ATTR} />
        <Recenter to={value} />
        <PickEvents onPick={onChange} />
        <Marker position={value} icon={pinIcon} draggable eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onChange([p.lat, p.lng]); } }} />
      </MapContainer>
    </div>
  );
}

/** Read-only single pin. */
export function MiniMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="relative isolate z-0 h-40 overflow-hidden rounded-card" dir="ltr">
      <MapContainer center={[lat, lng]} zoom={15} className="h-full w-full" dragging={false} scrollWheelZoom={false} zoomControl={false} attributionControl>
        <TileLayer url={TILE} attribution={ATTR} />
        <Marker position={[lat, lng]} icon={pinIcon} />
      </MapContainer>
    </div>
  );
}

const pinIcon = L.divIcon({ className: '', html: '<div class="goodie-dot"></div>', iconSize: [28, 28], iconAnchor: [14, 28] });
function PickEvents({ onPick }: { onPick: (p: [number, number]) => void }) { useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) }); return null; }
function Recenter({ to }: { to: [number, number] }) {
  const map = useMapEvents({});
  useEffect(() => { if (!map.getBounds().contains(to)) map.setView(to); }, [to, map]);
  return null;
}
