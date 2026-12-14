/**
 * Michelmil – backend for the web app.
 * Lives inside the Google Sheet: Extensions → Apps Script → paste this file.
 *
 * 1. Change SECRET below to a long random phrase (the app will ask for it once).
 * 2. Run the function "setup" once. It creates the tabs Restaurantes, Categorias and Criterios
 *    and, the first time, imports the original Excel tabs ("Ranking restaurantes",
 *    "Puntuación ponderada" and "Intro") if they are in this spreadsheet.
 * 3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 */

const SECRET = 'CHANGE-ME-to-a-long-random-phrase';

/** Status given to imported restaurants that have no score in the Excel ('pendiente' = Por probar, or 'visitado'). */
const IMPORT_STATUS = 'pendiente';

const SHEETS = {
  restaurants: {
    name: 'Restaurantes',
    cols: ['id', 'name', 'status', 'category_id', 'category', 'province', 'city', 'country', 'address', 'lat', 'lng',
      'score', 'manual_score', 'scores', 'michelin', 'repsol', 'is_new', 'terrace', 'price', 'dishes', 'tasting_menu',
      'pairing', 'group', 'chef', 'occasion', 'last_visit', 'companions', 'real_cost', 'notes', 'created_at', 'updated_at', 'deleted'],
    text: ['id', 'status', 'category_id', 'scores', 'created_at', 'updated_at']
  },
  categories: { name: 'Categorias', cols: ['id', 'name', 'description', 'order', 'created_at', 'updated_at', 'deleted'], text: ['id', 'created_at', 'updated_at'] },
  criteria: { name: 'Criterios', cols: ['id', 'name', 'weight', 'description', 'order', 'created_at', 'updated_at', 'deleted'], text: ['id', 'created_at', 'updated_at'] }
};

// The criteria of the original Excel ("Puntuación ponderada"), used if that tab is not found.
const DEFAULT_CRITERIA = [
  ['Cocina', 30, ''], ['Servicio/atención', 30, 'Sobre todo tiempos y amabilidad'], ['Bodega', 15, ''], ['RCP', 15, 'Relación calidad-precio'],
  ['Ambiente/entorno/decorado', 7.5, 'Sobre todo iluminación, música y acústica'], ['Menaje', 2.5, 'Cristalería fina, cubertería, vajillas...']
];

// ───────────────────────────── Web app entry points ─────────────────────────────

/** Opening the URL in a browser only shows that the API is alive (no data). */
function doGet() {
  return json_({ ok: true, app: 'Michelmil API', message: 'Running. Use the Michelmil app to connect.' });
}

