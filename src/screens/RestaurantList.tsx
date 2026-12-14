import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, type Chip } from '../AppContext';
import { activeRestaurants, hasLocation, matches, place } from '../lib/ranking';
import { int, score } from '../lib/format';
import { Icon } from '../components/Icons';
import { Badges, Empty, MissingPin } from '../components/Bits';
import type { Restaurant } from '../types';

const PAGE = 60;

/** Search box + filter chips, shown in the header of Ranking and Por probar. */
export function ListFilters() {
  const { data, ui, setUI, categories, catName } = useApp();
  const f = ui.filters;
  const set = (patch: Partial<typeof f>) => setUI({ filters: { ...f, ...patch } });
  const status = ui.screen === 'ranking' ? 'visitado' : 'pendiente';
  const mine = activeRestaurants(data).filter((r) => r.status === status);
  const noLoc = mine.filter((r) => !hasLocation(r)).length;
  const provinces = useMemo(() => {
    const n = new Map<string, number>();
    activeRestaurants(data).forEach((r) => { if (r.province) n.set(r.province, (n.get(r.province) ?? 0) + 1); });
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map((x) => x[0]);
  }, [data]);
  const chips: { k: Chip; label: string; n?: number; alert?: boolean }[] = [
    { k: 'all', label: 'Todos' },
    { k: 'noloc', label: 'Sin ubicación', n: noLoc, alert: true },
    { k: 'michelin', label: 'Michelin' },
    { k: 'repsol', label: 'Repsol' },
    { k: 'new', label: 'Nuevos' }
  ];

  return (
    <>
      <label className="search">
        <Icon name="search" size={18} />
        <input aria-label="Buscar" placeholder={'Buscar entre ' + int(activeRestaurants(data).length) + ' restaurantes'} value={f.q}
          onChange={(e) => set({ q: e.target.value })} enterKeyHint="search" />
        {f.q && <button aria-label="Borrar búsqueda" onClick={() => set({ q: '' })}><Icon name="close" size={18} /></button>}
      </label>
      <div className="chips hide-scroll">
        {chips.map((c) => (c.k === 'noloc' && !c.n ? null : (
          <button key={c.k} className={'chip' + (f.chip === c.k ? ' on' : '') + (c.alert ? ' alert' : '')} onClick={() => set({ chip: f.chip === c.k && c.k !== 'all' ? 'all' : c.k })}>
            {c.label}{c.n !== undefined && <span className="n">{int(c.n)}</span>}
          </button>
        )))}
        <label className={'chip-select' + (f.categoryId ? ' on' : '')}>
          {f.categoryId ? catName(f.categoryId) || 'Sin categoría' : 'Categoría'}<Icon name="down" size={14} />
          <select aria-label="Categoría" value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">Todas las categorías</option>
            <option value="-">Sin categoría</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={'chip-select' + (f.province ? ' on' : '')}>
          {f.province || 'Provincia'}<Icon name="down" size={14} />
          <select aria-label="Provincia" value={f.province} onChange={(e) => set({ province: e.target.value })}>
            <option value="">Todas las provincias</option>
            {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>
    </>
  );
}

export default function RestaurantList() {
  const { data, ranked, ui, catName, openDetail, openPicker, openForm, setUI } = useApp();
  const status = ui.screen === 'ranking' ? 'visitado' : 'pendiente';
  const f = ui.filters;
  const [sort, setSort] = useState<'az' | 'recent'>('az');
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const keep = (r: Restaurant) => r.status === status
      && (f.chip !== 'noloc' || !hasLocation(r))
      && (f.chip !== 'michelin' || !!r.michelin)
      && (f.chip !== 'repsol' || !!r.repsol)
      && (f.chip !== 'new' || r.isNew)
      && (!f.categoryId || (f.categoryId === '-' ? !catName(r.categoryId) : r.categoryId === f.categoryId))
      && (!f.province || r.province === f.province)
      && matches(r, f.q, catName(r.categoryId));
    const rows = activeRestaurants(data).filter(keep);
    if (status === 'visitado') {
      return rows.sort((a, b) => {
        const ra = ranked.get(a.id)!, rb = ranked.get(b.id)!;
        if (ra.rank !== null && rb.rank !== null) return ra.rank - rb.rank;
        if (ra.rank !== null) return -1;
        if (rb.rank !== null) return 1;
        return a.name.localeCompare(b.name, 'es');
      });
    }
    return sort === 'az' ? rows.sort((a, b) => a.name.localeCompare(b.name, 'es')) : rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name, 'es'));
  }, [data, ranked, status, f, sort, catName]);

  // show the list in pages of 60 (1.000 cards at once would be slow on a phone)
  useEffect(() => { setLimit(PAGE); }, [status, f, sort]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setLimit((l) => l + PAGE); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [list.length, limit]);

  const filtered = f.q || f.chip !== 'all' || f.categoryId || f.province;
  const total = activeRestaurants(data).filter((r) => r.status === status).length;

  if (!total) return status === 'visitado'
    ? <Empty title="Aún no hay restaurantes puntuados" text="Pulsa + para añadir uno, o abre uno de Por probar y márcalo como visitado con su nota." />
    : <Empty title="Nada por probar" text="Pulsa + y elige «Por probar» para guardar sitios a los que quieres ir." />;

  return (
    <>
      <div className="row" style={{ padding: '0 4px', minHeight: 34 }}>
        <span className="small">
          {int(list.length)}{filtered ? ' de ' + int(total) : ''} · {status === 'visitado' ? 'ordenados por tu nota' : sort === 'az' ? 'de la A a la Z' : 'los últimos añadidos primero'}
        </span>
        {status === 'pendiente' && (
          <div className="seg-mini">
            <button className={sort === 'az' ? 'on' : ''} onClick={() => setSort('az')}>A–Z</button>
            <button className={sort === 'recent' ? 'on' : ''} onClick={() => setSort('recent')}>Recientes</button>
          </div>
        )}
      </div>
      {!list.length && (
        <Empty title="Ningún restaurante coincide" text="Prueba con otra búsqueda o quita algún filtro.">
          <button className="btn btn-soft" onClick={() => setUI({ filters: { q: '', chip: 'all', categoryId: '', province: '' } })}>Quitar filtros</button>
        </Empty>
      )}
      {list.slice(0, limit).map((r) => {
        const x = ranked.get(r.id)!;
        const cat = catName(r.categoryId);
        return (
          <div key={r.id} className="r-card" role="button" tabIndex={0} onClick={() => openDetail(r.id)} onKeyDown={(e) => e.key === 'Enter' && openDetail(r.id)}>
            {status === 'visitado' ? <span className="r-rank">{x.rank ?? '·'}</span> : <span style={{ width: 4 }} />}
            <div className="r-body">
              <span className="r-name">{r.name}</span>
              <span className="r-meta">{[cat, place(r)].filter(Boolean).join(' · ')}</span>
              <Badges r={r} terrace={false} />
            </div>
            <div className="r-side">
              {!hasLocation(r) && <MissingPin onClick={() => openPicker({ target: 'restaurant', restaurantId: r.id, query: [r.name, r.city || r.province].filter(Boolean).join(' ') })} />}
              {status === 'visitado'
                ? x.score !== null
                  ? <div className="r-score"><b style={{ color: x.score >= 9 ? 'var(--mil)' : 'var(--text)' }}>{score(x.score)}</b><span>/ 10</span></div>
                  : <button className="pill" onClick={(e) => { e.stopPropagation(); openForm(r); }}>Puntuar</button>
                : null}
            </div>
          </div>
        );
      })}
      {limit < list.length && <div ref={sentinel}><button className="list-more" style={{ width: '100%' }} onClick={() => setLimit(limit + PAGE)}>Mostrar más ({int(list.length - limit)})</button></div>}
    </>
  );
}
