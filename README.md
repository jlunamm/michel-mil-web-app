# Michelmil — web app

Ranking personal de restaurantes, con notas ponderadas por criterios y mapa, que se instala en el
iPhone desde Safari («Añadir a pantalla de inicio»). Sin App Store y sin coste. Los datos viven en
una Google Sheet propia, importada del Excel «Ranking restaurantes». Además hay una copia en el
móvil, así que la app también funciona sin conexión.

## Acerca de

Michelmil es una web app pequeña y privada para guardar los restaurantes visitados y por visitar,
puntuarlos y verlos en un mapa. Se instala en el iPhone desde Safari como Progressive Web App
(PWA): no necesita App Store, cuenta de desarrollador ni hosting de pago. Sigue la misma
arquitectura que Droopgames: un frontend estático en GitHub Pages, una API mínima en Google Apps
Script y una Google Sheet como base de datos.

### Stack técnico

**Frontend**
- React 19 + TypeScript 7, empaquetado con Vite 8.
- vite-plugin-pwa (Workbox 7): genera el manifest y el service worker, guarda la app para usarla sin conexión y la actualiza sola.
- IndexedDB (con `idb`) como base de datos local en el móvil, con una bandeja de salida de cambios pendientes.
- Leaflet 1.9 + leaflet.markercluster para el mapa: teselas de OpenStreetMap con tema oscuro por CSS y pines cercanos agrupados.
- Nominatim (OpenStreetMap) para buscar direcciones y obtener la dirección de un punto del mapa. Respeta su política de uso: como máximo una petición por segundo, nada de autocompletar y caché de resultados.
- Sin librería de gráficos: las barras y estadísticas están hechas con CSS.
- Tipografías propias (Inter y Space Grotesk) incluidas con Fontsource, para que todo funcione sin conexión.
- Las pantallas con mapa se cargan solo cuando se abren (lazy loading). La app pesa unos 85 KB comprimidos más unos 55 KB del mapa.

**Backend**
- Google Apps Script (motor V8) publicado como web app: una API JSON mínima.
- Dos acciones: `pull` (devuelve todos los datos) y `push` (aplica un lote de cambios).
- Protegida con una clave secreta compartida. `LockService` pone en cola las escrituras simultáneas.
- Calcula en la hoja la nota ponderada (`score`) y el nombre de la categoría, para que la hoja se pueda leer a mano.
- La función `setup()` crea las pestañas e importa una vez el Excel original («Ranking restaurantes», «Puntuación ponderada» e «Intro»).

**Base de datos**
- Una Google Sheet con tres pestañas: `Restaurantes`, `Categorias` y `Criterios`.
- Cada fila tiene un `id` estable, la marca de tiempo `updated_at` y la casilla `deleted` (borrado lógico).
- Es la fuente de verdad y se puede editar a mano. Google guarda el historial de versiones.

### Cómo encaja todo

```mermaid
flowchart LR
  OSM["OpenStreetMap<br/>teselas + Nominatim"] <-->|mapa y direcciones| APP
  subgraph iPhone
    APP["Michelmil (PWA)<br/>React + IndexedDB"]
  end
  APP <-->|"HTTPS POST pull / push<br/>+ clave secreta"| GAS["Google Apps Script<br/>(web app)"]
  GAS <-->|lee / escribe| SHEET[("Google Sheet<br/>Restaurantes · Categorias · Criterios")]
  GH["GitHub Pages"] -.->|sirve e instala la app| APP
```

1. Cada cambio se guarda primero en IndexedDB y entra en una bandeja de salida, así que la app nunca espera a la red.
2. Con conexión, la bandeja se envía al Apps Script (`push`). Si hay conflicto, gana el `updated_at` más reciente.
3. Después la app descarga todos los datos (`pull`) y sustituye su copia local.
4. Se sincroniza al abrir la app, al volver a ella, cuando vuelve la conexión, cada 5 minutos y tras cada cambio.
5. Las peticiones se envían como `text/plain` para evitar la petición previa de CORS, que Apps Script no responde.

```jsonc
// POST https://script.google.com/macros/s/…/exec
{ "token": "…", "action": "pull" }
// → { "ok": true, "restaurants": [...], "categories": [...], "criteria": [...], "serverTime": "…" }

{ "token": "…", "action": "push", "ops": [{ "kind": "restaurant", "row": { "id": "r-0001", "updatedAt": "…", … } }] }
// → { "ok": true, "applied": 1 }
```

### Nota ponderada

```
nota = Σ (peso × nota del criterio) / Σ (peso de los criterios puntuados)
```

Es la misma fórmula que la hoja «Puntuación ponderada» del Excel, pero solo cuentan los criterios
que tienen nota y los pesos no tienen que sumar 100 %. Si un restaurante no tiene desglose, se usa
su nota directa. Los criterios por defecto son Cocina 30 %, Servicio 30 %, Bodega 15 %, RCP 15 %,
Ambiente 7,5 % y Menaje 2,5 %, y todos se pueden editar desde la app.

### Publicación
- La app compilada se sirve como estática desde GitHub Pages.
- Un flujo de GitHub Actions compila y publica en cada push a `main`.
- El repositorio no contiene datos personales. La URL de la hoja y la clave se introducen en el móvil la primera vez. El modo demo (`npm run dev:mock`) usa restaurantes inventados. `.gitignore` excluye `*.xlsx`, `*.docx` y `*.local.json`.

