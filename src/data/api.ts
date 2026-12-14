// Talks to the Google Apps Script web app that lives inside the Google Sheet.
import type { Connection, Dataset, Op } from '../types';

export interface PullResult extends Dataset { serverTime: string }

async function call<T>(conn: Connection, body: Record<string, unknown>): Promise<T> {
  if (import.meta.env.VITE_MOCK === '1') {
    const mock = await import('./mock');
    return mock.handle(body) as Promise<T>;
  }
  // text/plain avoids a CORS "preflight" request, which Apps Script does not answer.
  const res = await fetch(conn.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, token: conn.token }),
    redirect: 'follow'
  });
  if (!res.ok) throw new Error('La hoja respondió con HTTP ' + res.status);
  let json: { ok: boolean; error?: string } & T;
  try { json = await res.json(); } catch { throw new Error('Respuesta inesperada. Revisa la URL de la web app y que el acceso sea "Cualquier usuario".'); }
  if (!json.ok) throw new Error(json.error || 'Error desconocido de la hoja');
  return json;
}

export const pull = (conn: Connection) => call<PullResult>(conn, { action: 'pull' });
export const push = (conn: Connection, ops: Op[]) => call<{ applied: number }>(conn, { action: 'push', ops });