/** All app calls arrive here as POST with a JSON body: { token, action, ops? } */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (SECRET.indexOf('CHANGE-ME') === 0) return json_({ ok: false, error: 'Pon una SECRET en Code.gs y publica una versión nueva.' });
    if (body.token !== SECRET) return json_({ ok: false, error: 'Clave secreta incorrecta.' });
    if (body.action === 'pull') return json_(Object.assign({ ok: true }, readAll_()));
    if (body.action === 'push') {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000); // two phones syncing at once never overwrite each other
      try { return json_({ ok: true, applied: applyOps_(body.ops || []) }); }
      finally { lock.releaseLock(); }
    }
    return json_({ ok: false, error: 'Acción desconocida.' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ───────────────────────────── Read / write ─────────────────────────────

function readAll_() {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const categories = readTable_(SHEETS.categories).map(function (r) {
    return { id: String(r.id), name: String(r.name), description: String(r.description || ''), order: num_(r.order) || 0,
      createdAt: iso_(r.created_at), updatedAt: iso_(r.updated_at), deleted: bool_(r.deleted) };
  });
  const criteria = readTable_(SHEETS.criteria).map(function (r) {
    return { id: String(r.id), name: String(r.name), weight: num_(r.weight) || 0, description: String(r.description || ''), order: num_(r.order) || 0,
      createdAt: iso_(r.created_at), updatedAt: iso_(r.updated_at), deleted: bool_(r.deleted) };
  });
  const restaurants = readTable_(SHEETS.restaurants).map(function (r) {
    return {
      id: String(r.id), name: String(r.name), status: String(r.status) === 'visitado' ? 'visitado' : 'pendiente',
      categoryId: String(r.category_id || ''), province: str_(r.province), city: str_(r.city), country: str_(r.country),
      address: str_(r.address), lat: num_(r.lat), lng: num_(r.lng),
      manualScore: num_(r.manual_score), scores: scores_(r.scores),
      michelin: str_(r.michelin), repsol: str_(r.repsol), isNew: bool_(r.is_new), terrace: bool_(r.terrace),
      price: num_(r.price), dishes: str_(r.dishes), tastingMenu: str_(r.tasting_menu), pairing: str_(r.pairing),
      group: str_(r.group), chef: str_(r.chef), occasion: str_(r.occasion), lastVisit: r.last_visit === '' ? '' : dateKey_(r.last_visit, tz),
      companions: str_(r.companions), realCost: num_(r.real_cost), notes: str_(r.notes),
      createdAt: iso_(r.created_at), updatedAt: iso_(r.updated_at), deleted: bool_(r.deleted)
    };
  });
  return { restaurants: restaurants, categories: categories, criteria: criteria, serverTime: new Date().toISOString() };
}

/** Applies changes from the app. The newest change (updatedAt) always wins. */
function applyOps_(ops) {
  const tables = {
    restaurant: loadForWrite_(SHEETS.restaurants),
    category: loadForWrite_(SHEETS.categories),
    criterion: loadForWrite_(SHEETS.criteria)
  };
  let applied = 0;
  ops.forEach(function (op) {
    const t = tables[op.kind];
    if (!t) return;
    const row = toRow_(op.kind, op.row);
    const id = String(row[0]);
    const i = t.index[id];
    const updCol = t.cols.indexOf('updated_at');
    if (i === undefined) { t.index[id] = t.rows.length; t.rows.push(row); applied++; }
    else if (String(op.row.updatedAt) >= iso_(t.rows[i][updCol])) { t.rows[i] = row; applied++; }
  });
  refreshReadable_(tables);
  writeTable_(SHEETS.restaurants, tables.restaurant.rows);
  writeTable_(SHEETS.categories, tables.category.rows);
  writeTable_(SHEETS.criteria, tables.criterion.rows);
  return applied;
}

/** Keeps the human-readable columns of Restaurantes up to date: category name and computed score. */
function refreshReadable_(tables) {
  const C = SHEETS.restaurants.cols;
  const catNames = {};
  tables.category.rows.forEach(function (r) { if (!bool_(r[6])) catNames[r[0]] = r[1]; });
  const crit = tables.criterion.rows.filter(function (r) { return !bool_(r[7]) && Number(r[2]) > 0; })
    .map(function (r) { return { id: String(r[0]), w: Number(r[2]) }; });
  tables.restaurant.rows.forEach(function (r) {
    r[C.indexOf('category')] = catNames[r[C.indexOf('category_id')]] || '';
    const s = scoreOf_(scores_(r[C.indexOf('scores')]), num_(r[C.indexOf('manual_score')]), crit);
    r[C.indexOf('score')] = s === null ? '' : s;
  });
}

/** Same formula as the app: weighted average of the rated criteria, else the direct score. */
function scoreOf_(scores, manual, crit) {
  let sw = 0, sv = 0;
  crit.forEach(function (c) { const v = scores[c.id]; if (typeof v === 'number') { sw += c.w; sv += c.w * v; } });
  if (sw > 0) return Math.round((sv / sw) * 100) / 100;
  return manual;
}

function toRow_(kind, o) {
  if (kind === 'restaurant') {
    return [o.id, o.name, o.status, o.categoryId || '', '', o.province || '', o.city || '', o.country || '', o.address || '',
      nz_(o.lat), nz_(o.lng), '', nz_(o.manualScore), JSON.stringify(o.scores || {}), o.michelin || '', o.repsol || '',
      !!o.isNew, !!o.terrace, nz_(o.price), o.dishes || '', o.tastingMenu || '', o.pairing || '', o.group || '', o.chef || '',
      o.occasion || '', o.lastVisit ? keyToDate_(o.lastVisit) : '', o.companions || '', nz_(o.realCost), o.notes || '',
      o.createdAt, o.updatedAt, !!o.deleted];
  }
  if (kind === 'category') return [o.id, o.name, o.description || '', o.order || 0, o.createdAt, o.updatedAt, !!o.deleted];
  return [o.id, o.name, Number(o.weight) || 0, o.description || '', o.order || 0, o.createdAt, o.updatedAt, !!o.deleted];
}

// ───────────────────────────── Setup & import ─────────────────────────────

/** Run once from the Apps Script editor. Safe to run again (never deletes data). */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (k) { ensureSheet_(SHEETS[k]); });
  const report = [];
  if (readTable_(SHEETS.restaurants).length === 0 && ss.getSheetByName('Ranking restaurantes')) report.push(importExcel_());
  if (readTable_(SHEETS.criteria).length === 0) {
    const now = new Date().toISOString();
    writeTable_(SHEETS.criteria, DEFAULT_CRITERIA.map(function (c, i) { return ['crit-' + slug_(c[0]), c[0], c[1], c[2], i + 1, now, now, false]; }));
    report.push('Criterios por defecto creados.');
  }
  formatSheets_();
  report.push('Pestañas listas: Restaurantes, Categorias, Criterios.');
  if (SECRET.indexOf('CHANGE-ME') === 0) report.push('⚠ Recuerda cambiar SECRET al principio de Code.gs.');
  Logger.log(report.join('\n'));
  return report.join('\n');
}

