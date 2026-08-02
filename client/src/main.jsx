import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/* Registered only for the built app: in dev the Vite client and a caching
   service worker fight over module reloads. */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // BASE_URL is "/" for the server build and "/<repo>/" on GitHub Pages;
    // hardcoding "/" would register the worker outside its own scope there
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(err => {
      console.warn('Service Worker nicht registriert:', err.message);
    });
  });
}
