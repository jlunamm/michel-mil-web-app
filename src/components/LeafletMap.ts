// Thin helpers around Leaflet (the map library) shared by the Map screen and the location picker.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// The clustering plug-in (leaflet.markercluster) looks for a global "L": give it one.
(window as unknown as { L: typeof L }).L = L;

export const SPAIN: L.LatLngTuple = [40.2, -3.7];

/** Creates a dark map with OpenStreetMap tiles. */
export function createMap(el: HTMLElement, opts: L.MapOptions = {}): L.Map {
  const map = L.map(el, { zoomControl: false, attributionControl: true, ...opts }).setView(SPAIN, 6);
  el.classList.add('dark-tiles');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    // OpenStreetMap's tile policy asks for the attribution and for the browser's normal Referer header.
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    referrerPolicy: 'strict-origin-when-cross-origin'
  }).addTo(map);
  map.attributionControl.setPrefix(false);
  return map;
}

/** A tear-drop pin with a short text inside (the score). */
export function pinIcon(text: string, bg: string, fg = '#0E1014', size = 30): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="pin" style="width:${size}px;height:${size}px;background:${bg};color:${fg}"><span>${text}</span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size * 1.2],
    popupAnchor: [0, -size]
  });
}
