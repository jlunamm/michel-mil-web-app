import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { useApp } from '../AppContext';
import { activeRestaurants, hasLocation, place } from '../lib/ranking';
import { int, score } from '../lib/format';
import { createMap, pinIcon } from '../components/LeafletMap';
// must come after LeafletMap (which makes Leaflet global for this plug-in)
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export default function MapView() {
  const { data, ranked, ui, setUI, catName, openDetail, tab } = useApp();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.MarkerClusterGroup | null>(null);
  const fitted = useRef(false);
  const open = useRef(openDetail);
  open.current = openDetail;

  const all = useMemo(() => activeRestaurants(data), [data]);
  const shown = useMemo(() => all.filter((r) => hasLocation(r) && (ui.mapFilter === 'all' || r.status === ui.mapFilter)), [all, ui.mapFilter]);
  const missing = all.filter((r) => !hasLocation(r)).length;
  const missingPending = all.filter((r) => !hasLocation(r) && r.status === 'pendiente').length;

  useEffect(() => {
    fitted.current = false;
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
        `<button class="pop-btn" data-id="${esc(r.id)}">Ver ficha</button>`, { closeButton: true, minWidth: 200, autoPanPaddingTopLeft: [12, 150], autoPanPaddingBottomRight: [12, 60] }));
    }
    g.addLayers(markers);
    if (!fitted.current && pts.length) {
      fitted.current = true;
      // wait until the map has its final size, then show all the pins
      setTimeout(() => { if (map.current !== m) return; m.invalidateSize(); m.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 14 }); }, 60);
    }
  }, [shown, ranked, catName]);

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
        <div className="seg-mini map-seg">
          {([['all', 'Todos'], ['visitado', 'Probados'], ['pendiente', 'Por probar']] as const).map(([k, l]) => (
            <button key={k} className={ui.mapFilter === k ? 'on' : ''} onClick={() => setUI({ mapFilter: k })}>{l}</button>
          ))}
        </div>
      </div>
      <span className="map-count">{int(shown.length)} en el mapa</span>
    </div>
  );
}
