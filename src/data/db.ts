// Local storage on the phone (IndexedDB) through the tiny "idb" library.
import { openDB } from 'idb';

const dbPromise = openDB('michelmil', 1, {
  upgrade(db) { db.createObjectStore('kv'); }
});

export async function getItem<T>(key: string): Promise<T | undefined> {
  return (await dbPromise).get('kv', key) as Promise<T | undefined>;
}
export async function setItem(key: string, value: unknown): Promise<void> {
  await (await dbPromise).put('kv', value, key);
}
export async function removeItem(key: string): Promise<void> {
  await (await dbPromise).delete('kv', key);
}

/** Ask the browser not to evict our data (installed home-screen apps usually get it). */
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
