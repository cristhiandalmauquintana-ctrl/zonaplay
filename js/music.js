// Reproductor de música: busca canciones, reproduce solo el audio y mantiene una cola.

const Music = (() => {
  const $ = id => document.getElementById(id);
  const audio = () => $('audio');
  let queue = [];   // [{ id, title, thumb, sub }]
  let idx = -1;
  let token = 0;    // evita que una carga lenta pise a una más reciente

  const setStatus = (t, err) => { const s = $('music-status'); s.textContent = t || ''; s.className = 'msg' + (err ? ' err' : ''); };
  const favItem = t => ({ type: 'music', id: t.id, title: t.title, thumb: t.thumb || '', sub: t.sub || '' });

  function row(t, i, list) {
    const fav = el('button', {
      class: 'fav', title: 'Favorito', text: Profile.isFav('music', t.id) ? '★' : '☆',
      onclick: e => { e.stopPropagation(); Profile.toggleFav(favItem(t)); }
    });
    const r = el('div', { class: 'row' + (queue[idx] && queue[idx].id === t.id ? ' playing' : ''), onclick: () => playList(list, i) },
      el('img', { src: t.thumb || '', alt: '', loading: 'lazy' }),
      el('div', { class: 'info' }, el('div', { text: t.title }), el('div', { class: 'muted', text: t.sub })),
      fav);
    return r;
  }

  let lastResults = [];
  function renderResults() {
    const box = $('music-list');
    box.replaceChildren();
    lastResults.forEach((t, i) => box.append(row(t, i, lastResults)));
  }

  async function search(q) {
    setStatus('Buscando…');
    try {
      const items = await Api.search(q, 'music_songs');
      lastResults = items.map(it => ({ id: Api.idFromUrl(it.url), title: it.title, thumb: it.thumbnail, sub: it.uploaderName || '' }));
      renderResults();
      setStatus(lastResults.length ? '' : 'Sin resultados.');
    } catch (e) { setStatus(e.message, true); }
  }

  function pickAudio(s) {
    const a = (s.audioStreams || []).filter(x => x.mimeType && x.mimeType.startsWith('audio/mp4'));
    const pool = a.length ? a : (s.audioStreams || []);
    return pool.sort((x, y) => (y.bitrate || 0) - (x.bitrate || 0))[0];
  }

  function updateBar() {
    const t = queue[idx];
    $('player-bar').hidden = !t;
    if (!t) return;
    $('pb-thumb').src = t.thumb || '';
    $('pb-title').textContent = t.title;
    $('pb-artist').textContent = t.sub;
    $('pb-fav').textContent = Profile.isFav('music', t.id) ? '★' : '☆';
    $('pb-play').textContent = audio().paused ? '▶' : '⏸';
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.sub, artwork: t.thumb ? [{ src: t.thumb }] : [] });
    }
  }

  async function playList(list, i) {
    queue = list.slice();
    idx = i;
    await playCurrent();
  }

  async function playCurrent() {
    const my = ++token;
    const t = queue[idx];
    if (!t) return;
    updateBar();
    renderResults();
    try {
      const s = await Api.streams(t.id);
      if (my !== token) return;
      const a = pickAudio(s);
      if (!a) throw new Error('Sin audio disponible');
      audio().src = a.url;
      await audio().play();
    } catch (e) {
      if (my !== token) return;
      setStatus('No se pudo reproducir "' + t.title + '": ' + e.message, true);
      if (queue.length > 1 && idx < queue.length - 1) next();
    }
    updateBar();
  }

  function next() { if (idx < queue.length - 1) { idx++; playCurrent(); } }
  function prev() {
    if (audio().currentTime > 4 || idx === 0) { audio().currentTime = 0; return; }
    idx--; playCurrent();
  }
  function toggle() { const a = audio(); if (a.paused) a.play().catch(() => {}); else a.pause(); }
  function pause() { if (!audio().paused) audio().pause(); }

  function init() {
    const a = audio();
    $('music-form').addEventListener('submit', e => { e.preventDefault(); const q = $('music-q').value.trim(); if (q) search(q); });
    $('pb-play').addEventListener('click', toggle);
    $('pb-next').addEventListener('click', next);
    $('pb-prev').addEventListener('click', prev);
    $('pb-fav').addEventListener('click', () => { if (queue[idx]) Profile.toggleFav(favItem(queue[idx])); });
    $('pb-seek').addEventListener('input', e => { if (a.duration) a.currentTime = a.duration * e.target.value / 100; });
    a.addEventListener('timeupdate', () => { if (a.duration) $('pb-seek').value = a.currentTime / a.duration * 100; });
    a.addEventListener('play', updateBar);
    a.addEventListener('pause', updateBar);
    a.addEventListener('ended', next);
    document.addEventListener('favschange', () => { updateBar(); renderResults(); });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('nexttrack', next);
      navigator.mediaSession.setActionHandler('previoustrack', prev);
    }
  }

  return { init, playList, pause };
})();
