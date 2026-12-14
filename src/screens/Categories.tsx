import { useMemo, useState } from 'react';
import { useApp } from '../AppContext';
import { saveCategory, saveMany } from '../data/store';
import { activeRestaurants } from '../lib/ranking';
import { newId } from '../lib/id';
import { int, nowIso } from '../lib/format';
import { Icon } from '../components/Icons';
import { Back } from '../components/Bits';
import type { Category, Op } from '../types';

export default function Categories() {
  const { data, categories, back, toast } = useApp();
  const [name, setName] = useState('');
  const [open, setOpen] = useState('');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    activeRestaurants(data).forEach((r) => m.set(r.categoryId, (m.get(r.categoryId) ?? 0) + 1));
    return m;
  }, [data]);

  function add() {
    const n = name.trim();
    if (!n) return;
    if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase())) { toast({ text: 'Ya existe una categoría con ese nombre', error: true }); return; }
    const now = nowIso();
    saveCategory({ id: newId('cat-'), name: n, description: '', order: categories.length + 1, createdAt: now, updatedAt: now, deleted: false });
    setName('');
    toast({ text: 'Categoría «' + n + '» creada' });
  }

  return (
    <>
      <Back label="Ajustes" onClick={back} />
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="field" placeholder="Nueva categoría" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="btn btn-primary" style={{ height: 52, padding: '0 18px' }} disabled={!name.trim()} onClick={add}>Añadir</button>
      </div>
      <span className="small" style={{ padding: '0 4px' }}>Toca una categoría para cambiar su nombre o su descripción, o para eliminarla.</span>
      <div className="card" style={{ padding: '4px 16px', gap: 0 }}>
        {categories.map((c) => open === c.id
          ? <EditCategory key={c.id} c={c} count={counts.get(c.id) ?? 0} close={() => setOpen('')} />
          : (
            <button key={c.id} className="edit-row" style={{ background: 'none', width: '100%', textAlign: 'left' }} onClick={() => setOpen(c.id)}>
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={{ fontWeight: 600 }}>{c.name}</span>
                {c.description && <span className="small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.description}</span>}
              </span>
              <span className="small">{int(counts.get(c.id) ?? 0)}</span>
              <span style={{ color: 'var(--muted)' }}><Icon name="edit" size={18} /></span>
            </button>
          ))}
        {!categories.length && <span className="small" style={{ padding: '12px 0' }}>Aún no hay categorías.</span>}
      </div>
    </>
  );
}

function EditCategory({ c, count, close }: { c: Category; count: number; close: () => void }) {
  const { data, categories, toast } = useApp();
  const [name, setName] = useState(c.name);
  const [desc, setDesc] = useState(c.description);
  const [del, setDel] = useState(false);
  const [moveTo, setMoveTo] = useState('');

  function save() {
    if (!name.trim()) return;
    saveCategory({ ...c, name: name.trim(), description: desc.trim(), updatedAt: nowIso() });
    close();
  }
  function remove() {
    const now = nowIso();
    const ops: Op[] = [{ kind: 'category', row: { ...c, deleted: true, updatedAt: now } }];
    // its restaurants go to the chosen category (or stay without category)
    activeRestaurants(data).filter((r) => r.categoryId === c.id).forEach((r) => ops.push({ kind: 'restaurant', row: { ...r, categoryId: moveTo, updatedAt: now } }));
    saveMany(ops);
    toast({ text: 'Categoría «' + c.name + '» eliminada' });
    close();
  }

  return (
    <div className="edit-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10, padding: '14px 0' }}>
      <input className="field field-sm" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre" />
      <textarea className="field" rows={2} style={{ minHeight: 70 }} placeholder="Descripción (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
      {!del ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-soft" style={{ flex: 1 }} onClick={close}>Cancelar</button>
          <button className="mini-btn" aria-label="Eliminar categoría" style={{ minWidth: 44, minHeight: 44, color: 'var(--danger)' }} onClick={() => setDel(true)}><Icon name="trash" size={18} /></button>
          <button className="btn btn-soft" style={{ flex: 1, background: 'var(--text)', color: 'var(--bg)' }} disabled={!name.trim()} onClick={save}>Guardar</button>
        </div>
      ) : (
        <div className="note" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {count ? <>
            <span>{int(count)} restaurante{count > 1 ? 's tienen' : ' tiene'} esta categoría. ¿Dónde los pongo?</span>
            <select className="field field-sm" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              <option value="">Sin categoría</option>
              {categories.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </> : <span>¿Eliminar la categoría «{c.name}»? No la usa ningún restaurante.</span>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-soft" style={{ flex: 1 }} onClick={() => setDel(false)}>Cancelar</button>
            <button className="btn btn-soft" style={{ flex: 1, background: 'var(--danger)', color: 'var(--bg)' }} onClick={remove}>Eliminar</button>
          </div>
        </div>
      )}
    </div>
  );
}
