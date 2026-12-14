import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/700.css';
import './styles.css';
import App from './App';
import { init } from './data/store';

registerSW({ immediate: true }); // offline cache + automatic updates
init();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
