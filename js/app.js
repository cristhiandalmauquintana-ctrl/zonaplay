// Navegación entre secciones, favoritos y perfil.

(() => {
  const $ = id => document.getElementById(id);

  function show(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  }

  function renderFavs() {
    const games = $('fav-games'), videos = $('fav-videos'), music = $('fav-music');
    [games, videos, music].forEach(n => n.replaceChildren());

    const card = (f, onclick) => el('div', { class: 'card', onclick },
      f.thumb ? el('img', { src: f.thumb, alt: '', loading: 'lazy' }) : el('div', { class: 'noimg', text: '🎮' }),
      el('button', { class: 'fav', text: '★', title: 'Quitar', onclick: e => { e.stopPropagation(); Profile.toggleFav(f); } }),
      el('div', { class: 'meta' }, el('div', { class: 'title', text: f.title }), el('div', { class: 'sub', text: f.sub || '' })));

    const g = Profile.favs('game'), v = Profile.favs('video'), m = Profile.favs('music');
    g.forEach(f => games.append(card(f, () => { show('games'); Games.openById(f.id); })));
    v.forEach(f => videos.append(card(f, () => { show('videos'); Videos.open(f.id); })));
    m.forEach((f, i) => music.append(el('div', { class: 'row', onclick: () => Music.playList(m, i) },
      el('img', { src: f.thumb || '', alt: '' }),
      el('div', { class: 'info' }, el('div', { text: f.title }), el('div', { class: 'muted', text: f.sub || '' })),
      el('button', { class: 'fav', text: '★', onclick: e => { e.stopPropagation(); Profile.toggleFav(f); } }))));
    [[g, games, 'Aún no tienes juegos favoritos.'], [v, videos, 'Aún no tienes videos favoritos.'], [m, music, 'Aún no tienes música favorita.']]
      .forEach(([arr, box, msg]) => { if (!arr.length) box.append(el('p', { class: 'msg', text: msg })); });
  }

  function renderProfile() {
    const sel = $('profile-select');
    sel.replaceChildren();
    Object.keys(Profile.all()).forEach(n => sel.append(el('option', { value: n, text: n })));
    sel.value = Profile.current();
    $('instance-current').textContent = 'Usando: ' + Api.current();
  }

  function refreshAll() { renderFavs(); renderProfile(); }

  function init() {
    document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));

    $('profile-select').addEventListener('change', e => { Profile.switchTo(e.target.value); refreshAll(); document.dispatchEvent(new Event('favschange')); });
    $('profile-add').addEventListener('click', () => {
      if (Profile.create($('profile-new').value)) { $('profile-new').value = ''; refreshAll(); document.dispatchEvent(new Event('favschange')); }
    });
    $('profile-export').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([Profile.exportJSON()], { type: 'application/json' }));
      const a = el('a', { href: url, download: 'zonaplay-favoritos-' + Profile.current() + '.json' });
      document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    });
    $('profile-import').addEventListener('change', async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try { Profile.importJSON(await f.text()); } catch (err) { alert('No se pudo importar: ' + err.message); }
    });
    $('instance-save').addEventListener('click', () => {
      const v = $('instance-input').value.trim();
      if (/^https:\/\//.test(v)) { Api.setInstance(v); renderProfile(); }
      else alert('Escribe una URL que empiece con https://');
    });

    document.addEventListener('favschange', renderFavs);

    Games.init();
    Videos.init();
    Music.init();
    refreshAll();

    const start = location.hash.slice(1);
    if (document.getElementById('view-' + start)) show(start);
  }

  init();
})();
