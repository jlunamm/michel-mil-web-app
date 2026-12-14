import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useApp } from '../AppContext';
import { saveRestaurant } from '../data/store';
import { reverse, search, shortAddress, type Place } from '../lib/geo';
import { nowIso } from '../lib/format';
import { createMap, pinIcon } from '../components/LeafletMap';
import { Icon } from '../components/Icons';
import { Back } from '../components/Bits';

/**
 * Full-screen map to choose the exact location of a restaurant:
 * search an address or the restaurant's name, then tap the map or drag the pin to fine-tune it.
 */
export default function LocationPicker() {
  const { ui, setUI, data, toast } = useApp();
  const p = ui.picker!;
  const target = p.target === 'form' ? ui.form!.draft : data.restaurants.find((r) => r.id === p.restaurantId)!;
  const [q, setQ] = useState(p.query);
  const [results, setResults] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(target.lat !== null && target.lng !== null ? { lat: target.lat, lng: target.lng } : null);
  const [found, setFound] = useState<Place | null>(null);
  const [address, setAddress] = useState(target.address);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const place = useRef<(lat: number, lng: number, fromMap: boolean) => void>(() => {});

  // a point was chosen (search result, tap, drag or "my location")
  place.current = async (lat: number, lng: number, fromMap: boolean) => {
    setPos({ lat, lng });
    setError('');
    if (!fromMap) return;
    try {
      const r = await reverse(lat, lng);
      if (r) { setFound(r); setAddress(shortAddress(r.label)); }
    } catch (e) { setError((e as Error).message); }
  };

  useEffect(() => {
    const m = createMap(el.current!);
    L.control.zoom({ position: 'topright' }).addTo(m);
    map.current = m;
    m.on('click', (e: L.LeafletMouseEvent) => place.current(e.latlng.lat, e.latlng.lng, true));
    if (target.lat !== null && target.lng !== null) m.setView([target.lat, target.lng], 17);
    else if (p.query.trim()) runSearch(p.query);
    return () => { m.remove(); map.current = null; marker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the pin where the chosen point is
  useEffect(() => {
    const m = map.current;
    if (!m || !pos) return;
    if (!marker.current) {
      marker.current = L.marker([pos.lat, pos.lng], { draggable: true, icon: pinIcon('', '#FFD166', '#0E1014', 34) }).addTo(m);
      marker.current.on('dragend', () => { const ll = marker.current!.getLatLng(); place.current(ll.lat, ll.lng, true); });
    } else marker.current.setLatLng([pos.lat, pos.lng]);
  }, [pos]);

  async function runSearch(text: string) {
    if (!text.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await search(text);
      setResults(r);
      if (!r.length) setError('No se ha encontrado nada. Prueba con la calle y el pueblo, o toca el mapa.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  function choose(r: Place) {
    setFound(r);
    setAddress(shortAddress(r.label));
    setResults(null);
    place.current(r.lat, r.lng, false);
    map.current?.setView([r.lat, r.lng], 17);
  }

  function locateMe() {
    if (!navigator.geolocation) { setError('Este móvil no permite saber la ubicación.'); return; }
    navigator.geolocation.getCurrentPosition(
      (g) => { map.current?.setView([g.coords.latitude, g.coords.longitude], 17); place.current(g.coords.latitude, g.coords.longitude, true); },
      () => setError('No se ha podido obtener tu ubicación. Revisa el permiso de ubicación de Safari.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function confirm() {
    if (!pos) return;
    const patch = {
      lat: Math.round(pos.lat * 1e6) / 1e6, lng: Math.round(pos.lng * 1e6) / 1e6, address: address.trim(),
      // fill the town, province and country only where they are still empty
      city: target.city || found?.city || '', province: target.province || found?.province || '', country: target.country || found?.country || ''
    };
    if (p.target === 'form') {
      setUI({ picker: null, form: { ...ui.form!, draft: { ...ui.form!.draft, ...patch } } });
    } else {
      saveRestaurant({ ...target, ...patch, updatedAt: nowIso() });
      setUI({ picker: null });
      toast({ text: 'Ubicación guardada' });
    }
  }

  return (
    <div className="picker" role="dialog" aria-label="Elegir ubicación">
      <div className="picker-head">
        <div className="row">
          <Back label="Cancelar" onClick={() => setUI({ picker: null })} />
          <span className="small" style={{ textAlign: 'right' }}>{target.name || 'Nuevo restaurante'}</span>
        </div>
        <h2 className="title" style={{ fontSize: 24 }}>Ubicación exacta</h2>
        <form className="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); runSearch(q); }}>
          <Icon name="search" size={18} />
          <input aria-label="Buscar dirección o restaurante" placeholder="Dirección o nombre y pueblo" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
          <button type="submit" style={{ color: 'var(--text)', fontWeight: 700, fontSize: 14 }}>{busy ? '…' : 'Buscar'}</button>
        </form>
        {error && <div className="error-box">{error}</div>}
      </div>
      {results && results.length > 0 && (
        <div className="picker-results">
          {results.map((r, i) => (
            <button key={i} className="result" onClick={() => choose(r)}>
              <span style={{ color: 'var(--michel)', paddingTop: 2 }}><Icon name="pin" size={18} /></span>
              <span><b>{r.name || shortAddress(r.label).split(',')[0]}</b>{shortAddress(r.label)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="picker-map">
        <div ref={el} className="map" />
        <span className="crosshair-hint">{pos ? 'Arrastra el pin o toca el mapa para afinar' : 'Busca arriba o toca el mapa'}</span>
        <button className="locate-btn" aria-label="Usar mi ubicación" onClick={locateMe}><Icon name="locate" /></button>
      </div>
      <div className="picker-foot">
        <label className="form-row">
          <span className="label">Dirección</span>
          <input className="field field-sm" value={address} placeholder={pos ? 'Calle, número, pueblo' : 'Elige un punto en el mapa'} onChange={(e) => setAddress(e.target.value)} />
        </label>
        <button className="btn btn-primary" disabled={!pos} onClick={confirm}>Guardar ubicación</button>
        <span className="small center">Direcciones: © OpenStreetMap (Nominatim)</span>
      </div>
    </div>
  );
}
