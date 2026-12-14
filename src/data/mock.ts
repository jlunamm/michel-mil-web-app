// Fake backend used only by "npm run dev:mock" (screenshots, testing without Google).
// It mimics the Apps Script API with INVENTED sample restaurants (no real data in the repository).
// To try the demo with your own imported data, put a pull result in src/data/<anything>.local.json
// (that file name is ignored by Git, see .gitignore).
import type { Category, Criterion, Dataset, Op, Restaurant } from '../types';

const T = '2026-12-13T12:00:00.000Z';

const CRITERIA: [string, string, number, string][] = [
  ['crit-cocina', 'Cocina', 30, ''],
  ['crit-servicio', 'Servicio/atención', 30, 'Sobre todo tiempos y amabilidad'],
  ['crit-bodega', 'Bodega', 15, ''],
  ['crit-rcp', 'RCP', 15, 'Relación calidad-precio'],
  ['crit-ambiente', 'Ambiente/entorno/decorado', 7.5, 'Sobre todo iluminación, música y acústica'],
  ['crit-menaje', 'Menaje', 2.5, 'Cristalería fina, cubertería, vajillas…']
];
const CATS = ['Alta cocina', 'Arrocería', 'Asador', 'Asiático normal', 'Asiático top', 'Bar/Picar algo', 'Brunch', 'Carne top', 'Francés',
  'General mediterráneo', 'Italiano normal', 'Mexicano', 'Pescado/Marisco', 'Tradicional', 'Vasco', 'Wine bar'];
const cat = (n: string) => 'cat-' + (CATS.indexOf(n) + 1);

// name, category, status, score (number = direct, array = breakdown cocina..menaje), city, province, lat, lng, michelin, repsol, extras
type Row = [string, string, 'v' | 'p', number | number[] | null, string, string, number | null, number | null, string, string, Partial<Restaurant>?];
const ROWS: Row[] = [
  ['La Brasa de Olmo', 'Asador', 'v', [9.8, 9.5, 9, 9.5, 9, 8.5], 'Chamberí', 'Madrid', 40.4335, -3.7035, '1 estrella', '2 soles', { dishes: 'Chuletón madurado, pimientos asados', price: 85, notes: 'Pedir mesa junto a la parrilla.', lastVisit: '2026-11-08', occasion: 'Celebración familiar' }],
  ['Kōji', 'Asiático top', 'v', [9.5, 9.5, 8.5, 9, 9, 9], 'Salamanca', 'Madrid', 40.4290, -3.6830, '1 estrella', '1 sol', { dishes: 'Menú omakase', price: 140 }],
  ['Taberna del Prado', 'Tradicional', 'v', 9.2, 'Centro', 'Madrid', 40.4140, -3.6990, '', 'Solete', { dishes: 'Callos, croquetas de jamón', price: 35, terrace: true }],
  ['Mar de Fondo', 'Pescado/Marisco', 'v', [9, 9, 9, 8.5, 8.5, 8], 'Chamartín', 'Madrid', 40.4560, -3.6800, '', '1 sol', { price: 70 }],
  ['Bistró Lumière', 'Francés', 'v', 8.9, 'Justicia', 'Madrid', 40.4230, -3.6960, 'Recomendado', '', { dishes: 'Steak tartar' }],
  ['Arrozal', 'Arrocería', 'v', 8.7, 'Retiro', 'Madrid', 40.4110, -3.6770, '', '', { dishes: 'Arroz de bogavante', terrace: true }],
  ['Vino y Punto', 'Wine bar', 'v', 8.5, 'Malasaña', 'Madrid', 40.4260, -3.7050, '', '', { isNew: true }],
  ['Huerta Alta', 'General mediterráneo', 'v', 8.3, 'Arganzuela', 'Madrid', 40.4010, -3.6970, '', '', {}],
  ['Txoko Zaharra', 'Vasco', 'v', 8.8, 'San Sebastián', 'Gipuzkoa', 43.3240, -1.9860, '', '2 soles', { dishes: 'Kokotxas al pil-pil' }],
  ['Casa Lumbre', 'Alta cocina', 'v', [9.6, 9.5, 9.5, 8, 9.5, 9.5], 'Ezcaray', 'La Rioja', 42.3260, -3.0130, '2 estrellas', '3 soles', { tastingMenu: 'Menú largo 180 €', pairing: 'Sí, 90 €' }],
  ['La Tortilla Feliz', 'Bar/Picar algo', 'v', 7.9, 'Lavapiés', 'Madrid', 40.4085, -3.7010, '', '', {}],
  ['Trattoria Nonna', 'Italiano normal', 'v', 7.6, 'Chueca', 'Madrid', 40.4225, -3.6975, '', '', {}],
  ['Olivo Viejo', 'Tradicional', 'v', 8.1, '', 'Toledo', null, null, '', '', { country: 'España' }],
  ['El Rincón de Pepa', 'Bar/Picar algo', 'v', 8.0, 'Getafe', 'Madrid', null, null, '', '', {}],
  ['Tacos Lupita', 'Mexicano', 'v', null, 'Chamberí', 'Madrid', 40.4365, -3.7060, '', '', {}],
  ['Nube Brunch', 'Brunch', 'p', null, 'Chamberí', 'Madrid', 40.4310, -3.7000, '', '', { isNew: true }],
  ['Sora', 'Asiático top', 'p', null, 'Salamanca', 'Madrid', 40.4250, -3.6850, '2 estrellas', '2 soles', {}],
  ['Fuego Lento', 'Carne top', 'p', null, 'Tetuán', 'Madrid', 40.4600, -3.6980, '', '1 sol', {}],
  ['Lonja 21', 'Pescado/Marisco', 'p', null, 'Barcelona', 'Barcelona', 41.3830, 2.1820, '1 estrella', '', {}],
  ['Mirador del Valle', 'Alta cocina', 'p', null, 'Arriondas', 'Asturias', null, null, '3 estrellas', '3 soles', {}],
  ['Casa Paca', 'Tradicional', 'p', null, '', 'Segovia', null, null, '', 'Recomendado', {}],
  ['Le Petit Zinc', 'Francés', 'p', null, 'París', 'París', null, null, 'Bib gourmand', '', { country: 'Francia' }],
  ['Pasta Fresca', 'Italiano normal', 'p', null, 'Malasaña', 'Madrid', 40.4270, -3.7080, '', '', {}],
  ['Bocado Azul', 'Bar/Picar algo', 'p', null, '', 'Madrid', null, null, '', '', { isNew: true }],
  ['Raíz', 'General mediterráneo', 'p', null, 'Valencia', 'Valencia', 39.4700, -0.3760, 'Recomendado', '1 sol', {}],
  ['Asador Iturri', 'Asador', 'p', null, 'Getaria', 'Gipuzkoa', 43.3040, -2.2040, '1 estrella', '', {}]
];

