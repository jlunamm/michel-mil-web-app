// Scores, ranking and the Michelin / Repsol vocabularies.
import type { Category, Criterion, Dataset, Restaurant } from '../types';
import { plain } from './format';

/** Values used in the original Excel drop-downs. '' = nothing. */
export const MICHELIN = ['Recomendado', 'Bib gourmand', '1 estrella', '2 estrellas', '3 estrellas'];
export const REPSOL = ['Recomendado', 'Solete', '1 sol', '2 soles', '3 soles'];

/** "La guía Michelmil quinientos": the goal per zone, as in the Excel (=500-COUNT). */
export const GOAL = 500;

export const activeCriteria = (d: Dataset): Criterion[] =>
  d.criteria.filter((c) => !c.deleted).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
export const activeCategories = (d: Dataset): Category[] =>
  d.categories.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name, 'es'));
export const activeRestaurants = (d: Dataset): Restaurant[] => d.restaurants.filter((r) => !r.deleted);

/**
 * The restaurant's score (0–10):
 * - weighted average of the criteria that have a value: Σ(weight × value) / Σ(weight of those criteria);
 * - otherwise the score typed directly (manualScore);
 * - otherwise null (no score yet).
 * Weights do not need to add up to 100: the result is always normalised.
 */
export function scoreOf(r: Restaurant, criteria: Criterion[]): number | null {
  let sw = 0, sv = 0;
  for (const c of criteria) {
    const v = r.scores?.[c.id];
    if (typeof v === 'number' && c.weight > 0) { sw += c.weight; sv += c.weight * v; }
  }
  if (sw > 0) return Math.round((sv / sw) * 100) / 100;
  return r.manualScore;
}

export const hasBreakdown = (r: Restaurant, criteria: Criterion[]) => criteria.some((c) => typeof r.scores?.[c.id] === 'number');
export const hasLocation = (r: Restaurant) => r.lat !== null && r.lng !== null;

export interface Ranked { r: Restaurant; score: number | null; rank: number | null }

/** Visited restaurants sorted by score (best first). Ties share the order of their name. */
export function rankAll(d: Dataset): Map<string, Ranked> {
  const crit = activeCriteria(d);
  const list = activeRestaurants(d).map((r) => ({ r, score: scoreOf(r, crit), rank: null as number | null }));
  const ranked = list.filter((x) => x.r.status === 'visitado' && x.score !== null)
    .sort((a, b) => b.score! - a.score! || a.r.name.localeCompare(b.r.name, 'es'));
  ranked.forEach((x, i) => { x.rank = i + 1; });
  return new Map(list.map((x) => [x.r.id, x]));
}

export function place(r: Restaurant): string {
  const where = [r.city, r.province && r.province !== r.city ? r.province : ''].filter(Boolean).join(', ');
  return where || r.country || 'Sin lugar';
}

export function matches(r: Restaurant, q: string, catName: string): boolean {
  if (!q) return true;
  const hay = plain([r.name, r.city, r.province, r.country, catName, r.chef, r.group, r.dishes, r.address].join(' '));
  return plain(q).split(/\s+/).every((w) => hay.includes(w));
}

/** Short badge texts for the list ("1 ★", "2 soles"). */
export function michelinShort(v: string): string {
  const m = /^(\d)/.exec(v);
  return m ? m[1] + ' ★ Michelin' : v === 'Bib gourmand' ? 'Bib Gourmand' : v ? 'Michelin · ' + v : '';
}
export function repsolShort(v: string): string { return v ? (v === 'Recomendado' ? 'Repsol · Recomendado' : v) : ''; }

/** Blank restaurant used by the "new" form. */
export function blankRestaurant(id: string, now: string): Restaurant {
  return {
    id, name: '', status: 'visitado', categoryId: '', province: '', city: '', country: 'España', address: '',
    lat: null, lng: null, manualScore: null, scores: {}, michelin: '', repsol: '', isNew: false, terrace: false,
    price: null, dishes: '', tastingMenu: '', pairing: '', group: '', chef: '', occasion: '', lastVisit: '', companions: '',
    realCost: null, notes: '', createdAt: now, updatedAt: now, deleted: false
  };
}
