import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, sync } from './data/store';
import { AppCtx, type Ctx, type Screen, type UI, type Toast, type PickerState } from './AppContext';
import { activeCategories, activeCriteria, blankRestaurant, rankAll } from './lib/ranking';
import { newId } from './lib/id';
import { nowIso } from './lib/format';
import { Icon, type IconName } from './components/Icons';
import { Brand } from './components/Bits';
import type { Restaurant } from './types';
import Setup from './screens/Setup';
import RestaurantList, { ListFilters } from './screens/RestaurantList';
import Guide from './screens/Guide';
import RestaurantForm from './screens/RestaurantForm';
// Screens with a map load the map library (Leaflet) only when they are first opened.
const MapView = lazy(() => import('./screens/MapView'));
const Detail = lazy(() => import('./screens/Detail'));
const LocationPicker = lazy(() => import('./screens/LocationPicker'));
import Settings from './screens/Settings';
import Categories from './screens/Categories';
import Criteria from './screens/Criteria';

const TABS: { k: Screen; label: string; icon: IconName }[] = [
  { k: 'ranking', label: 'Ranking', icon: 'trophy' },
  { k: 'pending', label: 'Por probar', icon: 'bookmark' },
  { k: 'map', label: 'Mapa', icon: 'map' },
  { k: 'guide', label: 'Guía', icon: 'chart' }
];
const TAB_SCREENS: Screen[] = TABS.map((t) => t.k);

function initialUI(): UI {
  return {
    screen: 'ranking', history: [], detailId: '', form: null, picker: null, toast: null, mapFilter: 'all', mapCategory: '',
    filters: { q: '', chip: 'all', categoryId: '', province: '' }
  };
}

