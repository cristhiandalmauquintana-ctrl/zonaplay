// Cliente de Piped (frontend alternativo de YouTube). Prueba varias instancias hasta que una responda.

const Api = (() => {
  const FALLBACK = [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://api.piped.private.coffee'
  ];
  let discovered = null;

  async function discover() {
    if (discovered) return discovered;
    discovered = [];
    try {
      const r = await fetch('https://piped-instances.kavin.rocks/', { signal: AbortSignal.timeout(6000) });
      const list = await r.json();
      discovered = list.map(i => i.api_url).filter(u => typeof u === 'string' && u.startsWith('https://')).slice(0, 6);
    } catch { /* usamos solo las de respaldo */ }
    return discovered;
  }

  function current() { return Store.get('instance', ''); }
  function setInstance(url) { Store.set('instance', url.replace(/\/+$/, '')); }

  async function get(path) {
    const first = [current(), ...FALLBACK].filter(Boolean);
    let tried = new Set(), lastErr;
    async function attempt(base) {
      if (tried.has(base)) return undefined;
      tried.add(base);
      try {
        const r = await fetch(base + path, { signal: AbortSignal.timeout(9000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        if (j && j.error) throw new Error(j.message || j.error);
        Store.set('instance_ok', base);
        return j;
      } catch (e) { lastErr = e; return undefined; }
    }
    for (const b of first) { const j = await attempt(b); if (j) return j; }
    for (const b of await discover()) { const j = await attempt(b); if (j) return j; }
    throw new Error('Ninguna instancia respondió (' + (lastErr ? lastErr.message : 'sin conexión') + '). Prueba más tarde o fija otra en Perfil.');
  }

  function idFromUrl(u) {
    try { return new URL(u, 'https://x.invalid').searchParams.get('v'); } catch { return null; }
  }

  // Acepta un enlace de YouTube (watch?v=, youtu.be, shorts) y devuelve el id o null.
  function parseVideoLink(text) {
    text = text.trim();
    if (/^[\w-]{11}$/.test(text)) return text;
    try {
      const u = new URL(text);
      if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12);
      if (/(^|\.)youtube\.com$/.test(u.hostname)) {
        if (u.searchParams.get('v')) return u.searchParams.get('v');
        const m = u.pathname.match(/^\/(shorts|embed)\/([\w-]{11})/);
        if (m) return m[2];
      }
    } catch { /* no es URL */ }
    return null;
  }

  return {
    get, idFromUrl, parseVideoLink, setInstance,
    current: () => current() || Store.get('instance_ok', '') || FALLBACK[0],
    search: async (q, filter) => {
      const j = await get('/search?q=' + encodeURIComponent(q) + '&filter=' + filter);
      return (j.items || []).filter(i => i.url && i.url.startsWith('/watch'));
    },
    streams: id => get('/streams/' + encodeURIComponent(id))
  };
})();
