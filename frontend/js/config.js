// Configurazione API MARKETLY. In locale usa il server locale; online usa il backend persistente Render.
(() => {
  const host = window.location.hostname;
  const local = host === 'localhost' || host === '127.0.0.1';
  window.MARKETLY_API_URL = local
    ? '/api'
    : 'https://marketly-dino767-api-2026.onrender.com/api';
})();
