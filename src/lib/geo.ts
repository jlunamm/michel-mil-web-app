// Address search with OpenStreetMap's Nominatim service (free, no key).
// Usage policy: at most 1 request per second, no search-as-you-type, show the attribution, cache results.
// https://operations.osmfoundation.org/policies/nominatim/

export interface Place {
  label: string; // full address as Nominatim writes it
  name: string; // name of the place, if it is a venue
  lat: number; lng: number;
  city: string; province: string; country: string;
}

const BASE = 'https://nominatim.openstreetmap.org';
const cache = new Map<string, unknown>();
let last = 0;

async function get(url: string): Promise<unknown> {
  if (cache.has(url)) return cache.get(url);
  if (import.meta.env.VITE_MOCK === '1') {
    const { mockGeo } = await import('../data/mock');
    return mockGeo(url);
  }
  const wait = last + 1100 - Date.now(); // never more than one request per second
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
  if (!res.ok) throw new Error('El buscador de direcciones respondió con HTTP ' + res.status);
  const json = await res.json();
  cache.set(url, json);
  return json;
}

interface NomAddress { city?: string; town?: string; village?: string; municipality?: string; suburb?: string; county?: string; province?: string; state?: string; country?: string }
interface NomResult { display_name: string; name?: string; lat: string; lon: string; address?: NomAddress }

function toPlace(x: NomResult): Place {
  const a = x.address ?? {};
  return {
    label: x.display_name, name: x.name ?? '',
    lat: Number(x.lat), lng: Number(x.lon),
    city: a.city || a.town || a.village || a.municipality || '',
    province: a.province || a.county || a.state || '',
    country: a.country || ''
  };
}

/** Search an address or a venue name ("Lera Castroverde de Campos"). */
export async function search(q: string): Promise<Place[]> {
  const url = BASE + '/search?format=jsonv2&addressdetails=1&limit=6&q=' + encodeURIComponent(q.trim());
  return ((await get(url)) as NomResult[]).map(toPlace);
}

/** The address of a point on the map (after tapping it or dragging the pin). */
export async function reverse(lat: number, lng: number): Promise<Place | null> {
  const url = BASE + '/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=' + lat.toFixed(6) + '&lon=' + lng.toFixed(6);
  const r = (await get(url)) as NomResult & { error?: string };
  return r && !r.error ? toPlace(r) : null;
}

/** A shorter address for the card: "Calle de X, 12, Madrid" instead of the whole Nominatim line. */
export function shortAddress(label: string): string {
  const parts = label.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.slice(0, Math.min(4, parts.length)).join(', ');
}

export type MapsApp = 'apple' | 'google';

/** "Name, address" (or name + town) so the maps apps can find the real place and show its card. */
export function placeText(name: string, address: string, town: string): string {
  const addr = address.trim() || town.trim();
  if (!addr) return name;
  // Nominatim addresses often start with the venue's name: don't repeat it
  return addr.toLowerCase().startsWith(name.toLowerCase()) ? addr : name + ', ' + addr;
}

/**
 * Link that opens the restaurant in Apple Maps ("Mapas") or Google Maps with its place card
 * (opening hours, phone, reviews…), not just a pin on some coordinates.
 * - Apple: searches the name around the saved coordinates (unified Maps URLs, iOS 18.4+).
 * - Google: searches "name, address".
 * route = true opens directions to the restaurant instead.
 */
export function mapsLink(app: MapsApp, name: string, lat: number, lng: number, route = false, address = '', town = ''): string {
  const text = placeText(name, address, town);
  const q = encodeURIComponent;
  if (app === 'apple') {
    return route
      ? 'https://maps.apple.com/directions?destination=' + q(text)
      : 'https://maps.apple.com/search?query=' + q(name) + '&center=' + lat + ',' + lng + '&span=0.01,0.01';
  }
  return route
    ? 'https://www.google.com/maps/dir/?api=1&destination=' + q(text)
    : 'https://www.google.com/maps/search/?api=1&query=' + q(text);
}
