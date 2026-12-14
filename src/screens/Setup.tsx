import { useState } from 'react';
import { connect } from '../data/store';
import { Brand } from '../components/Bits';

export default function Setup() {
  const mock = import.meta.env.VITE_MOCK === '1';
  const [url, setUrl] = useState(mock ? 'https://example.com/mock' : '');
  const [token, setToken] = useState(mock ? 'demo' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = /^https:\/\/\S+$/.test(url.trim()) && token.trim().length > 0;

  const go = async () => {
    setBusy(true); setError('');
    try { await connect({ url: url.trim(), token: token.trim() }); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="setup">
      <Brand size={14} />
      <h1 className="title" style={{ fontSize: 34 }}>Conecta tu hoja</h1>
      <p style={{ margin: 0, color: 'var(--text-2)', lineHeight: 1.5 }}>
        Pega la URL de la web app y la clave secreta de tu Google Sheet (Extensiones → Apps Script → Implementar). Solo se hace una vez en cada móvil.
      </p>
      <label className="label" htmlFor="url">URL de la web app</label>
      <input id="url" className="field" style={{ fontSize: 16 }} placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={(e) => setUrl(e.target.value)} autoCapitalize="off" autoCorrect="off" />
      <label className="label" htmlFor="token">Clave secreta</label>
      <input id="token" className="field" style={{ fontSize: 16 }} placeholder="La SECRET que pusiste en el script" value={token} onChange={(e) => setToken(e.target.value)} autoCapitalize="off" autoCorrect="off" />
      {error && <div className="error-box">{error}</div>}
      <button className="btn btn-primary" disabled={!valid || busy} onClick={go}>{busy ? 'Conectando… (puede tardar unos segundos)' : 'Conectar'}</button>
    </div>
  );
}