### Funciones
- **Ranking** de los restaurantes visitados, ordenado por nota. **Por probar** se ordena de la A a la Z o por recientes.
- Búsqueda que ignora los acentos y filtros: sin ubicación, Michelin, Repsol, nuevos, categoría y provincia.
- **Mapa** con la nota dentro de cada pin, pines cercanos agrupados y filtros combinables: probados / por probar y **categoría** (wine bar, arrocería…). El mapa se acerca solo a los pines filtrados.
- **Ubicación obligatoria** al añadir un restaurante. Se elige buscando la dirección, tocando el mapa, arrastrando el pin o con «mi ubicación».
- Los restaurantes importados no tienen ubicación y muestran un **«!» rojo** («Falta ubicación») en la lista, la ficha y el mapa. Al tocarlo se abre el buscador.
- Nota **directa** o **por criterios**. Los **criterios y sus pesos se pueden editar**: añadir, renombrar, borrar y ajustar a 100 %.
- **Categorías editables**: añadir, renombrar, describir y borrar, moviendo sus restaurantes a otra categoría.
- Ficha con mapa, desglose de la nota, platos y observaciones. La ubicación y «Cómo llegar» se abren a elegir en **Mapas** (Apple) o **Google Maps**, con la ficha del sitio (búsqueda por nombre y dirección, no solo coordenadas), también desde el pin del mapa.
- **Guía** con estadísticas: progreso «Michelmil quinientos», probados / por probar, Michelin, Repsol, top 5, categorías y provincias.
- Borrado con «Deshacer». Todo funciona sin conexión salvo el mapa y el buscador de direcciones.

## Arranque rápido

```bash
npm install          # una vez
npm run dev:mock     # modo demo con restaurantes inventados, sin Google → http://localhost:5173
npm run dev          # modo real (pide la URL del Apps Script y la clave)
npm run build        # comprueba tipos y genera la versión de producción en dist/
npm run preview      # sirve dist/ para probar la versión compilada
```

Para usar el modo demo con datos propios, guarda una respuesta de `pull` como
`src/data/<nombre>.local.json`. Git ignora esos ficheros.

## Estructura

| Carpeta | Qué es |
|---|---|
| `src/` | La app (React + TypeScript, compilada con Vite, PWA instalable). |
| `src/data/` | `store.ts` (sincronización y bandeja de salida), `db.ts` (IndexedDB), `api.ts` (Apps Script) y `mock.ts` (modo demo). |
| `src/lib/` | `ranking.ts` (nota ponderada y ranking), `geo.ts` (Nominatim) y `format.ts` (formatos en español). |
| `src/screens/` | Una pantalla por fichero: listas, mapa, guía, ficha, formulario, selector de ubicación, ajustes, categorías y criterios. |
| `apps-script/Code.gs` | Backend. Se pega en la Google Sheet (Extensiones → Apps Script), se cambia `SECRET`, se ejecuta `setup` y se publica como web app. |
| `github/deploy.yml` | Publica la app en GitHub Pages en cada push a `main`. Hay que moverlo a `.github/workflows/`. |
| `public/icons/` | Iconos de la app (pantalla de inicio y favicon). |
| `MichelMil_Web_Flujo.docx` | Guía completa paso a paso. No se sube a GitHub. |

## Datos en la Google Sheet

`setup()` en Code.gs crea las tres pestañas. La primera vez importa también las pestañas del Excel
original si están en la hoja:

- **Restaurantes**: id, name, status (visitado/pendiente), category_id, category, province, city, country, address, lat, lng, score, manual_score, scores (JSON por criterio), michelin, repsol, is_new, terrace, price, dishes, tasting_menu, pairing, group, chef, occasion, last_visit, companions, real_cost, notes, created_at, updated_at, deleted
- **Categorias**: id, name, description, order, created_at, updated_at, deleted
- **Criterios**: id, name, weight (porcentaje), description, order, created_at, updated_at, deleted

Los restaurantes importados no tienen ubicación (`lat` y `lng` vacíos). Entran como «Por probar»
salvo que tengan nota en el Excel; se puede cambiar con la constante `IMPORT_STATUS` de Code.gs.

- Borrar en la app solo marca `deleted`. Para recuperar una fila, desmarca esa casilla en la hoja.
- Tras cambiar `Code.gs`, publica una **versión nueva** de la implementación existente para que la URL no cambie: Implementar → Gestionar implementaciones → Editar → Nueva versión.

## Mapas y direcciones

El mapa usa las teselas de OpenStreetMap (`tile.openstreetmap.org`) y el buscador de direcciones
usa Nominatim. Ambos son gratuitos para un uso ligero como este.

- Piden mostrar «© OpenStreetMap», y la app lo muestra.
- El buscador admite como máximo una petición por segundo y prohíbe geocodificar listas enteras. Por eso la app busca solo al pulsar «Buscar» y las ubicaciones se colocan una a una.

Políticas de uso:
- https://operations.osmfoundation.org/policies/tiles/
- https://operations.osmfoundation.org/policies/nominatim/
