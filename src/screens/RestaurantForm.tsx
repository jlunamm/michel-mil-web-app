import { useState, type ReactNode } from 'react';
import { useApp } from '../AppContext';
import { saveCategory, saveRestaurant } from '../data/store';
import { MICHELIN, REPSOL, hasLocation, scoreOf } from '../lib/ranking';
import { newId } from '../lib/id';
import { nowIso, parseNum, pct, score } from '../lib/format';
import { Icon } from '../components/Icons';
import { Back, Stepper } from '../components/Bits';
import type { Restaurant } from '../types';

export default function RestaurantForm() {
  const { ui, setUI, back, criteria, categories, toast, openPicker, go } = useApp();
  const form = ui.form!;
  const d = form.draft;
  const [tried, setTried] = useState(false);
  const [newCat, setNewCat] = useState<string | null>(null);
  const set = (patch: Partial<Restaurant>) => setUI({ form: { ...form, draft: { ...d, ...patch } } });
  const setForm = (patch: Partial<typeof form>) => setUI({ form: { ...form, ...patch } });

  const needsLocation = form.mode === 'new' && !hasLocation(d);
  const missing = [!d.name.trim() && 'el nombre', needsLocation && 'la ubicación en el mapa'].filter(Boolean) as string[];
  const hadBreakdown = criteria.some((c) => typeof d.scores[c.id] === 'number');
  const preview = form.scoreMode === 'criteria' ? scoreOf(d, criteria) : d.manualScore;

  function addCategory() {
    const name = (newCat ?? '').trim();
    if (!name) { setNewCat(null); return; }
    const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) { set({ categoryId: existing.id }); setNewCat(null); return; }
    const now = nowIso();
    const id = newId('cat-');
    saveCategory({ id, name, description: '', order: categories.length + 1, createdAt: now, updatedAt: now, deleted: false });
    set({ categoryId: id });
    setNewCat(null);
    toast({ text: 'Categoría «' + name + '» creada' });
  }

  function submit() {
    setTried(true);
    if (missing.length) return;
    const row: Restaurant = {
      ...d, name: d.name.trim(), updatedAt: nowIso(),
      // one way of scoring at a time: direct score OR breakdown by criteria
      scores: form.scoreMode === 'criteria' ? d.scores : {},
      manualScore: form.scoreMode === 'criteria' ? null : d.manualScore
    };
    saveRestaurant(row);
    toast({ text: form.mode === 'new' ? 'Restaurante añadido' : 'Cambios guardados' });
    // show the restaurant card (without leaving the form in the "back" history)
    const history = ui.history.slice();
    if (history[history.length - 1] === 'detail') history.pop();
    setUI({ screen: 'detail', detailId: row.id, form: null, history });
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <Back label="Cancelar" onClick={() => { setUI({ form: null }); back(); }} />

      <Field label="Nombre *">
        <input className={'field' + (tried && !d.name.trim() ? ' invalid' : '')} placeholder="p. ej. Casa Gerardo" value={d.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>

      <Field label="Estado">
        <div className="seg">
          <button className={d.status === 'visitado' ? 'on' : ''} onClick={() => set({ status: 'visitado' })}>Visitado</button>
          <button className={d.status === 'pendiente' ? 'on' : ''} onClick={() => set({ status: 'pendiente' })}>Por probar</button>
        </div>
      </Field>

      {d.status === 'visitado' && (
        <div className="card" style={{ gap: 14 }}>
          <div className="row">
            <span className="label">Tu nota</span>
            <div className="seg-mini">
              <button className={form.scoreMode === 'direct' ? 'on' : ''} onClick={() => setForm({ scoreMode: 'direct' })}>Directa</button>
              <button className={form.scoreMode === 'criteria' ? 'on' : ''} onClick={() => setForm({ scoreMode: 'criteria' })}>Por criterios</button>
            </div>
          </div>
          {form.scoreMode === 'direct' ? (
            <>
              <div className="big-stepper">
                <Stepper value={d.manualScore} onChange={(v) => set({ manualScore: v })} step={0.5} min={0} max={10} format={score} allowEmpty empty="Sin nota" />
              </div>
              {hadBreakdown && <span className="small">Al guardar con nota directa se quitará el desglose por criterios.</span>}
            </>
          ) : (
            <>
              {criteria.map((c) => (
                <div key={c.id} className="crit-form">
                  <div>
                    <span style={{ fontSize: 15, fontWeight: 600 }}>{c.name}</span>
                    <span className="small">{pct(c.weight)}</span>
                  </div>
                  <Stepper value={d.scores[c.id] ?? null} step={0.5} min={0} max={10} format={score} allowEmpty empty="–"
                    onChange={(v) => { const s = { ...d.scores }; if (v === null) delete s[c.id]; else s[c.id] = v; set({ scores: s }); }} />
                </div>
              ))}
              <div className="row" style={{ borderTop: '1px solid var(--surface-3)', paddingTop: 12 }}>
                <span className="label">Nota ponderada</span>
                <span className="big" style={{ fontSize: 34, color: preview !== null && preview >= 9 ? 'var(--mil)' : 'var(--text)' }}>{score(preview)}</span>
              </div>
              <button className="back" style={{ alignSelf: 'flex-start' }} onClick={() => go('criteria')}>Editar criterios y pesos <Icon name="next" size={16} /></button>
            </>
          )}
        </div>
      )}

      <Field label={form.mode === 'new' ? 'Ubicación *' : 'Ubicación'}>
        {hasLocation(d) ? (
          <div className="card card-tight" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <span style={{ color: 'var(--mil)' }}><Icon name="pin" /></span>
            <span style={{ flex: 1, fontSize: 14, lineHeight: 1.4 }}>{d.address || d.lat!.toFixed(5) + ', ' + d.lng!.toFixed(5)}</span>
            <button className="btn-soft" style={{ padding: '0 12px' }} onClick={() => openPicker({ target: 'form', query: d.name })}>Cambiar</button>
          </div>
        ) : (
          <button className={'btn-dashed' + (tried && needsLocation ? ' invalid' : '')} style={{ width: '100%' }}
            onClick={() => openPicker({ target: 'form', query: [d.name, d.city || d.province].filter(Boolean).join(' ') })}>
            <Icon name="pin" size={18} />Elegir en el mapa
          </button>
        )}
        {form.mode === 'edit' && !hasLocation(d) && <span className="small" style={{ color: '#FFB4AB' }}>Falta ubicación: este restaurante no aparece en el mapa.</span>}
      </Field>

      <Field label="Categoría">
        {newCat === null ? (
          <select className="field" value={d.categoryId} onChange={(e) => e.target.value === '+' ? setNewCat('') : set({ categoryId: e.target.value })}>
            <option value="">Sin categoría</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="+">+ Nueva categoría…</option>
          </select>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="field" autoFocus placeholder="Nombre de la categoría" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCategory()} />
            <button className="btn btn-soft" style={{ minHeight: 52 }} onClick={addCategory}>Añadir</button>
          </div>
        )}
      </Field>

      <div className="grid2">
        <Field label="Ciudad / barrio"><input className="field field-sm" value={d.city} onChange={(e) => set({ city: e.target.value })} /></Field>
        <Field label="Provincia"><input className="field field-sm" value={d.province} onChange={(e) => set({ province: e.target.value })} /></Field>
        <Field label="Guía Michelin"><Select value={d.michelin} options={MICHELIN} onChange={(v) => set({ michelin: v })} /></Field>
        <Field label="Guía Repsol"><Select value={d.repsol} options={REPSOL} onChange={(v) => set({ repsol: v })} /></Field>
      </div>

      <Field label="Platos imprescindibles"><textarea className="field" rows={2} value={d.dishes} onChange={(e) => set({ dishes: e.target.value })} /></Field>
      <Field label="Observaciones"><textarea className="field" rows={3} value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>

      <button className="more-btn" onClick={() => setForm({ more: !form.more })}>
        Más detalles <span style={{ transform: form.more ? 'rotate(180deg)' : 'none', display: 'flex' }}><Icon name="down" size={18} /></span>
      </button>
      {form.more && (
        <>
          <div className="grid2">
            <Field label="País"><input className="field field-sm" value={d.country} onChange={(e) => set({ country: e.target.value })} /></Field>
            <Field label="Ticket medio p.p. (€)"><input className="field field-sm" inputMode="decimal" value={d.price ?? ''} onChange={(e) => set({ price: parseNum(e.target.value) })} /></Field>
            <Field label="Tu coste real (€)"><input className="field field-sm" inputMode="decimal" value={d.realCost ?? ''} onChange={(e) => set({ realCost: parseNum(e.target.value) })} /></Field>
            <Field label="Última visita"><input className="field field-sm" type="date" value={d.lastVisit} onChange={(e) => set({ lastVisit: e.target.value })} /></Field>
          </div>
          <Field label="Ocasión ideal"><input className="field field-sm" placeholder="Cita romántica, colegas, celebración…" value={d.occasion} onChange={(e) => set({ occasion: e.target.value })} /></Field>
          <Field label="Acompañantes"><input className="field field-sm" value={d.companions} onChange={(e) => set({ companions: e.target.value })} /></Field>
          <Field label="Menús degustación"><input className="field field-sm" value={d.tastingMenu} onChange={(e) => set({ tastingMenu: e.target.value })} /></Field>
          <Field label="Maridajes"><input className="field field-sm" value={d.pairing} onChange={(e) => set({ pairing: e.target.value })} /></Field>
          <div className="grid2">
            <Field label="Chef principal"><input className="field field-sm" value={d.chef} onChange={(e) => set({ chef: e.target.value })} /></Field>
            <Field label="Grupo"><input className="field field-sm" value={d.group} onChange={(e) => set({ group: e.target.value })} /></Field>
          </div>
          <div className="card card-tight" style={{ gap: 0, padding: '2px 16px' }}>
            <Toggle label="Terraza / azotea" on={d.terrace} onChange={(v) => set({ terrace: v })} />
            <Toggle label="Nuevo (recién abierto)" on={d.isNew} onChange={(v) => set({ isNew: v })} />
          </div>
        </>
      )}

      <div className="sticky-save">
        {tried && missing.length > 0 && <div className="small" style={{ color: '#FFB4AB', paddingBottom: 8, textAlign: 'center' }}>Falta {missing.join(' y ')}.</div>}
        <button className="btn btn-primary" style={{ width: '100%' }} onClick={submit}>Guardar</button>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="form-row"><span className="label">{label}</span>{children}</div>;
}

function Select({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const opts = value && !options.includes(value) ? [value, ...options] : options; // keep unknown values from the sheet
  return (
    <select className="field field-sm" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">—</option>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="toggle-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>{label}</span>
      <span className="switch" style={{ background: on ? 'var(--ok)' : 'var(--surface-3)', justifyContent: on ? 'flex-end' : 'flex-start' }}><span /></span>
    </button>
  );
}
