import { useState } from 'react';
import { useApp } from '../AppContext';
import { sync, disconnect, useStore } from '../data/store';
import { activeRestaurants } from '../lib/ranking';
import { int, pct } from '../lib/format';
import { Icon } from '../components/Icons';
import { Back } from '../components/Bits';

export default function Settings() {
  const { data, categories, criteria, go, back } = useApp();
  const store = useStore();
  const [sure, setSure] = useState(false);
  const total = criteria.reduce((a, c) => a + c.weight, 0);

  return (
    <>
      <Back label="Volver" onClick={back} />
      <span className="label">Tu guía</span>
      <div className="card" style={{ padding: '4px 18px', gap: 0 }}>
        <button className="toggle-row" onClick={() => go('categories')}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'left' }}>
            <span style={{ fontWeight: 600 }}>Categorías</span>
            <span className="small">{categories.length} categorías · añadir, renombrar o eliminar</span>
          </span>
          <Icon name="next" />
        </button>
        <button className="toggle-row" style={{ borderTop: '1px solid var(--surface-3)' }} onClick={() => go('criteria')}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'left' }}>
            <span style={{ fontWeight: 600 }}>Criterios del ranking</span>
            <span className="small">{criteria.map((c) => c.name + ' ' + pct(c.weight)).join(' · ') || 'Ninguno'}{criteria.length ? ' · total ' + pct(total) : ''}</span>
          </span>
          <Icon name="next" />
        </button>
      </div>

      <span className="label" style={{ paddingTop: 8 }}>Conexión con Google Sheets</span>
      <div className="card">
        <div className="row"><span className="small">Restaurantes en este móvil</span><span style={{ fontSize: 13 }}>{int(activeRestaurants(data).length)}</span></div>
        <div className="row"><span className="small">Última sincronización</span><span style={{ fontSize: 13 }}>{store.lastSync ? new Date(store.lastSync).toLocaleString('es-ES') : 'nunca'}</span></div>
        <div className="row"><span className="small">Cambios pendientes de subir</span><span style={{ fontSize: 13 }}>{store.outbox.length}</span></div>
        {store.error && <div className="error-box">{store.error}</div>}
        <button className="btn btn-soft" onClick={() => sync()}>Sincronizar ahora</button>
        {!sure
          ? <button className="btn btn-outline" onClick={() => setSure(true)}>Desconectar este móvil</button>
          : <div className="note">
              Se borrarán los datos guardados en este móvil (la Google Sheet no se toca){store.outbox.length ? ` y se perderán ${store.outbox.length} cambio(s) que aún no se han subido` : ''}.
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button className="btn btn-soft" style={{ flex: 1 }} onClick={() => setSure(false)}>Cancelar</button>
                <button className="btn btn-soft" style={{ flex: 1, background: 'var(--danger)', color: 'var(--bg)' }} onClick={() => disconnect()}>Desconectar</button>
              </div>
            </div>}
      </div>
      <span className="small center">Michelmil v{__APP_VERSION__} · Mapas y direcciones © OpenStreetMap</span>
    </>
  );
}