export default function App() {
  const store = useStore();
  const [ui, setUIState] = useState<UI>(initialUI);
  const timer = useRef<number | undefined>(undefined);
  const header = useRef<HTMLElement>(null);
  const [headerH, setHeaderH] = useState(120);

  const setUI = useCallback((patch: Partial<UI>) => setUIState((u) => ({ ...u, ...patch })), []);
  const toast = useCallback((t: Toast) => {
    setUI({ toast: t });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setUI({ toast: null }), t.undo ? 6000 : 3000);
  }, [setUI]);
  const go = useCallback((screen: Screen) => {
    setUIState((u) => ({ ...u, screen, history: u.screen === screen ? u.history : [...u.history, u.screen].slice(-10), toast: null }));
    window.scrollTo({ top: 0 });
  }, []);
  const tab = useCallback((screen: Screen) => {
    setUIState((u) => ({ ...u, screen, history: [], toast: null }));
    window.scrollTo({ top: 0 });
  }, []);
  const back = useCallback(() => {
    setUIState((u) => {
      const h = u.history.slice();
      const prev = h.pop() ?? 'ranking';
      return { ...u, screen: prev, history: h };
    });
    window.scrollTo({ top: 0 });
  }, []);

  // the map needs to know where the header ends
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderH(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  });

  const ctx: Ctx = useMemo(() => {
    const criteria = activeCriteria(store.data);
    const categories = activeCategories(store.data);
    const names = new Map(categories.map((c) => [c.id, c.name])); // deleted categories count as "no category"
    return {
      data: store.data, ranked: rankAll(store.data), criteria, categories,
      catName: (id) => names.get(id) ?? '',
      ui, setUI, go, tab, back, toast,
      openDetail: (id) => { setUI({ detailId: id }); go('detail'); },
      openForm: (r?: Restaurant) => {
        const draft = r ? structuredClone(r) : blankRestaurant(newId('r-'), nowIso());
        const withCrit = !!r && criteria.some((c) => typeof r.scores?.[c.id] === 'number');
        setUI({ form: { mode: r ? 'edit' : 'new', draft, scoreMode: withCrit ? 'criteria' : 'direct', more: false, back: ui.screen } });
        go('form');
      },
      openPicker: (p: PickerState) => setUI({ picker: p })
    };
  }, [store.data, ui, setUI, go, tab, back, toast]);

  // Show sync errors once, without blocking the app.
  useEffect(() => { if (store.status === 'error' && store.error) toast({ text: 'Error al sincronizar: ' + store.error, error: true }); }, [store.status, store.error, toast]);

  if (!store.ready) return <div className="setup" style={{ justifyContent: 'center', alignItems: 'center' }}><Brand /><span className="small">Cargando…</span></div>;
  if (store.storageError) return (
    <div className="setup">
      <Brand />
      <h1 className="title">Almacenamiento no disponible</h1>
      <p style={{ color: 'var(--text-2)', lineHeight: 1.5, margin: 0 }}>Este navegador no deja a la app guardar datos en el móvil. Abre Michelmil desde su icono de la pantalla de inicio (no en una pestaña privada de Safari) y vuelve a intentarlo.</p>
      <div className="error-box">{store.storageError}</div>
    </div>
  );
  if (!store.conn) return <Setup />;

  const s = ui.screen;
  const pending = store.outbox.length;
  const syncInfo = {
    idle: { c: 'var(--muted)', t: 'Sin sincronizar' },
    syncing: { c: '#FFD166', t: 'Sincronizando…' },
    ok: { c: 'var(--ok)', t: pending ? pending + ' pendiente' + (pending > 1 ? 's' : '') : 'Sincronizado' },
    offline: { c: '#FFD166', t: pending ? 'Sin conexión · ' + pending : 'Sin conexión' },
    error: { c: 'var(--danger)', t: 'Error de sincronización' }
  }[store.status];
  const titles: Record<Screen, string> = {
    ranking: 'Ranking', pending: 'Por probar', map: 'Mapa', guide: 'Guía', settings: 'Ajustes',
    detail: '', form: ui.form?.mode === 'edit' ? 'Editar restaurante' : 'Nuevo restaurante',
    categories: 'Categorías', criteria: 'Criterios del ranking'
  };
  const isTab = TAB_SCREENS.includes(s);

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app" style={{ ['--header-h' as string]: headerH + 'px' }}>
        {s !== 'detail' && (
          <header className="header" ref={header}>
            <div className="header-row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <Brand />
                <h1 className="title">{titles[s]}</h1>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <button className="sync" onClick={() => sync()} aria-label={'Sincronizar ahora · ' + syncInfo.t}>
                  <span className="dot" style={{ background: syncInfo.c }} />{isTab || s === 'settings' ? syncInfo.t : ''}
                </button>
                {s !== 'settings' && <button className="icon-btn" aria-label="Ajustes" onClick={() => go('settings')}><Icon name="settings" /></button>}
              </div>
            </div>
            {(s === 'ranking' || s === 'pending') && <ListFilters />}
          </header>
        )}

        <main className="content">
          {(s === 'ranking' || s === 'pending') && <RestaurantList />}
          <Suspense fallback={<span className="small center">Cargando…</span>}>
            {s === 'map' && <MapView />}
            {s === 'detail' && <Detail />}
          </Suspense>
          {s === 'guide' && <Guide />}
          {s === 'form' && <RestaurantForm />}
          {s === 'settings' && <Settings />}
          {s === 'categories' && <Categories />}
          {s === 'criteria' && <Criteria />}
        </main>

        {ui.toast && (
          <div className={'toast' + (ui.toast.error ? ' error' : '')} role="status">
            <span>{ui.toast.text}</span>
            {ui.toast.undo && <button onClick={() => { ui.toast!.undo!(); setUI({ toast: null }); }}>Deshacer</button>}
          </div>
        )}

        {(isTab || s === 'detail') && s !== 'map' && (
          <button className="fab" aria-label="Añadir restaurante" onClick={() => ctx.openForm()}><Icon name="plus" size={26} width={2.5} /></button>
        )}

        {s !== 'form' && (
          <nav className="nav">
            {TABS.map((t) => (
              <button key={t.k} className={s === t.k || (!isTab && ui.history[0] === t.k) ? 'on' : ''} onClick={() => tab(t.k)}>
                <Icon name={t.icon} size={22} />{t.label}
              </button>
            ))}
          </nav>
        )}

        {ui.picker && <Suspense fallback={null}><LocationPicker /></Suspense>}
      </div>
    </AppCtx.Provider>
  );
}