/** Imports the original Excel: "Ranking restaurantes" (one row per restaurant), "Puntuación ponderada" (criteria and their scores) and "Intro" (categories). */
function importExcel_() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Criteria and the scores per restaurant ("Puntuación ponderada")
  let criteria = DEFAULT_CRITERIA.map(function (c, i) { return { id: 'crit-' + slug_(c[0]), name: c[0], weight: c[1], description: c[2], col: -1, order: i + 1 }; });
  const scoresByName = {};
  const pp = ss.getSheetByName('Puntuación ponderada');
  if (pp) {
    const v = pp.getDataRange().getValues();
    const head = findRow_(v, function (r) { return r.some(function (x) { return norm_(x) === 'nombre del restaurante'; }); });
    const wRow = findRow_(v, function (r) { return r.some(function (x) { return norm_(x).indexOf('peso relativo') === 0; }); });
    if (head >= 0) {
      const nameCol = v[head].map(norm_).indexOf('nombre del restaurante');
      const found = [];
      for (let c = nameCol + 1; c < v[head].length && String(v[head][c]).trim() !== ''; c++) {
        let w = wRow >= 0 ? Number(v[wRow][c]) : 0;
        const desc = wRow > 0 ? String(v[wRow - 1][c] || '').trim() : '';
        found.push({ id: 'crit-' + slug_(v[head][c]), name: String(v[head][c]).trim(), weight: w, description: desc, col: c, order: found.length + 1 });
      }
      if (found.length) {
        // weights written as fractions (0,3) become percentages (30)
        if (found.every(function (c) { return c.weight <= 1; })) found.forEach(function (c) { c.weight = Math.round(c.weight * 1000) / 10; });
        criteria = found;
      }
      for (let r = head + 1; r < v.length; r++) {
        const n = norm_(v[r][nameCol]);
        if (!n || n === '0') continue;
        const s = {};
        criteria.forEach(function (c) { const x = v[r][c.col]; if (x !== '' && x !== null && !isNaN(Number(x))) s[c.id] = Number(x); });
        (scoresByName[n] = scoresByName[n] || []).push(s);
      }
    }
  }

  // 2. Categories ("Intro" list with descriptions, then any other value used in the ranking)
  const cats = [], catByName = {};
  function addCat(name, desc) {
    name = String(name || '').trim();
    if (!name || name === '-') return '';
    const k = norm_(name);
    if (!catByName[k]) { catByName[k] = { id: 'cat-' + slug_(name), name: name, description: desc || '' }; cats.push(catByName[k]); }
    else if (desc && !catByName[k].description) catByName[k].description = desc;
    return catByName[k].id;
  }
  const intro = ss.getSheetByName('Intro');
  if (intro) {
    const v = intro.getDataRange().getValues();
    for (let r = 0; r < v.length; r++) {
      const c = v[r].findIndex(function (x) { return norm_(x).indexOf('categorias') === 0; });
      if (c < 0) continue;
      for (let k = r + 1; k < v.length && String(v[k][c]).trim() !== ''; k++) addCat(v[k][c], String(v[k][c + 1] || '').trim());
      break;
    }
  }

  // 3. Restaurants ("Ranking restaurantes")
  const sh = ss.getSheetByName('Ranking restaurantes');
  const v = sh.getDataRange().getValues();
  const head = findRow_(v, function (r) { return r.some(function (x) { return norm_(x) === 'nombre restaurante'; }); });
  if (head < 0) return 'No se encontró la fila de cabecera ("Nombre restaurante") en "Ranking restaurantes".';
  const H = v[head].map(norm_);
  const col = function (test) { for (let i = 0; i < H.length; i++) if (H[i] && test(H[i])) return i; return -1; };
  const K = {
    rank: col(function (h) { return h === 'ranking'; }), isNew: col(function (h) { return h === 'nuevo'; }),
    name: col(function (h) { return h === 'nombre restaurante'; }), province: col(function (h) { return h === 'provincia'; }),
    city: col(function (h) { return h.indexOf('ciudad') === 0; }), country: col(function (h) { return h === 'pais'; }),
    category: col(function (h) { return h.indexOf('estilo') === 0 || h.indexOf('categoria') === 0; }),
    price: col(function (h) { return h.indexOf('ticket') === 0; }), dishes: col(function (h) { return h.indexOf('platos') === 0; }),
    terrace: col(function (h) { return h.indexOf('terraza') === 0; }), michelin: col(function (h) { return h.indexOf('michelin') >= 0; }),
    repsol: col(function (h) { return h.indexOf('repsol') >= 0; }), tasting: col(function (h) { return h.indexOf('menus degustacion') === 0 || h.indexOf('menu degustacion') === 0; }),
    pairing: col(function (h) { return h.indexOf('maridaje') === 0; }), group: col(function (h) { return h === 'grupo'; }),
    chef: col(function (h) { return h.indexOf('chef') === 0; }), occasion: col(function (h) { return h.indexOf('ocasion') === 0; }),
    lastVisit: col(function (h) { return h.indexOf('ultima visita') === 0; }), notes: col(function (h) { return h.indexOf('observaciones') >= 0; }),
    companions: col(function (h) { return h.indexOf('acompanantes') === 0; }), realCost: col(function (h) { return h.indexOf('coste') >= 0; })
  };
  const get = function (row, k) { if (K[k] < 0) return ''; const x = row[K[k]]; return x === null || x === undefined ? '' : x; };
  const txt = function (row, k) { const s = String(get(row, k)).trim(); return s === '-' ? '' : s; };
  const numOrBlank = function (x) { return x === '' || isNaN(Number(x)) ? '' : Number(x); };

  const rows = [];
  for (let r = head + 1; r < v.length; r++) {
    const name = String(get(v[r], 'name')).trim();
    if (!name || name === '0') continue;
    const queue = scoresByName[norm_(name)];
    const scores = queue && queue.length ? queue.shift() : {};
    const hasBreakdown = Object.keys(scores).length > 0;
    const rank = Number(get(v[r], 'rank')) || 0;
    const manual = !hasBreakdown && rank > 0 ? rank : '';
    const status = hasBreakdown || rank > 0 ? 'visitado' : IMPORT_STATUS;
    const created = new Date(now.getTime() - 1000 * 60 * 60 + rows.length * 1000).toISOString(); // keeps the Excel order for "Recientes"
    const lv = get(v[r], 'lastVisit');
    rows.push([
      'r-' + ('000' + (rows.length + 1)).slice(-4), name, status, addCat(txt(v[r], 'category')), '',
      txt(v[r], 'province'), txt(v[r], 'city'), txt(v[r], 'country'), '', '', '',
      '', manual, JSON.stringify(scores), txt(v[r], 'michelin'), txt(v[r], 'repsol'),
      norm_(get(v[r], 'isNew')) === 'nuevo', norm_(get(v[r], 'terrace')).indexOf('si') === 0,
      numOrBlank(get(v[r], 'price')), txt(v[r], 'dishes'), txt(v[r], 'tasting'), txt(v[r], 'pairing'), txt(v[r], 'group'), txt(v[r], 'chef'),
      txt(v[r], 'occasion'), lv === '' ? '' : keyToDate_(dateKey_(lv, tz)), txt(v[r], 'companions'), numOrBlank(get(v[r], 'realCost')), txt(v[r], 'notes'),
      created, nowIso, false
    ]);
  }

  writeTable_(SHEETS.criteria, criteria.map(function (c) { return [c.id, c.name, c.weight, c.description, c.order, nowIso, nowIso, false]; }));
  writeTable_(SHEETS.categories, cats.map(function (c, i) { return [c.id, c.name, c.description, i + 1, nowIso, nowIso, false]; }));
  const tables = { restaurant: { rows: rows }, category: loadForWrite_(SHEETS.categories), criterion: loadForWrite_(SHEETS.criteria) };
  refreshReadable_(tables);
  writeTable_(SHEETS.restaurants, rows);
  const visited = rows.filter(function (r) { return r[2] === 'visitado'; }).length;
  return 'Importados ' + rows.length + ' restaurantes (' + visited + ' con nota), ' + cats.length + ' categorías y ' + criteria.length + ' criterios del Excel.';
}

