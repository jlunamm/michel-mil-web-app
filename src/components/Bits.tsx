import type { ReactNode } from 'react';
import { Icon } from './Icons';
import type { Restaurant } from '../types';
import { michelinShort, repsolShort } from '../lib/ranking';
import { mapsLink } from '../lib/geo';

/** The MICHEL (coral) + MIL (gold) word mark. */
export function Brand({ size = 12 }: { size?: number }) {
  return <span className="brand" style={{ fontSize: size }}><span style={{ color: 'var(--michel)' }}>MICHEL</span><span style={{ color: 'var(--mil)' }}>MIL</span></span>;
}

export function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return <button className="back" onClick={onClick}><Icon name="back" size={18} />{label}</button>;
}

export function Badge({ kind, children }: { kind: 'michelin' | 'repsol' | 'new' | 'plain'; children: ReactNode }) {
  return <span className={'badge-' + kind}>{children}</span>;
}

/** Michelin, Repsol, Nuevo and Terraza badges of a restaurant. */
export function Badges({ r, terrace = true }: { r: Restaurant; terrace?: boolean }) {
  const m = michelinShort(r.michelin), s = repsolShort(r.repsol);
  if (!m && !s && !r.isNew && !(terrace && r.terrace)) return null;
  return (
    <div className="badges">
      {m && <Badge kind="michelin">{m}</Badge>}
      {s && <Badge kind="repsol">{s}</Badge>}
      {r.isNew && <Badge kind="new">Nuevo</Badge>}
      {terrace && r.terrace && <Badge kind="plain">Terraza</Badge>}
    </div>
  );
}

/** The small red "!" shown on restaurants without a location. Tapping it opens the map to place it. */
export function MissingPin({ onClick, label = false }: { onClick: () => void; label?: boolean }) {
  return (
    <button className={label ? 'missing missing-label' : 'missing'} aria-label="Falta ubicación: añadirla"
      onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <span className="missing-dot">!</span>{label && 'Falta ubicación'}
    </button>
  );
}

/** − value + control for numbers (scores, weights). */
export function Stepper({ value, onChange, step, min, max, format, empty = '–', allowEmpty = false }: {
  value: number | null; onChange: (v: number | null) => void; step: number; min: number; max: number;
  format: (v: number) => string; empty?: string; allowEmpty?: boolean;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <div className="stepper">
      <button className="step" aria-label="Bajar" onClick={() => {
        if (value === null) return;
        if (allowEmpty && value <= min) onChange(null); else onChange(clamp(value - step));
      }}><Icon name="minus" size={18} /></button>
      <span className={'stepper-value' + (value === null ? ' empty' : '')}>{value === null ? empty : format(value)}</span>
      <button className="step" aria-label="Subir" onClick={() => onChange(value === null ? clamp(allowEmpty ? (min + max) / 2 + 2.5 : min) : clamp(value + step))}><Icon name="plus" size={18} /></button>
    </div>
  );
}

export function Bar({ pct, color = 'var(--blue)', height = 8 }: { pct: number; color?: string; height?: number }) {
  return <div className="track" style={{ height }}><div style={{ width: Math.max(0, Math.min(100, pct)) + '%', background: color }} /></div>;
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="card"><span className="h">{title}</span>{text && <span className="small" style={{ lineHeight: 1.5 }}>{text}</span>}{children}</div>;
}

/** Bottom sheet: choose Apple Maps ("Mapas") or Google Maps to see the restaurant or get directions. */
export function MapsSheet({ name, lat, lng, address, town, route, onClose }: { name: string; lat: number; lng: number; address: string; town: string; route: boolean; onClose: () => void }) {
  const apps: { k: 'apple' | 'google'; label: string; sub: string }[] = [
    { k: 'apple', label: 'Mapas', sub: 'La app de mapas del iPhone' },
    { k: 'google', label: 'Google Maps', sub: 'Se abre la app si la tienes instalada' }
  ];
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={route ? 'Cómo llegar' : 'Abrir ubicación'} onClick={(e) => e.stopPropagation()}>
        <span className="label">{route ? 'Cómo llegar a ' : 'Abrir '}{name}{route ? '' : ' en…'}</span>
        {apps.map((a) => (
          <a key={a.k} className="sheet-option" href={mapsLink(a.k, name, lat, lng, route, address, town)} target="_blank" rel="noopener" onClick={onClose}>
            <span className={'sheet-icon ' + a.k}><Icon name={route ? 'route' : 'pin'} size={20} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b>{a.label}</b><span className="small">{a.sub}</span></span>
          </a>
        ))}
        <button className="btn btn-soft" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  );
}
