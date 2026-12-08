// Utilidades: almacenamiento local, perfiles/favoritos y helper para crear DOM.

const Store = {
  get(k, d) {
    try { const v = localStorage.getItem('zp_' + k); return v === null ? d : JSON.parse(v); }
    catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('zp_' + k, JSON.stringify(v)); } catch { /* almacenamiento lleno o bloqueado */ }
  }
};

// Crea elementos sin usar innerHTML (los títulos externos nunca se interpretan como HTML).
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
}

function fmtDur(s) {
  if (!s || s < 0) return '';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, '0') : m;
  return (h ? h + ':' : '') + mm + ':' + String(x).padStart(2, '0');
}

// Perfiles locales con favoritos. item = { type: 'game'|'video'|'music', id, title, thumb, sub, extra }
const Profile = {
  all() { return Store.get('profiles', { Invitado: { favs: [] } }); },
  current() { return Store.get('current', 'Invitado'); },
  data() {
    const all = this.all(), c = this.current();
    if (!all[c]) { all[c] = { favs: [] }; Store.set('profiles', all); }
    return all[c];
  },
  save(d) { const all = this.all(); all[this.current()] = d; Store.set('profiles', all); },
  create(name) {
    name = name.trim().slice(0, 30);
    if (!name) return false;
    const all = this.all();
    if (!all[name]) all[name] = { favs: [] };
    Store.set('profiles', all);
    Store.set('current', name);
    return true;
  },
  switchTo(name) { if (this.all()[name]) Store.set('current', name); },
  favs(type) { const f = this.data().favs; return type ? f.filter(x => x.type === type) : f; },
  isFav(type, id) { return this.data().favs.some(f => f.type === type && f.id === id); },
  toggleFav(item) {
    const d = this.data();
    const i = d.favs.findIndex(f => f.type === item.type && f.id === item.id);
    if (i >= 0) d.favs.splice(i, 1); else d.favs.push(item);
    this.save(d);
    document.dispatchEvent(new Event('favschange'));
    return i < 0;
  },
  exportJSON() { return JSON.stringify({ profile: this.current(), favs: this.data().favs }, null, 2); },
  importJSON(text) {
    const j = JSON.parse(text);
    if (!j || !Array.isArray(j.favs)) throw new Error('Archivo no válido');
    const d = this.data();
    for (const f of j.favs) {
      if (f && f.type && f.id && !d.favs.some(x => x.type === f.type && x.id === f.id)) d.favs.push(f);
    }
    this.save(d);
    document.dispatchEvent(new Event('favschange'));
  }
};
