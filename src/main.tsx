import './utils/polyfills';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
});

try {
  const url = new URL(window.location.href);
  if (url.searchParams.has('_eps_r')) {
    url.searchParams.delete('_eps_r');
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, '', cleanUrl || '/');
  }
} catch {}

const rootEl = document.getElementById('root');

if (rootEl) {
  const showBootFallback = () => {
    if (rootEl.childElementCount > 0) return;
    rootEl.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
        <div style="max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:24px;text-align:center;box-shadow:0 10px 25px rgba(15,23,42,0.08);">
          <div style="width:48px;height:48px;margin:0 auto 12px;border-radius:12px;background:#092B63;color:#fcd34d;font-weight:900;display:flex;align-items:center;justify-content:center;">EPS</div>
          <h2 style="margin:0 0 8px;font-size:18px;font-weight:800;color:#0f172a;">EPS Sri Lanka</h2>
          <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.5;">වෙබ් අඩවිය පූරණය කිරීමේදී තාවකාලික දෝෂයක් ඇතිවිය. කරුණාකර නැවත උත්සාහ කරන්න.</p>
          <button onclick="window.location.reload()" style="padding:10px 20px;border:none;border-radius:10px;background:#092B63;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">නැවත පූරණය කරන්න (Reload)</button>
        </div>
      </div>
    `;
  };

  window.addEventListener('error', () => {
    setTimeout(showBootFallback, 50);
  });

  try {
    createRoot(rootEl).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
  } catch (err) {
    console.error('[Boot Error]', err);
    showBootFallback();
  }
}
