import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { GOAL, activeRestaurants, hasLocation } from '../lib/ranking';
import { int, score } from '../lib/format';
import { Bar } from '../components/Bits';

/** "La guía": statistics of the whole list. */
export default function Guide() {
  const { data, ranked, catName, openDetail, setUI, tab } = useApp();
  const s = useMemo(() => {
    const all = activeRestaurants(data);
    const madrid = all.filter((r) => r.province === 'Madrid').length;
    const spain = all.filter((r) => r.country === 'España').length - madrid;
    const abroad = all.filter((r) => r.country && r.country !== 'España').length;
    const count = (f: (k: string) => string) => {
      const m = new Map<string, number>();
      all.forEach((r) => { const k = f(r.id); if (k) m.set(k, (m.get(k) ?? 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
    };
    const byId = new Map(all.map((r) => [r.id, r]));
    const top = [...ranked.values()].filter((x) => x.rank !== null && !x.r.deleted).sort((a, b) => a.rank! - b.rank!).slice(0, 5);
    const scores = top.length ? [...ranked.values()].filter((x) => x.rank !== null).map((x) => x.score!) : [];
    return {
      total: all.length,
      visited: all.filter((r) => r.status === 'visitado').length,
      pending: all.filter((r) => r.status === 'pendiente').length,
      noLoc: all.filter((r) => !hasLocation(r)).length,
      noCat: all.filter((r) => !catName(r.categoryId)).length,
      goals: [['Madrid', madrid, 'var(--michel)'], ['España (sin Madrid)', spain, 'var(--mil)'], ['Extranjero', abroad, 'var(--blue)']] as [string, number, string][],
      michelin: all.filter((r) => /estrella/.test(r.michelin)).length,
      three: all.filter((r) => r.michelin === '3 estrellas').length,
      repsol: all.filter((r) => /sol/.test(r.repsol) && r.repsol !== 'Solete').length,
      threeSoles: all.filter((r) => r.repsol === '3 soles').length,
      cats: count((id) => catName(byId.get(id)!.categoryId)).slice(0, 10),
      provinces: count((id) => byId.get(id)!.province).slice(0, 6),
      top,
      avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null
    };
  }, [data, ranked, catName]);
  const maxCat = s.cats[0]?.[1] ?? 1;

  return (
    <>
      <div className="card" style={{ padding: 20, gap: 14 }}>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="label">La guía Michelmil quinientos</span>
            <span className="small">Objetivo: {GOAL} por zona</span>
          </div>
          <span className="big" style={{ fontSize: 56 }}>{int(s.total)}</span>
        </div>
        {s.goals.map(([n, v, c]) => (
          <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row" style={{ fontSize: 13 }}><span style={{ fontWeight: 600 }}>{n}</span><span className="small" style={{ fontSize: 13 }}>{int(v)} / {GOAL}{v < GOAL ? ' · faltan ' + int(GOAL - v) : ' · ¡conseguido!'}</span></div>
            <Bar pct={(v / GOAL) * 100} color={c} height={10} />
          </div>
        ))}
      </div>

      <div className="grid2">
        <Tile label="Probados" value={int(s.visited)} sub={s.avg !== null ? 'nota media ' + score(s.avg) : 'aún sin notas'} onClick={() => tab('ranking')} />
        <Tile label="Por probar" value={int(s.pending)} sub="en tu lista" onClick={() => tab('pending')} />
        <Tile label="Con estrella Michelin" value={int(s.michelin)} sub={int(s.three) + ' con tres estrellas'} color="var(--michel)" />
        <Tile label="Con soles Repsol" value={int(s.repsol)} sub={int(s.threeSoles) + ' con tres soles'} color="var(--mil)" />
        <Tile label="Sin ubicación" value={int(s.noLoc)} sub="toca para colocarlos" color={s.noLoc ? '#FFB4AB' : undefined}
          onClick={() => { setUI({ filters: { q: '', chip: 'noloc', categoryId: '', province: '' } }); tab('pending'); }} />
        <Tile label="Sin categoría" value={int(s.noCat)} sub="pendientes de clasificar"
          onClick={() => { setUI({ filters: { q: '', chip: 'all', categoryId: '-', province: '' } }); tab('pending'); }} />
      </div>

      {s.top.length > 0 && (
        <div className="card" style={{ gap: 0 }}>
          <span className="label" style={{ paddingBottom: 8 }}>Tu top 5</span>
          {s.top.map((x) => (
            <button key={x.r.id} className="list-row" style={{ background: 'none', padding: '10px 0', textAlign: 'left' }} onClick={() => openDetail(x.r.id)}>
              <span className="r-rank" style={{ width: 24 }}>{x.rank}</span>
              <span style={{ flex: 1, fontWeight: 600 }}>{x.r.name}</span>
              <span className="big" style={{ fontSize: 18, color: x.score! >= 9 ? 'var(--mil)' : 'var(--text)' }}>{score(x.score)}</span>
            </button>
          ))}
        </div>
      )}

      {s.cats.length > 0 && (
        <div className="card" style={{ gap: 10 }}>
          <span className="label">Por categoría</span>
          {s.cats.map(([n, v]) => (
            <div key={n} className="crit-row"><span className="n" style={{ width: 140 }}>{n}</span><Bar pct={(v / maxCat) * 100} /><span className="v">{v}</span></div>
          ))}
        </div>
      )}

      {s.provinces.length > 0 && (
        <div className="card" style={{ gap: 0 }}>
          <span className="label" style={{ paddingBottom: 8 }}>Provincias con más restaurantes</span>
          {s.provinces.map(([n, v]) => <div key={n} className="list-row row"><span>{n}</span><span style={{ fontWeight: 700 }}>{int(v)}</span></div>)}
        </div>
      )}
    </>
  );
}

function Tile({ label, value, sub, color, onClick }: { label: string; value: string; sub: string; color?: string; onClick?: () => void }) {
  const inner = <>
    <span className="small" style={{ fontWeight: 600 }}>{label}</span>
    <span className="big" style={{ fontSize: 28, color: color ?? 'var(--text)', lineHeight: 1.1 }}>{value}</span>
    <span className="small">{sub}</span>
  </>;
  return onClick
    ? <button className="card" style={{ padding: 16, gap: 6, borderRadius: 20, textAlign: 'left' }} onClick={onClick}>{inner}</button>
    : <div className="card" style={{ padding: 16, gap: 6, borderRadius: 20 }}>{inner}</div>;
}
