// Buscador y reproductor de videos usando streams directos de Piped (sin el reproductor de YouTube, sin anuncios).

const Videos = (() => {
  const $ = id => document.getElementById(id);
  const video = () => $('video');
  const audio = () => $('video-audio');
  let current = null;       // { id, title, thumb, sub }
  let streams = null;
  let qualities = [];       // [{ label, url, needsAudio }]

  const setStatus = (t, err) => { const s = $('video-status'); s.textContent = t || ''; s.className = 'msg' + (err ? ' err' : ''); };

  function favItem(v) { return { type: 'video', id: v.id, title: v.title, thumb: v.thumb || '', sub: v.sub || '' }; }

  function card(it) {
    const id = Api.idFromUrl(it.url);
    const v = { id, title: it.title, thumb: it.thumbnail, sub: it.uploaderName || '' };
    const fav = el('button', {
      class: 'fav', title: 'Favorito', text: Profile.isFav('video', id) ? '★' : '☆',
      onclick: e => { e.stopPropagation(); Profile.toggleFav(favItem(v)); }
    });
    return el('div', { class: 'card', onclick: () => open(id, v) },
      el('img', { src: it.thumbnail, alt: '', loading: 'lazy' }),
      it.duration > 0 ? el('span', { class: 'dur', text: fmtDur(it.duration) }) : null,
      fav,
      el('div', { class: 'meta' },
        el('div', { class: 'title', text: it.title }),
        el('div', { class: 'sub', text: [it.uploaderName, it.shortDescription].filter(Boolean)[0] || '' })));
  }

  function renderGrid(items) {
    const g = $('video-grid');
    g.replaceChildren();
    items.forEach(it => g.append(card(it)));
  }

  async function search(q) {
    const id = Api.parseVideoLink(q);
    if (id) return open(id);
    setStatus('Buscando…');
    try {
      renderGrid(await Api.search(q, 'videos'));
      setStatus('');
    } catch (e) { setStatus(e.message, true); }
  }

  // Mantiene el audio separado sincronizado con el video (para calidades altas, que vienen sin audio).
  function bindAudio(on) {
    const v = video(), a = audio();
    const sync = () => { if (Math.abs(a.currentTime - v.currentTime) > 0.3) a.currentTime = v.currentTime; };
    if (!on) {
      ['play', 'pause', 'seeking', 'waiting', 'playing', 'ratechange', 'volumechange', 'timeupdate'].forEach(n => v['on' + n] = null);
      a.pause(); a.removeAttribute('src'); a.load();
      v.muted = false;
      return;
    }
    v.onplay = () => a.play().catch(() => {});
    v.onpause = () => a.pause();
    v.onwaiting = () => a.pause();
    v.onplaying = () => { sync(); a.play().catch(() => {}); };
    v.onseeking = () => { a.currentTime = v.currentTime; };
    v.onratechange = () => { a.playbackRate = v.playbackRate; };
    v.onvolumechange = () => { a.volume = v.volume; a.muted = v.muted; };
    v.ontimeupdate = sync;
  }

  function buildQualities(s) {
    const mp4 = x => x.mimeType && x.mimeType.startsWith('video/mp4');
    const num = x => parseInt(x.quality, 10) || 0;
    const muxed = (s.videoStreams || []).filter(x => !x.videoOnly && mp4(x)).sort((a, b) => num(b) - num(a));
    const only = (s.videoStreams || []).filter(x => x.videoOnly && mp4(x)).sort((a, b) => num(b) - num(a));
    const seen = new Set();
    const list = [];
    for (const x of only) { if (seen.has(x.quality)) continue; seen.add(x.quality); list.push({ label: x.quality, url: x.url, needsAudio: true }); }
    for (const x of muxed) { if (seen.has(x.quality)) continue; seen.add(x.quality); list.push({ label: x.quality, url: x.url, needsAudio: false }); }
    return list.sort((a, b) => num({ quality: b.label }) - num({ quality: a.label }));
  }

  function pickAudio(s) {
    const a = (s.audioStreams || []).filter(x => x.mimeType && x.mimeType.startsWith('audio/mp4'));
    const pool = a.length ? a : (s.audioStreams || []);
    return pool.sort((x, y) => (y.bitrate || 0) - (x.bitrate || 0))[0];
  }

  function setQuality(i, keepTime) {
    const q = qualities[i];
    if (!q) return;
    const v = video(), a = audio();
    const t = keepTime ? v.currentTime : 0;
    const wasPlaying = keepTime ? !v.paused : true;
    bindAudio(false);
    if (q.needsAudio) {
      const au = pickAudio(streams);
      if (au) { bindAudio(true); a.src = au.url; a.volume = v.volume; }
    }
    v.src = q.url;
    v.onloadedmetadata = () => {
      if (t) v.currentTime = t;
      if (wasPlaying) v.play().catch(() => {});
      v.onloadedmetadata = null;
    };
    v.load();
  }

  async function open(id, meta) {
    $('video-player').hidden = false;
    $('video-title').textContent = (meta && meta.title) || 'Cargando…';
    $('video-channel').textContent = '';
    $('video-desc').textContent = '';
    setStatus('Cargando video…');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    Music.pause();
    try {
      streams = await Api.streams(id);
    } catch (e) { setStatus(e.message, true); return; }
    setStatus('');
    current = { id, title: streams.title, thumb: streams.thumbnailUrl || (meta && meta.thumb) || '', sub: streams.uploader || '' };
    $('video-title').textContent = streams.title;
    $('video-channel').textContent = streams.uploader || '';
    $('video-desc').textContent = new DOMParser().parseFromString(streams.description || '', 'text/html').body.textContent;
    refreshFav();

    qualities = buildQualities(streams);
    const sel = $('video-quality');
    sel.replaceChildren();
    if (!qualities.length) { setStatus('Este video no ofrece streams reproducibles (puede ser un directo o tener restricciones).', true); return; }
    qualities.forEach((q, i) => sel.append(el('option', { value: i, text: q.label + (q.needsAudio ? ' (HD)' : '') })));
    // Por defecto: la mejor calidad con audio incluido (más estable); el usuario puede subir a HD.
    let def = qualities.findIndex(q => !q.needsAudio);
    if (def < 0) def = 0;
    sel.value = def;
    setQuality(def, false);

    renderGrid(streams.relatedStreams || []);
  }

  function refreshFav() {
    $('video-fav').textContent = current && Profile.isFav('video', current.id) ? '★ Quitar favorito' : '☆ Favorito';
  }

  function init() {
    $('video-form').addEventListener('submit', e => { e.preventDefault(); const q = $('video-q').value.trim(); if (q) search(q); });
    $('video-quality').addEventListener('change', e => setQuality(+e.target.value, true));
    $('video-fav').addEventListener('click', () => { if (current) Profile.toggleFav(favItem(current)); });
    document.addEventListener('favschange', refreshFav);
    video().addEventListener('play', () => Music.pause());
  }

  return { init, open: id => open(id) };
})();