// ───────────────────────────── Sheet helpers ─────────────────────────────

function ensureSheet_(def) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(def.name);
  if (!sh) sh = ss.insertSheet(def.name);
  sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold');
  sh.setFrozenRows(1);
  // technical columns as plain text, so Sheets never turns them into dates or numbers
  def.text.forEach(function (c) { sh.getRange(2, def.cols.indexOf(c) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@'); });
  return sh;
}

function readTable_(def) {
  const sh = SpreadsheetApp.getActive().getSheetByName(def.name);
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, def.cols.length).getValues();
  return values.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    const o = {}; def.cols.forEach(function (c, i) { o[c] = r[i]; }); return o;
  });
}

function loadForWrite_(def) {
  const rows = readTable_(def).map(function (o) { return def.cols.map(function (c) { return o[c]; }); });
  const index = {};
  rows.forEach(function (r, i) { index[String(r[0])] = i; });
  return { rows: rows, index: index, cols: def.cols };
}

function writeTable_(def, rows) {
  const sh = SpreadsheetApp.getActive().getSheetByName(def.name) || ensureSheet_(def);
  const last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, def.cols.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, def.cols.length).setValues(rows);
}

function formatSheets_() {
  const ss = SpreadsheetApp.getActive();
  const R = SHEETS.restaurants.cols;
  const letter = function (name) { let n = R.indexOf(name) + 1, s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const r = ss.getSheetByName(SHEETS.restaurants.name);
  r.getRange(letter('lat') + '2:' + letter('lng')).setNumberFormat('0.000000');
  r.getRange(letter('score') + '2:' + letter('score')).setNumberFormat('0.00');
  r.getRange(letter('last_visit') + '2:' + letter('last_visit')).setNumberFormat('dd/mm/yyyy');
  [letter('is_new'), letter('terrace'), letter('deleted')].forEach(function (c) { r.getRange(c + '2:' + c).insertCheckboxes(); });
  ss.getSheetByName(SHEETS.categories.name).getRange('G2:G').insertCheckboxes();
  ss.getSheetByName(SHEETS.criteria.name).getRange('H2:H').insertCheckboxes();
}

function findRow_(values, test) {
  for (let i = 0; i < Math.min(values.length, 40); i++) if (test(values[i])) return i;
  return -1;
}

// ───────────────────────────── Value helpers ─────────────────────────────

/** "Guía Michelín" → "guia michelin" (lower case, no accents) to compare headers. */
function norm_(v) { return String(v === null || v === undefined ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function slug_(v) { return norm_(v).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'; }
function dateKey_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const p = s.split(/[\/.\-]/).map(Number);
  if (p.length === 3 && p[2] > 31) return p[2] + '-' + ('0' + p[1]).slice(-2) + '-' + ('0' + p[0]).slice(-2); // dd/mm/yyyy (Spain)
  return '';
}
function keyToDate_(k) { return new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))); }
function iso_(v) { return v instanceof Date ? v.toISOString() : String(v || ''); }
function str_(v) { return v === null || v === undefined ? '' : String(v); }
function num_(v) { return v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v); }
function nz_(v) { return v === null || v === undefined ? '' : v; }
function bool_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function scores_(v) {
  if (!v) return {};
  try { const o = JSON.parse(String(v)); const out = {}; Object.keys(o).forEach(function (k) { if (typeof o[k] === 'number') out[k] = o[k]; }); return out; }
  catch (e) { return {}; }
}
