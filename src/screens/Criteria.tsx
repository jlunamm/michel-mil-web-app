import { useState } from 'react';
import { useApp } from '../AppContext';
import { saveCriterion, saveMany } from '../data/store';
import { activeRestaurants } from '../lib/ranking';
import { newId } from '../lib/id';
import { int, nowIso, pct } from '../lib/format';
import { Icon } from '../components/Icons';
import { Back, Bar, Stepper } from '../components/Bits';
import type { Criterion, Op } from '../types';

const STEP = 2.5;

export default function Criteria() {
  const { data, criteria, back, toast } = useApp();
  const [name, setName] = useState('');
  const [weight, setWeight] = useState<number | null>(10);
  const [edit, setEdit] = useState('');
  const total = criteria.reduce((a, c) => a + c.weight, 0);
  const rated = activeRestaurants(data).filter((r) => criteria.some((c) => typeof r.scores?.[c.id] === 'number')).length;

  const setW = (c: Criterion, w: number) => saveCriterion({ ...c, weight: w, updatedAt: nowIso() });

  function add() {
    const n = name.trim();
    if (!n) return;
    if (criteria.some((c) => c.name.toLowerCase() === n.toLowerCase())) { toast({ text: 'Ya existe un criterio con ese nombre', error: true }); return; }
    const now = nowIso();
    const order = Math.max(0, ...criteria.map((c) => c.order)) + 1;
    saveCriterion({ id: newId('crit-'), name: n, weight: weight ?? 0, description: '', order, createdAt: now, updatedAt: now, deleted: false });
    setName('');
    toast({ text: 'Criterio «' + n + '» añadido' });
  }

  /** Scale all weights so that they add up to 100 % (rounded to 0,5). */
  function normalise() {
    if (!total) return;
    const now = nowIso();
    const ops: Op[] = criteria.map((c) => ({ kind: 'criterion', row: { ...c, weight: Math.round((c.weight / total) * 200) / 2, updatedAt: now } }));
    saveMany(ops);
  }

  return (
    <>
      <Back label="Volver" onClick={back} />
      <div className="card" style={{ gap: 10 }}>
        <div className="row"><span className="label">Suma de los pesos</span><span className="big" style={{ fontSize: 28, color: Math.abs(total - 100) < 0.01 ? 'var(--ok)' : 'var(--mil)' }}>{pct(total)}</span></div>
        <div className="bar" style={{ height: 10, gap: 2 }}>
          {criteria.filter((c) => c.weight > 0).map((c, i) => <div key={c.id} title={c.name} style={{ width: (c.weight / Math.max(total, 100)) * 100 + '%', background: ['#FF6B5B', '#FFD166', '#5B8CFF', '#3DDC97', '#A78BFA', '#FF9F43', '#FF6FA8', '#8CE2F8'][i % 8] }} />)}
        </div>
        <span className="small" style={{ lineHeight: 1.5 }}>
          La nota es la media ponderada de los criterios que hayas puntuado. Los pesos no tienen que sumar exactamente 100 %: la nota se ajusta sola. Al cambiar un peso se recalcula el ranking de {int(rated)} restaurante{rated === 1 ? '' : 's'} con desglose.
        </span>
        {total > 0 && Math.abs(total - 100) >= 0.01 && <button className="btn btn-soft" onClick={normalise}>Ajustar para que sumen 100 %</button>}
      </div>

      {criteria.map((c) => edit === c.id
        ? <EditCriterion key={c.id} c={c} close={() => setEdit('')} />
        : (
          <div key={c.id} className="card" style={{ gap: 10, padding: '14px 16px' }}>
            <div className="row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={{ fontWeight: 700, fontSize: 16 }}>{c.name}</span>
                {c.description && <span className="small">{c.description}</span>}
              </div>
              <button className="mini-btn" aria-label={'Editar ' + c.name} onClick={() => setEdit(c.id)}><Icon name="edit" size={18} /></button>
            </div>
            <div className="row">
              <Bar pct={total ? (c.weight / total) * 100 : 0} color="var(--mil)" />
              <Stepper value={c.weight} onChange={(v) => setW(c, v ?? 0)} step={STEP} min={0} max={100} format={pct} />
            </div>
          </div>
        ))}

      <span className="label" style={{ paddingTop: 8 }}>Añadir criterio</span>
      <div className="card" style={{ gap: 12 }}>
        <input className="field field-sm" placeholder="p. ej. Postres, Pan, Música…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <div className="row"><span className="small">Peso</span><Stepper value={weight} onChange={setWeight} step={STEP} min={0} max={100} format={pct} /></div>
        <button className="btn btn-primary" disabled={!name.trim()} onClick={add}>Añadir criterio</button>
      </div>
    </>
  );
}

function EditCriterion({ c, close }: { c: Criterion; close: () => void }) {
  const { data, toast } = useApp();
  const [name, setName] = useState(c.name);
  const [desc, setDesc] = useState(c.description);
  const [del, setDel] = useState(false);
  const used = activeRestaurants(data).filter((r) => typeof r.scores?.[c.id] === 'number').length;
  return (
    <div className="card" style={{ gap: 10, padding: '14px 16px' }}>
      <input className="field field-sm" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del criterio" />
      <input className="field field-sm" placeholder="Descripción (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
      {!del ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-soft" style={{ flex: 1 }} onClick={close}>Cancelar</button>
          <button className="mini-btn" aria-label="Eliminar criterio" style={{ minWidth: 44, minHeight: 44, color: 'var(--danger)' }} onClick={() => setDel(true)}><Icon name="trash" size={18} /></button>
          <button className="btn btn-soft" style={{ flex: 1, background: 'var(--text)', color: 'var(--bg)' }} disabled={!name.trim()}
            onClick={() => { saveCriterion({ ...c, name: name.trim(), description: desc.trim(), updatedAt: nowIso() }); close(); }}>Guardar</button>
        </div>
      ) : (
        <div className="note" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span>¿Eliminar «{c.name}»? {used ? `Sus notas en ${int(used)} restaurante${used > 1 ? 's' : ''} dejarán de contar para el ranking (no se borran de la hoja).` : 'Ningún restaurante tiene nota en este criterio.'}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-soft" style={{ flex: 1 }} onClick={() => setDel(false)}>Cancelar</button>
            <button className="btn btn-soft" style={{ flex: 1, background: 'var(--danger)', color: 'var(--bg)' }}
              onClick={() => { saveCriterion({ ...c, deleted: true, updatedAt: nowIso() }); toast({ text: 'Criterio eliminado' }); close(); }}>Eliminar</button>
          </div>
        </div>
      )}
    </div>
  );
}
