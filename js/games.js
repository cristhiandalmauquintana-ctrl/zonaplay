// Juegos Flash con Ruffle. El catálogo sale de games/games.json; además se puede abrir un .swf local.

const Games = (() => {
  let catalog = [];
  let currentGame = null;   // entrada del catálogo abierta (null si es un archivo local)
  const $ = id => document.getElementById(id);

  function play(url, title, game) {
    currentGame = game || null;
    const stage = $('game-stage');
    stage.replaceChildren();
    $('game-player').hidden = false;
    $('game-title').textContent = title;
    $('game-fav').hidden = !game;
    refreshFav();
    if (!window.RufflePlayer) {
      stage.append(el('p', { class: 'msg err', text: 'Ruffle no cargó (¿sin conexión?). Recarga la página.' }));
      return;
    }
    const player = window.RufflePlayer.newest().createPlayer();
    player.className = 'ruffle';
    stage.append(player);
    player.load({ url });
    $('game-player').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function favItem(g) {
    return { type: 'game', id: g.id, title: g.title, thumb: g.thumb || '', sub: g.category || '' };
  }

  function refreshFav() {
    const b = $('game-fav');
    if (currentGame) b.textContent = Profile.isFav('game', currentGame.id) ? '★ Quitar favorito' : '☆ Favorito';
  }

  function card(g) {
    const thumb = g.thumb ? el('img', { src: g.thumb, alt: '', loading: 'lazy' }) : el('div', { class: 'noimg', text: '🎮' });
    const fav = el('button', {
      class: 'fav', title: 'Favorito', text: Profile.isFav('game', g.id) ? '★' : '☆',
      onclick: e => { e.stopPropagation(); Profile.toggleFav(favItem(g)); }
    });
    return el('div', { class: 'card', onclick: () => play(g.swf, g.title, g) },
      thumb, fav,
      el('div', { class: 'meta' }, el('div', { class: 'title', text: g.title }), el('div', { class: 'sub', text: g.category || 'Flash' })));
  }

  function render() {
    const q = $('game-search').value.trim().toLowerCase();
    const cat = $('game-cat').value;
    const grid = $('game-grid');
    grid.replaceChildren();
    const shown = catalog.filter(g => (!cat || g.category === cat) && (!q || g.title.toLowerCase().includes(q)));
    if (!catalog.length) {
      grid.append(el('p', { class: 'msg', text: 'Aún no hay juegos en el catálogo. Pon archivos .swf en games/swf/ y regístralos en games/games.json (mira el README), o usa "Abrir .swf local".' }));
    } else if (!shown.length) {
      grid.append(el('p', { class: 'msg', text: 'Sin resultados.' }));
    }
    shown.forEach(g => grid.append(card(g)));
  }

  async function init() {
    try {
      const r = await fetch('games/games.json', { cache: 'no-cache' });
      catalog = await r.json();
    } catch { catalog = []; }
    const cats = [...new Set(catalog.map(g => g.category).filter(Boolean))].sort();
    cats.forEach(c => $('game-cat').append(el('option', { value: c, text: c })));
    $('game-search').addEventListener('input', render);
    $('game-cat').addEventListener('change', render);
    $('game-file').addEventListener('change', e => {
      const f = e.target.files[0];
      if (f) play(URL.createObjectURL(f), f.name.replace(/\.swf$/i, ''), null);
      e.target.value = '';
    });
    $('game-close').addEventListener('click', () => { $('game-stage').replaceChildren(); $('game-player').hidden = true; });
    $('game-full').addEventListener('click', () => { const p = $('game-stage').firstElementChild; if (p && p.requestFullscreen) p.requestFullscreen(); });
    $('game-fav').addEventListener('click', () => { if (currentGame) Profile.toggleFav(favItem(currentGame)); });
    document.addEventListener('favschange', () => { refreshFav(); render(); });
    render();
  }

  return { init, openById: id => { const g = catalog.find(x => x.id === id); if (g) play(g.swf, g.title, g); } };
})();
