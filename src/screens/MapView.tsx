import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { useApp } from '../AppContext';
import { activeRestaurants, hasLocation, place } from '../lib/ranking';
import { int, score } from '../lib/format';
import { mapsLink } from '../lib/geo';
import { createMap, pinIcon } from '../components/LeafletMap';
import { Icon } from '../components/Icons';
// must come after LeafletMap (which makes Leaflet global for this plug-in)
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export default function MapView() {
  const { data, ranked, ui, setUI, catName, categories, openDetail, tab } = useApp();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.MarkerClusterGroup | null>(null);
  const fitted = useRef(''); // the filter the map was last zoomed to
  const open = useRef(openDetail);
  open.current = openDetail;

  const all = useMemo(() => activeRestaurants(data), [data]);
  const cat = ui.mapCategory;
  const inCategory = (categoryId: string) => !cat || (cat === '-' ? !catName(categoryId) : categoryId === cat);
  const shown = useMemo(() => all.filter((r) => hasLocation(r) && (ui.mapFilter === 'all' || r.status === ui.mapFilter) && inCategory(r.categoryId)),
    [all, ui.mapFilter, cat, catName]);
  // categories with at least one restaurant on the map (with its count), for the selector
  const catCounts = useMemo(() => {
    const n = new Map<string, number>();
    all.forEach((r) => { if (hasLocation(r)) { const k = catName(r.categoryId) ? r.categoryId : '-'; n.set(k, (n.get(k) ?? 0) + 1); } });
    return n;
  }, [all, catName]);
  const missing = all.filter((r) => !hasLocation(r)).length;
  const missingPending = all.filter((r) => !hasLocation(r) && r.status === 'pendiente').length;

  useEffect(() => {
    fitted.current = '';
    map.current = createMap(el.current!);
    L.control.zoom({ position: 'bottomright' }).addTo(map.current);
    // nearby pins are grouped in a circle with their number (≈500 restaurants in Madrid!)
    layer.current = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 44, spiderfyOnMaxZoom: true,
      iconCreateFunction: (c) => {
        const n = c.getChildCount();
        const size = n < 10 ? 36 : n < 100 ? 42 : 50;
        return L.divIcon({ className: '', html: `<div class="cluster" style="width:${size}px;height:${size}px">${n}</div>`, iconSize: [size, size] });
      }
    }).addTo(map.current);
    // open the restaurant card from the button inside a popup
    map.current.on('popupopen', (e) => {
      const btn = e.popup.getElement()?.querySelector<HTMLButtonElement>('[data-id]');
      btn?.addEventListener('click', () => open.current(btn.dataset.id!));
    });
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const pts: L.LatLngTuple[] = [];
    const markers: L.Marker[] = [];
    for (const r of shown) {
      const x = ranked.get(r.id);
      const visited = r.status === 'visitado';
      const s = x?.score ?? null;
      const icon = visited
        ? pinIcon(s !== null ? score(s) : '✓', s !== null && s >= 9 ? '#FFD166' : '#E8EAF0')
        : pinIcon('', '#FF6B5B', '#fff', 22);
      const p: L.LatLngTuple = [r.lat!, r.lng!];
      pts.push(p);
      const meta = [catName(r.categoryId), place(r)].filter(Boolean).join(' · ');
      markers.push(L.marker(p, { icon, title: r.name }).bindPopup(
        `<div class="pop-name">${esc(r.name)}</div><div style="color:#9AA0AE">${esc(meta)}</div>` +
        `<div style="margin-top:4px">${visited ? (s !== null ? 'Tu nota: <b>' + score(s) + '</b>' + (x?.rank ? ' · #' + x.rank : '') : 'Visitado, sin nota') : 'Por probar'}</div>` +
        `<button class="pop-btn" data-id="${esc(r.id)}">Ver ficha</button>` +
        `<div class="pop-links"><a href="${esc(mapsLink('apple', r.name, r.lat!, r.lng!, false, r.address, place(r)))}" target="_blank" rel="noopener">Mapas</a>` +
        `<a href="${esc(mapsLink('google', r.name, r.lat!, r.lng!, false, r.address, place(r)))}" target="_blank" rel="noopener">Google Maps</a></div>`, { closeButton: true, minWidth: 200, autoPanPaddingTopLeft: [12, 150], autoPanPaddingBottomRight: [12, 60] }));
    }
    g.addLayers(markers);
    // zoom to the pins the first time, and again whenever the filters change (e.g. only "Wine bar")
    const key = ui.mapFilter + '|' + cat;
    if (fitted.current !== key && pts.length) {
      fitted.current = key;
      // wait until the map has its final size, then show all the pins
      setTimeout(() => { if (map.current !== m) return; m.invalidateSize(); m.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 14 }); }, 60);
    }
  }, [shown, ranked, catName, ui.mapFilter, cat]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map" />
      <div className="map-top">
        {missing > 0 && (
          <button className="map-banner" onClick={() => { setUI({ filters: { q: '', chip: 'noloc', categoryId: '', province: '' } }); tab(missingPending ? 'pending' : 'ranking'); }}>
            <span className="missing-dot">!</span>
            <span style={{ flex: 1 }}>{int(missing)} restaurante{missing > 1 ? 's' : ''} sin ubicación · no aparecen en el mapa</span>
            <span aria-hidden="true">›</span>
          </button>
        )}
        <div className="map-filters">
          <div className="seg-mini map-seg">
            {([['all', 'Todos'], ['visitado', 'Probados'], ['pendiente', 'Por probar']] as const).map(([k, l]) => (
              <button key={k} className={ui.mapFilter === k ? 'on' : ''} onClick={() => setUI({ mapFilter: k })}>{l}</button>
            ))}
          </div>
          <label className={'chip-select map-cat' + (cat ? ' on' : '')}>
            <span className="map-cat-label">{cat ? (cat === '-' ? 'Sin categoría' : catName(cat)) : 'Categoría'}</span><Icon name="down" size={14} />
            <select aria-label="Filtrar el mapa por categoría" value={cat} onChange={(e) => setUI({ mapCategory: e.target.value })}>
              <option value="">Todas las categorías</option>
              {categories.filter((c) => catCounts.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name} ({catCounts.get(c.id)})</option>)}
              {catCounts.has('-') && <option value="-">Sin categoría ({catCounts.get('-')})</option>}
              {cat && cat !== '-' && !catCounts.has(cat) && <option value={cat}>{catName(cat)} (0)</option>}
            </select>
          </label>
        </div>
      </div>
      <span className="map-count">{int(shown.length)} en el mapa{cat ? ' · ' + (cat === '-' ? 'sin categoría' : catName(cat)) : ''}</span>
      {cat && !shown.length && <div className="map-empty">Ningún restaurante de esta categoría tiene ubicación todavía.</div>}
    </div>
  );
}
