import { useCardText } from '@/hooks/useCardText';
import PropertyTypeIcon from '@/components/PropertyTypeIcon';
import { MapPin } from 'lucide-react';
import { nightlyPrice, monthlyEquivalent } from '@/lib/pricing';
import { quartierPolygons } from '@/lib/ouagaGeoJSON';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { typeIconSvg } from '@/components/PropertyTypeIcon';
import { shortPrice } from '@/lib/cardHighlights';
import { getTypeEmoji, getTypeLabel, type Property } from '@/lib/mockData';
import { getRentMode } from '@/lib/typeHelpers';
import { Plus, Minus, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { NearbyPOI } from '@/hooks/useNearbyPOI';

const TILE_SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const TILE_PLAN = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR_OSM = '&copy; OpenStreetMap';

const fmtShort = (n: number) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.0', '')}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
export const coordsOf = (p: Property): [number, number] | null => {
  const lat = p.display_lat ?? p.latitude; const lng = p.display_lng ?? p.longitude;
  return typeof lat === 'number' && typeof lng === 'number' ? [lat, lng] : null;
};
// Ordinateur : un bien sans position précise est rattaché au centre de son quartier (cercle d'approximation).
const QUARTIER_CENTERS = new Map(quartierPolygons.map(q => {
  const pts = q.polygon.slice(0, -1);
  return [q.name.toLowerCase(), [pts.reduce((a, c) => a + c[0], 0) / pts.length, pts.reduce((a, c) => a + c[1], 0) / pts.length] as [number, number]];
}));
const APPROX_RADIUS_M = 700;
export const pointOf = (p: Property, mobile: boolean): { c: [number, number]; approx: boolean } | null => {
  const exact = coordsOf(p);
  if (exact && Number.isFinite(exact[0]) && Number.isFinite(exact[1]) && (mobile || (p.location_type !== 'quartier_only' && (exact[0] !== 0 || exact[1] !== 0)))) return { c: exact, approx: false };
  if (mobile || !p.quartier) return null;
  const q = QUARTIER_CENTERS.get(String(p.quartier).toLowerCase());
  return q ? { c: q, approx: true } : null;
};
export const displayPrice = (p: Property) => {
  const mode = getRentMode(p as any);
  return { value: nightlyPrice(p), mode };
};

const pinHtml = (p: Property, active: boolean, fav: boolean, _mobile: boolean) => {
  const { value } = displayPrice(p);
  return `<div class="ssh-pin${active ? ' is-active' : ''}">
    <span class="ssh-pin-ico">${typeIconSvg(p.type, 16)}</span>
    <span class="ssh-pin-price">${shortPrice(value)}</span>${fav ? '<span class="ssh-pin-fav">♥</span>' : ''}
  </div>`;
};

const clusterIcon = (cluster: any) => {
  const children: L.Marker[] = cluster.getAllChildMarkers();
  const types = Array.from(new Set(children.map((m: any) => m.options.sshType as string))).slice(0, 3);
  return L.divIcon({
    className: 'ssh-pin-wrap',
    html: `<div class="ssh-cluster">${types.map(t => typeIconSvg(t, 14)).join('')}<b>${children.length}</b></div>`,
    iconSize: [0, 0],
  });
};

interface Props {
  properties: Property[];
  activeId: string | null;
  favorites: Set<string>;
  onHover: (id: string | null) => void;
  onOpen: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  mobile?: boolean;
  visible?: boolean;
  centerId?: string | null;
  overviewProperties?: Property[];
  nearbyPois?: NearbyPOI[];
  showPreview?: boolean;
  onSelect?: (id: string | null) => void;
}

const ListingMap = ({ properties, activeId, favorites, onHover, onOpen, onToggleFavorite, mobile = false, visible = true, onSelect, centerId = null, overviewProperties, nearbyPois, showPreview = true }: Props) => {
  const cardText = useCardText();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const base = useRef<L.TileLayer | null>(null);
  const labels = useRef<L.TileLayer | null>(null);
  const markers = useRef<Map<string, L.Marker>>(new Map());
  const group = useRef<any>(null);
  const [sat, setSat] = useState(true);
  const lastKey = useRef('');

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: true, zoomSnap: 0.5, wheelPxPerZoomLevel: 120 })
      .setView([12.3714, -1.5197], 12);
    base.current = L.tileLayer(TILE_SAT, { maxZoom: 19, attribution: 'Esri · ' + ATTR_OSM }).addTo(m);
    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(m);
    group.current = (L as any).markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48, spiderfyOnMaxZoom: true, iconCreateFunction: clusterIcon }).addTo(m);
    labels.current = L.tileLayer(TILE_LABELS, { maxZoom: 19, opacity: 0.85 }).addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; markers.current.clear(); };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !mobile) return;
    const clear = () => onSelect?.(null);
    m.on('click', clear);
    return () => { m.off('click', clear); };
  }, [mobile, onSelect]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => map.current?.invalidateSize(), 150);
    return () => window.clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    if (!map.current || !base.current) return;
    base.current.setUrl(sat ? TILE_SAT : TILE_PLAN);
    if (sat && !labels.current) labels.current = L.tileLayer(TILE_LABELS, { maxZoom: 19, opacity: 0.85 }).addTo(map.current);
    if (!sat && labels.current) { labels.current.remove(); labels.current = null; }
  }, [sat]);

  // Markers
  useEffect(() => {
    const m = map.current; if (!m) return;
    group.current?.clearLayers();
    markers.current.clear();
    const pts: [number, number][] = [];
    properties.forEach(p => {
      const pt0 = pointOf(p, mobile); if (!pt0) return; const c = pt0.c;
      pts.push(c);
      const mk = L.marker(c, { bubblingMouseEvents: false, icon: L.divIcon({ className: 'ssh-pin-wrap', html: pinHtml(p, p.id === activeId, favorites.has(p.id), mobile), iconSize: [0, 0] }), riseOnHover: true, sshType: p.type } as any)
        .on('mouseover', () => { if (!mobile) onHover(p.id); })
        .on('mouseout', () => { if (!mobile) onHover(null); })
        .on('click', () => { if (mobile) onSelect?.(p.id); else onOpen(p.id); });
      group.current?.addLayer(mk);
      markers.current.set(p.id, mk);
    });
    const key = properties.map(p => p.id).join(',');
    if (key !== lastKey.current && pts.length) {
      lastKey.current = key;
      if (mobile || !overviewProperties) m.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 15 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [properties, favorites, mobile, onSelect, onOpen, onHover]);

  // Desktop: smoothly center on the card being hovered in the list (debounced so fast scrolling stays calm)
  useEffect(() => {
    const m = map.current;
    if (!m || mobile || !nearbyPois?.length) return;
    const layer = L.layerGroup().addTo(m);
    const points: [number, number][] = [];
    properties.forEach(p => { const point = pointOf(p, false); if (point) points.push(point.c); });
    nearbyPois.forEach(p => {
      if (!Number.isFinite(p.latitude) || !Number.isFinite(p.longitude)) return;
      const c: [number, number] = [p.latitude, p.longitude];
      points.push(c);
      const label = document.createElement('span');
      label.textContent = `${p.name} · ${p.distance_m} m`;
      L.circleMarker(c, { radius: 7, color: 'hsl(var(--primary))', fillColor: 'hsl(var(--card))', fillOpacity: 1, weight: 3 })
        .bindTooltip(label, { direction: 'top' }).addTo(layer);
    });
    if (m.getContainer().clientWidth && m.getContainer().clientHeight && points.length) {
      m.stop();
      m.invalidateSize({ animate: false });
      m.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 16, animate: false });
    }
    return () => { layer.remove(); };
  }, [nearbyPois, properties, mobile]);

  useEffect(() => {
    const m = map.current;
    if (!m || mobile || !centerId) return;
    const p = properties.find(x => x.id === centerId);
    const c = p ? pointOf(p, mobile)?.c : null;
    if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return;
    const t = window.setTimeout(() => {
      const size = m.getSize();
      if (!size.x || !size.y) return;
      const zoom = Math.max(m.getZoom() || 12, 15);
      const pt = m.latLngToContainerPoint(c);
      if (Math.abs(pt.x - size.x / 2) < 24 && Math.abs(pt.y - size.y / 2) < 24 && m.getZoom() >= 15) return;
      m.flyTo(c, zoom, { duration: 0.6, easeLinearity: 0.35 });
    }, 220);
    return () => window.clearTimeout(t);
  }, [centerId, mobile, properties]);

  // Desktop opt-in: return to the current search/city after leaving a card,
  // with a pause so moving between adjacent cards never causes a zoom-out flash.
  useEffect(() => {
    const m = map.current;
    if (!m || mobile || centerId || !overviewProperties || !visible) return;
    const points = overviewProperties.flatMap(p => {
      const point = pointOf(p, false);
      return point ? [point.c] : [];
    });
    if (!points.length) return;
    const timer = window.setTimeout(() => {
      const container = m.getContainer();
      if (!container.clientWidth || !container.clientHeight) return;
      m.stop();
      m.invalidateSize({ animate: false });
      const size = m.getSize();
      const padding = Math.min(40, size.x / 6, size.y / 6);
      m.fitBounds(L.latLngBounds(points), {
        padding: [padding, padding], maxZoom: 14,
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        duration: 0.6,
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [centerId, overviewProperties, mobile, visible]);

  // Cercle de quartier pour le bien actif dont la position n'est pas précise
  useEffect(() => {
    const m = map.current; if (!m || mobile) return;
    const p = properties.find(x => x.id === activeId);
    const pt = p && pointOf(p, mobile);
    if (!pt?.approx) return;
    const circle = L.circle(pt.c, { radius: APPROX_RADIUS_M, color: 'hsl(var(--secondary))', weight: 2, fillColor: 'hsl(var(--secondary))', fillOpacity: 0.15, interactive: false }).addTo(m);
    return () => { circle.remove(); };
  }, [activeId, properties, mobile]);

  // Active highlight
  useEffect(() => {
    markers.current.forEach((mk, id) => {
      const p = properties.find(x => x.id === id); if (!p) return;
      mk.setIcon(L.divIcon({ className: 'ssh-pin-wrap', html: pinHtml(p, id === activeId, favorites.has(id), mobile), iconSize: [0, 0] }));
      mk.setZIndexOffset(id === activeId ? 1000 : 0);
    });
  }, [activeId, properties, favorites, mobile]);

  const active = properties.find(p => p.id === activeId);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const m = map.current;
    const update = () => {
      const c = active ? pointOf(active, mobile)?.c : null;
      if (!m || !c) { setPos(null); return; }
      const pt = m.latLngToContainerPoint(c); setPos({ x: pt.x, y: pt.y });
    };
    update();
    m?.on('move zoom', update);
    return () => { m?.off('move zoom', update); };
  }, [active]);

  const z = (d: number) => map.current?.setZoom((map.current.getZoom() || 12) + d);

  return (
    <div className="relative w-full h-full">
      <div ref={el} className="absolute inset-0" />
      <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1.5">
        <Button size="icon" variant="secondary" onClick={() => z(1)} aria-label="Zoomer" className="h-9 w-9 shadow-md"><Plus className="h-4 w-4" /></Button>
        <Button size="icon" variant="outline" onClick={() => z(-1)} aria-label="Dézoomer" className="h-9 w-9 bg-card shadow-md"><Minus className="h-4 w-4" /></Button>
        <Button size="icon" variant="outline" onClick={() => setSat(s => !s)} aria-label="Changer de vue" title={sat ? 'Vue plan' : 'Vue satellite'} className="h-9 w-9 bg-card shadow-md mt-1"><Layers className="h-4 w-4" /></Button>
      </div>

      {!mobile && showPreview && active && pos && (
        <div
          className="absolute z-[600] w-56 -translate-x-1/2 bg-card rounded-2xl shadow-elevation-3 overflow-hidden pointer-events-auto"
          style={{ left: pos.x, top: pos.y - 22, transform: 'translate(-50%, -100%)' }}
          onMouseEnter={() => onHover(active.id)}
          onMouseLeave={() => onHover(null)}
        >
          <div className="relative h-28 bg-muted">
            {active.images?.[0] && <img src={active.images[0]} alt={active.title} className="w-full h-full object-cover" />}
            <button
              onClick={() => onToggleFavorite(active.id)}
              aria-label="Coup de cœur"
              className={`absolute top-2 right-2 h-8 w-8 rounded-full flex items-center justify-center ${favorites.has(active.id) ? 'bg-secondary text-secondary-foreground' : 'bg-card/90 text-foreground'}`}
            >♥</button>
          </div>
          <button onClick={() => onOpen(active.id)} className="block w-full text-left p-3">
            <p className="text-sm font-semibold text-foreground line-clamp-1"><PropertyTypeIcon type={active.type} size={14} className="mr-1" />{cardText.title(active)}</p>
            <p className="text-xs text-muted-foreground"><MapPin className="inline h-3 w-3 mr-1" aria-hidden="true" />{cardText.place(active)}</p>
            <p className="text-sm font-bold text-secondary mt-1">
              {new Intl.NumberFormat('fr-FR').format(displayPrice(active).value)} FCFA<span className="text-xs font-normal text-muted-foreground"> / {displayPrice(active).mode}</span>
            </p>
          </button>
        </div>
      )}
    </div>
  );
};

export default ListingMap;