function seed(): Dataset {
  const criteria: Criterion[] = CRITERIA.map(([id, name, weight, description], i) => ({ id, name, weight, description, order: i + 1, createdAt: T, updatedAt: T, deleted: false }));
  const categories: Category[] = CATS.map((name, i) => ({ id: 'cat-' + (i + 1), name, description: '', order: i + 1, createdAt: T, updatedAt: T, deleted: false }));
  const restaurants: Restaurant[] = ROWS.map(([name, c, st, sc, city, province, lat, lng, michelin, repsol, extra], i) => {
    const scores: Record<string, number> = {};
    if (Array.isArray(sc)) sc.forEach((v, k) => { scores[CRITERIA[k][0]] = v; });
    return {
      id: 'r-demo-' + (i + 1), name, status: st === 'v' ? 'visitado' : 'pendiente', categoryId: cat(c),
      province, city, country: 'España', address: lat !== null ? 'Dirección de ejemplo, ' + (city || province) : '',
      lat, lng, manualScore: typeof sc === 'number' ? sc : null, scores, michelin, repsol, isNew: false, terrace: false,
      price: null, dishes: '', tastingMenu: '', pairing: '', group: '', chef: '', occasion: '', lastVisit: '', companions: '',
      realCost: null, notes: '', createdAt: new Date(Date.parse(T) - (ROWS.length - i) * 86400000).toISOString(), updatedAt: T, deleted: false,
      ...extra
    };
  });
  return { restaurants, categories, criteria };
}

function localData(): Dataset | null {
  const files = import.meta.glob('./*.local.json', { eager: true, import: 'default' });
  const first = Object.values(files)[0] as Dataset | undefined;
  return first && Array.isArray(first.restaurants) ? first : null;
}

let db: Dataset | null = null;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function handle(body: Record<string, unknown>): Promise<unknown> {
  await wait(300);
  if (!db) db = localData() ?? seed();
  if (body.action === 'pull') return { ok: true, ...structuredClone(db), serverTime: new Date().toISOString() };
  if (body.action === 'push') {
    for (const op of body.ops as Op[]) {
      const list = (op.kind === 'restaurant' ? db.restaurants : op.kind === 'category' ? db.categories : db.criteria) as { id: string; updatedAt: string }[];
      const i = list.findIndex((r) => r.id === op.row.id);
      if (i < 0) list.push(op.row);
      else if (op.row.updatedAt >= list[i].updatedAt) list[i] = op.row;
    }
    return { ok: true, applied: (body.ops as Op[]).length };
  }
  return { ok: false, error: 'Unknown action' };
}

/** Fake address search for the demo (the real app asks OpenStreetMap's Nominatim). */
export async function mockGeo(url: string): Promise<unknown> {
  await wait(250);
  const u = new URL(url);
  const addr = (city: string) => ({ city, province: 'Madrid', country: 'España' });
  if (u.pathname.endsWith('/reverse')) {
    const lat = Number(u.searchParams.get('lat')), lon = Number(u.searchParams.get('lon'));
    return { display_name: 'Calle de Ejemplo, 12, Chamberí, Madrid, Comunidad de Madrid, 28010, España', lat: String(lat), lon: String(lon), address: addr('Madrid') };
  }
  const q = (u.searchParams.get('q') ?? '').split(' ')[0] || 'Restaurante';
  return [
    { display_name: `${q}, Calle de Fuencarral, 45, Malasaña, Madrid, Comunidad de Madrid, 28004, España`, name: q, lat: '40.4245', lon: '-3.7012', address: addr('Madrid') },
    { display_name: `${q}, Calle de Ponzano, 12, Chamberí, Madrid, Comunidad de Madrid, 28003, España`, name: q, lat: '40.4389', lon: '-3.7041', address: addr('Madrid') },
    { display_name: 'Calle de Alcalá, 100, Salamanca, Madrid, Comunidad de Madrid, 28009, España', lat: '40.4228', lon: '-3.6745', address: addr('Madrid') }
  ];
}
