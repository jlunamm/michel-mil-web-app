import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useApp } from '../AppContext';
import { saveRestaurant } from '../data/store';
import { hasLocation, place } from '../lib/ranking';
import { date, euros, nowIso, pct, score } from '../lib/format';
import { createMap, pinIcon } from '../components/LeafletMap';
import { Icon } from '../components/Icons';
import { Back, Badges, Bar, Brand, MapsSheet } from '../components/Bits';

export default function Detail() {
  const { data, ranked, criteria, catName, ui, back, openForm, openPicker, toast } = useApp();
  const r = data.restaurants.find((x) => x.id === ui.detailId);
  const [sure, setSure] = useState(false);
  const [sheet, setSheet] = useState<null | 'ver' | 'ruta'>(null); // Mapas / Google Maps chooser
  if (!r || r.deleted) return <><Back label="Volver" onClick={back} /><div className="card"><span className="h">Este restaurante ya no existe</span></div></>;

  const x = ranked.get(r.id)!;
  const rated = criteria.filter((c) => typeof r.scores?.[c.id] === 'number');
  const pickLocation = () => openPicker({ target: 'restaurant', restaurantId: r.id, query: [r.name, r.city || r.province].filter(Boolean).join(' ') });
  const info: [string, string][] = ([
    ['Ticket medio', r.price !== null ? euros(r.price) + ' p.p.' : ''],
    ['Tu coste real', r.realCost !== null ? euros(r.realCost) : ''],
    ['Ocasión ideal', r.occasion],
    ['Última visita', r.lastVisit ? date(r.lastVisit) : ''],
    ['Acompañantes', r.companions],
    ['Menú degustación', r.tastingMenu],
    ['Maridaje', r.pairing],
    ['Chef', r.chef],
    ['Grupo', r.group],
    ['País', r.country]
  ] as [string, string][]).filter(([, v]) => v);

  const remove = () => {
    saveRestaurant({ ...r, deleted: true, updatedAt: nowIso() });
    back();
    toast({ text: 'Restaurante eliminado', undo: () => saveRestaurant({ ...r, deleted: false, updatedAt: nowIso() }) });
  };

  return (
    <>
      <div className="row" style={{ paddingTop: 'calc(8px + var(--safe-top))' }}>
        <Back label="Volver" onClick={back} />
        <Brand />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px' }}>
        <h1 className="title" style={{ fontSize: 32 }}>{r.name}</h1>
        <span className="small" style={{ fontSize: 13 }}>{[catName(r.categoryId) || 'Sin categoría', place(r)].join(' · ')}</span>
        <div className="badges" style={{ marginTop: 4 }}>
          {x.rank && <span className="badge-plain">#{x.rank} del ranking</span>}
          {r.status === 'pendiente' && <span className="badge-plain">Por probar</span>}
        </div>
        <Badges r={r} />
      </div>

      {hasLocation(r) ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          <button className="map-tap" aria-label="Abrir la ubicación en Mapas o Google Maps" onClick={() => setSheet('ver')}>
            <MiniMap lat={r.lat!} lng={r.lng!} />
            <span className="map-tap-hint"><Icon name="map" size={14} />Abrir en…</span>
          </button>
          <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="small" style={{ flex: 1, fontSize: 13, color: 'var(--text-2)', background: 'none', padding: 0, textAlign: 'left', lineHeight: 1.4 }} onClick={() => setSheet('ver')}>{r.address || 'Ubicación guardada'}</button>
            <button className="btn-soft" style={{ padding: '0 12px' }} onClick={pickLocation}>Cambiar</button>
          </div>
        </div>
      ) : (
        <button className="alert-card" onClick={pickLocation}>
          <span className="t"><span className="missing-dot">!</span>Falta ubicación</span>
          <span className="small" style={{ color: '#E6B7B7', lineHeight: 1.5 }}>Este restaurante no aparece en el mapa. Toca aquí para buscar su dirección y colocarlo.</span>
        </button>
      )}

      <div className="card" style={{ gap: 14 }}>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="label">{rated.length ? 'Puntuación ponderada' : 'Tu nota'}</span>
            <span className="small">{rated.length ? rated.length + ' de ' + criteria.length + ' criterios puntuados' : x.score !== null ? 'Nota directa, sin desglose' : 'Todavía sin nota'}</span>
          </div>
          <span className="big" style={{ fontSize: 60, color: x.score !== null && x.score >= 9 ? 'var(--mil)' : 'var(--text)' }}>{score(x.score)}</span>
        </div>
        {rated.map((c) => {
          const v = r.scores[c.id];
          return (
            <div key={c.id} className="crit-row">
              <span className="n">{c.name}</span><span className="w">{pct(c.weight)}</span>
              <Bar pct={v * 10} color={v >= 9.5 ? 'var(--mil)' : 'var(--blue)'} />
              <span className="v">{score(v)}</span>
            </div>
          );
        })}
        {x.score === null && <button className="btn btn-soft" onClick={() => openForm(r)}>Puntuar</button>}
      </div>

      {r.dishes && <div className="card"><span className="label">Platos imprescindibles</span><span className="text-block">{r.dishes}</span></div>}
      {r.notes && <div className="card"><span className="label">Observaciones</span><span className="text-block">{r.notes}</span></div>}
      {info.length > 0 && <div className="info-grid">{info.map(([k, v]) => <div key={k} className="info"><span>{k}</span><span>{v}</span></div>)}</div>}

      <div style={{ display: 'flex', gap: 10 }}>
        {hasLocation(r) && (
          <button className="btn btn-outline" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={() => setSheet('ruta')}>
            <Icon name="route" size={18} />Cómo llegar
          </button>
        )}
        <button className="btn btn-primary" style={{ flex: 1, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={() => openForm(r)}>
          <Icon name="edit" size={18} />Editar
        </button>
      </div>
      {r.status === 'pendiente' && (
        <button className="btn btn-soft" onClick={() => openForm({ ...r, status: 'visitado' })}>Ya he ido: marcar como visitado y puntuar</button>
      )}
      {!sure
        ? <button className="back" style={{ alignSelf: 'center', color: 'var(--danger)', fontWeight: 600 }} onClick={() => setSure(true)}><Icon name="trash" size={16} />Eliminar restaurante</button>
        : <div className="note">¿Eliminar «{r.name}»? Podrás deshacerlo justo después, o recuperarlo desmarcando «deleted» en la hoja.
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn btn-soft" style={{ flex: 1 }} onClick={() => setSure(false)}>Cancelar</button>
              <button className="btn btn-soft" style={{ flex: 1, background: 'var(--danger)', color: 'var(--bg)' }} onClick={remove}>Eliminar</button>
            </div>
          </div>}
      {sheet && hasLocation(r) && <MapsSheet name={r.name} lat={r.lat!} lng={r.lng!} address={r.address} town={[r.city, r.province].filter(Boolean).join(', ')} route={sheet === 'ruta'} onClose={() => setSheet(null)} />}
    </>
  );
}

function MiniMap({ lat, lng }: { lat: number; lng: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const m = createMap(el.current!, { dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false });
    m.setView([lat, lng], 15);
    L.marker([lat, lng], { icon: pinIcon('', '#FFD166', '#0E1014', 30), interactive: false }).addTo(m);
    return () => { m.remove(); };
  }, [lat, lng]);
  return <div ref={el} style={{ height: 150, position: 'relative', pointerEvents: 'none' }} />;
}
