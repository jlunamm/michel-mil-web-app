// The app's data layer: everything is saved on the phone first (works offline)
// and then synchronised with the Google Sheet in the background.
import { useSyncExternalStore } from 'react';
import type { Category, Connection, Criterion, Dataset, Op, Restaurant, SyncStatus } from '../types';
import { getItem, setItem, removeItem, requestPersistence } from './db';
import * as api from './api';

export interface State {
  ready: boolean;
  conn: Connection | null;
  data: Dataset;
  outbox: Op[];
  status: SyncStatus;
  lastSync: string | null;
  error: string | null;
  storageError?: string;
}

const EMPTY: Dataset = { restaurants: [], categories: [], criteria: [] };
let state: State = { ready: false, conn: null, data: EMPTY, outbox: [], status: 'idle', lastSync: null, error: null };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function useStore(): State {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}
export const getState = () => state;

// ---------- helpers ----------
function applyOp(data: Dataset, op: Op): Dataset {
  if (op.kind === 'restaurant') return { ...data, restaurants: upsert(data.restaurants, op.row) };
  if (op.kind === 'category') return { ...data, categories: upsert(data.categories, op.row) };
  return { ...data, criteria: upsert(data.criteria, op.row) };
}
function upsert<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i < 0) return [...list, row];
  const copy = list.slice(); copy[i] = row; return copy;
}
function fromPull(res: Dataset): Dataset {
  return { restaurants: res.restaurants ?? [], categories: res.categories ?? [], criteria: res.criteria ?? [] };
}
async function persist() {
  await setItem('data', state.data);
  await setItem('outbox', state.outbox);
}

// ---------- public actions ----------
export async function init() {
  try {
    const [conn, data, outbox, lastSync] = await Promise.all([
      getItem<Connection>('conn'), getItem<Dataset>('data'), getItem<Op[]>('outbox'), getItem<string>('lastSync')
    ]);
    set({ ready: true, conn: conn ?? null, data: data ?? EMPTY, outbox: outbox ?? [], lastSync: lastSync ?? null });
  } catch (e) {
    // e.g. private browsing or storage blocked: show the reason instead of a blank screen
    set({ ready: true, storageError: (e as Error)?.message || String(e) });
    return;
  }
  requestPersistence();
  if (state.conn) sync();
  window.addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  // ~1.000 restaurants: a full download is bigger than in Droopgames, so the periodic sync is every 5 minutes.
  setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 5 * 60_000);
}

/** First-time setup: check the URL + secret against the sheet and download everything. */
export async function connect(conn: Connection) {
  const res = await api.pull(conn);
  await setItem('conn', conn);
  await setItem('lastSync', res.serverTime);
  set({ conn, data: fromPull(res), outbox: [], status: 'ok', lastSync: res.serverTime, error: null });
  await persist();
}

export async function disconnect() {
  await Promise.all(['conn', 'data', 'outbox', 'lastSync'].map(removeItem));
  set({ conn: null, data: EMPTY, outbox: [], status: 'idle', lastSync: null, error: null });
}

/** Save changes locally right away, then send them to the sheet. */
export async function saveMany(ops: Op[]) {
  let data = state.data;
  let outbox = state.outbox;
  for (const op of ops) {
    data = applyOp(data, op);
    outbox = [...outbox.filter((o) => !(o.kind === op.kind && o.row.id === op.row.id)), op];
  }
  set({ data, outbox });
  await persist();
  sync();
}
export const save = (op: Op) => saveMany([op]);

let running: Promise<void> | null = null;
export function sync(): Promise<void> {
  if (!state.conn) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    if (!navigator.onLine) { set({ status: 'offline' }); return; }
    set({ status: 'syncing' });
    try {
      const conn = state.conn!;
      const sending = state.outbox;
      if (sending.length) await api.push(conn, sending);
      const res = await api.pull(conn);
      // Changes made while we were syncing stay in the outbox and on top of the fresh data.
      const pending = state.outbox.filter((o) => !sending.includes(o));
      let data = fromPull(res);
      for (const op of pending) data = applyOp(data, op);
      set({ data, outbox: pending, status: 'ok', lastSync: res.serverTime, error: null });
      await persist();
      await setItem('lastSync', res.serverTime);
    } catch (e) {
      set({ status: navigator.onLine ? 'error' : 'offline', error: (e as Error).message });
    }
  })().finally(() => {
    running = null;
    // Something was saved while we were busy: send it too.
    if (state.outbox.length && state.status === 'ok') setTimeout(sync, 300);
  });
  return running;
}

// convenience creators
export const saveRestaurant = (row: Restaurant) => save({ kind: 'restaurant', row });
export const saveCategory = (row: Category) => save({ kind: 'category', row });
export const saveCriterion = (row: Criterion) => save({ kind: 'criterion', row });
