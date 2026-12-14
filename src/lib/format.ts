// Small formatting helpers (Spanish style: 9,5 · 1.013 · 13/12/2026).

export const nowIso = () => new Date().toISOString();

export function todayKey(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/** 9.5 → "9,5" */
export const score = (n: number | null | undefined) => (n === null || n === undefined ? '–' : n.toFixed(1).replace('.', ','));

/** 1013 → "1.013" */
export const int = (n: number) => n.toLocaleString('es-ES');

/** 30 → "30 %", 7.5 → "7,5 %" */
export const pct = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',') + ' %';

/** "2026-03-07" → "07/03/2026" */
export function date(key: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  return key.slice(8, 10) + '/' + key.slice(5, 7) + '/' + key.slice(0, 4);
}

export const euros = (n: number | null) => (n === null ? '' : n.toLocaleString('es-ES') + ' €');

/** Lower-case, without accents: for searching ("Jardín" matches "jardin"). */
export function plain(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Parse a number typed by the user ("9,5" or "9.5"). Empty → null. */
export function parseNum(s: string): number | null {
  const t = s.replace(',', '.').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
