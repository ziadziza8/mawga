/* موجة — music app. All catalogue audio is CC/PD licensed, streamed from the Internet Archive. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  library:'<path d="M4 5v14M9 5v14M14 6.5 19 4v15l-5-2.5z"/>',
  upload:'<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v3h16v-3"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  play:'<path d="M8 5.5 19 12 8 18.5z"/>',
  pause:'<rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/>',
  next:'<path d="M6 5.5 15 12 6 18.5z"/><path d="M18 5v14"/>',
  prev:'<path d="M18 5.5 9 12l9 6.5z"/><path d="M6 5v14"/>',
  up:'<path d="m6 14 6-6 6 6"/>',
  down:'<path d="m6 10 6 6 6-6"/>',
  heart:'<path d="M12 20s-7-4.4-7-9.2A4.1 4.1 0 0 1 12 7a4.1 4.1 0 0 1 7 3.8C19 15.6 12 20 12 20z"/>',
  download:'<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M4 19h16"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  dots:'<circle cx="12" cy="5.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18.5" r="1.4"/>',
  queue:'<path d="M4 6h10M4 12h10M4 18h7"/><path d="M17 9v9l5-4.5z"/>',
  shuffle:'<path d="M16 4h4v4"/><path d="M4 20 20 4"/><path d="M16 20h4v-4"/><path d="M14 14l6 6"/>',
  repeat:'<path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 0 0-4 4"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 0 0 4-4"/>',
  volume:'<path d="M4 10v4h3l4 4V6L7 10z"/><path d="M15 9a4 4 0 0 1 0 6"/>',
  music:'<circle cx="7" cy="17" r="3"/><circle cx="18" cy="15" r="3"/><path d="M10 17V6l11-2v11"/>',
  trash:'<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  edit:'<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  check:'<path d="m5 13 4 4L19 7"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
};
const icon = (n, cls='') => `<i data-ic class="${cls}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg></i>`;
function paintIcons(root = document) {
  $$('i[data-ic]', root).forEach(el => {
    const n = el.dataset.ic;
    if (ICONS[n] && !el.querySelector('svg')) el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  });
}

/* ---------- state ---------- */
const LS = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mawga.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mawga.' + k, JSON.stringify(v)); } catch {} }
};
const S = {
  catalog: { albums: [], tracks: [] },
  byId: new Map(),
  likes: new Set(LS.get('likes', [])),
  playlists: LS.get('playlists', []),
  recents: LS.get('recents', []),
  uploads: [],
  queue: [], qi: -1, shuffle: LS.get('shuffle', false), repeat: LS.get('repeat', 'off'),
  current: null, view: 'home', filter: 'all', q: ''
};
const audio = $('#audio');
audio.volume = 1;

/* ---------- utils ---------- */
const norm = s => (s || '').toString().toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => (s || '').toString().replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const art = a => a?.art || '';
function toast(msg) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>`; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function trackById(id) { return S.byId.get(id) || null; }
function albumById(id) { return S.catalog.albums.find(a => a.id === id); }
function liked(id) { return S.likes.has(id); }
function allTracks() { return [...S.catalog.tracks, ...S.uploads]; }

/* ---------- install (PWA) ---------- */
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; renderInstallBanner(); });
window.addEventListener('appinstalled', () => { installEvent = null; renderInstallBanner(); toast('موجة اتثبتت على شاشتك'); });
function renderInstallBanner() {
  const el = document.getElementById('installBanner');
  if (!el) return;
  const show = !isStandalone() && (!!installEvent || isIOS());
  el.style.display = show ? 'flex' : 'none';
  el.querySelector('.ib-text').textContent = installEvent ? 'ثبّت موجة على شاشتك' : 'ضيف موجة لشاشتك من زر المشاركة';
}
async function doInstall() {
  if (installEvent) { installEvent.prompt(); const r = await installEvent.userChoice; if (r.outcome === 'accepted') toast('تمام، ببتثبت'); installEvent = null; renderInstallBanner(); }
  else if (isIOS()) showInstallHelp();
  else showInstallHelp();
}
function showInstallHelp() {
  openSheet(`<h3>تثبيت موجة</h3>
   <div class="sub" style="margin-bottom:12px">التثبيت بيخلي موجة تفتح زي أي تطبيق، بأيقونتها وبشاشة كاملة من غير شريط المتصفح.</div>
   <div class="row"><div class="ic">${icon('check')}</div><div><b>أندرويد (Chrome)</b><div class="sub">من قائمة ⋮ اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»</div></div></div>
   <div class="row"><div class="ic">${icon('check')}</div><div><b>آيفون (Safari)</b><div class="sub">من زر المشاركة اختار «إضافة إلى الشاشة الرئيسية» ثم «إضافة»</div></div></div>`);
}

/* ---------- icons paint on load ---------- */
paintIcons();

/* ---------- data ---------- */
async function boot() {
  try {
    const res = await fetch('catalog.json', { cache: 'force-cache' });
    S.catalog = await res.json();
  } catch (e) { console.error(e); }
  const artOf = new Map(S.catalog.albums.map(a => [a.id, a.art]));
  S.catalog.tracks.forEach(t => { t.art = t.art || artOf.get(t.albumId) || ''; S.byId.set(t.id, t); });
  await loadUploads();
  S.uploads.forEach(t => S.byId.set(t.id, t));
  route();
  restorePlayer();
}
function restorePlayer() {
  const last = LS.get('last', null);
  if (last && trackById(last)) { setCurrent(trackById(last), false); }
}

/* ---------- uploads (IndexedDB) ---------- */
let db;
function idb() {
  return new Promise((res, rej) => {
    if (db) return res(db);
    const r = indexedDB.open('mawga', 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' }); };
    r.onsuccess = () => { db = r.result; res(db); };
    r.onerror = () => rej(r.error);
  });
}
async function idbPut(store, val, key) { const d = await idb(); return new Promise((res, rej) => { const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function idbGet(store, key) { const d = await idb(); return new Promise((res, rej) => { const tx = d.transaction(store, 'readonly'); const q = tx.objectStore(store).get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbAll(store) { const d = await idb(); return new Promise((res, rej) => { const tx = d.transaction(store, 'readonly'); const q = tx.objectStore(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbDel(store, key) { const d = await idb(); return new Promise((res, rej) => { const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }

async function loadUploads() {
  try {
    const metas = await idbAll('meta');
    S.uploads = metas.map(m => ({ ...m, stream: '', local: true }));
  } catch { S.uploads = []; }
}
async function uploadFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('audio') || /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(f.name));
  if (!list.length) return toast('مفيش ملفات صوت');
  for (const f of list) {
    const id = 'up_' + Math.random().toString(36).slice(2, 10);
    const clean = f.name.replace(/\.[^.]+$/, '').replace(/^\d+[\s\-_.]+/, '').trim();
    const parts = clean.split(/\s+-\s+|\s+–\s+/);
    const title = parts.length > 1 ? parts.slice(1).join(' - ') : clean;
    const artist = parts.length > 1 ? parts[0] : 'موسيقاك';
    await idbPut('files', f, id);
    const meta = { id, title, artist, album: 'أغناني', albumId: 'uploads', dur: 0, art: '', local: true, license: 'ملكك', licenseCode: 'own', licenseUrl: '', source: 'من موبايلك', sourceUrl: '', n: S.uploads.length + 1 };
    await idbPut('meta', meta);
    S.uploads.push({ ...meta, stream: '' });
    S.byId.set(id, { ...meta });
  }
  toast('اتضافت ' + list.length + ' أغنية');
  render();
}
async function objectUrlFor(track) {
  const f = await idbGet('files', track.id);
  if (!f) return '';
  if (!track._url) { track._url = URL.createObjectURL(f); const m = S.byId.get(track.id); if (m) m._url = track._url; }
  return track._url;
}

/* ---------- playback ---------- */
function setCurrent(track, play = true) {
  if (!track) return;
  S.current = track;
  if (S.queue.indexOf(track.id) < 0) S.queue.push(track.id);
  S.qi = S.queue.indexOf(track.id);
  loadTrack(track, play);
}
async function loadTrack(track, play = true) {
  const src = track.local ? await objectUrlFor(track) : track.stream;
  if (!src) return toast('الملف مش موجود');
  audio.src = src;
  audio.load();
  updatePlayerUI();
  if (play) audio.play().catch(() => {});
  LS.set('last', track.id);
  pushRecent(track.id);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title, artist: track.artist, album: track.album,
      artwork: track.art ? [{ src: track.art, sizes: '512x512', type: 'image/jpeg' }] : []
    });
  }
}
function pushRecent(id) {
  S.recents = [id, ...S.recents.filter(x => x !== id)].slice(0, 30);
  LS.set('recents', S.recents);
}
function playQueue(ids, startIdx = 0) {
  S.queue = [...ids];
  S.qi = startIdx;
  setCurrent(trackById(S.queue[startIdx]));
}
function nextTrack(auto = false) {
  if (!S.queue.length) return;
  if (S.repeat === 'one' && auto) { audio.currentTime = 0; audio.play(); return; }
  let i = S.qi + 1;
  if (S.shuffle) { i = Math.floor(Math.random() * S.queue.length); }
  if (i >= S.queue.length) i = 0;
  S.qi = i; setCurrent(trackById(S.queue[i]));
}
function prevTrack() {
  if (!S.queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  let i = S.qi - 1; if (i < 0) i = S.queue.length - 1;
  S.qi = i; setCurrent(trackById(S.queue[i]));
}
function togglePlay() {
  if (!S.current) { const first = S.catalog.tracks[0]; if (first) playQueue(S.catalog.tracks.slice(0, 40).map(t => t.id)); return; }
  if (audio.paused) audio.play().catch(() => {}); else audio.pause();
}
audio.addEventListener('play', updatePlayerUI);
audio.addEventListener('pause', updatePlayerUI);
audio.addEventListener('timeupdate', () => {
  const d = audio.duration || S.current?.dur || 0;
  $('#seek').value = d ? Math.round((audio.currentTime / d) * 1000) : 0;
  $('#tCur').textContent = fmt(audio.currentTime);
  $('#tDur').textContent = fmt(d);
});
audio.addEventListener('loadedmetadata', () => {
  if (S.current && !S.current.dur) { S.current.dur = Math.round(audio.duration); }
  $('#tDur').textContent = fmt(audio.duration);
});
audio.addEventListener('ended', () => nextTrack(true));
audio.addEventListener('error', () => { if (S.current) toast('مش قادر يشغّل الأغنية دي'); });

function updatePlayerUI() {
  const t = S.current;
  const playing = !audio.paused && !!audio.src;
  $('#miniPlay').innerHTML = icon(playing ? 'pause' : 'play');
  $('#fullPlay').innerHTML = icon(playing ? 'pause' : 'play');
  if (!t) return;
  $('#miniTitle').textContent = t.title;
  $('#miniArtist').textContent = t.artist + (t.album ? ' · ' + t.album : '');
  $('#miniArt').innerHTML = t.art ? `<img src="${esc(t.art)}" alt="" loading="lazy">` : `<div style="width:100%;height:100%;background:var(--grad)"></div>`;
  $('#fullTitle').textContent = t.title;
  $('#fullArtist').textContent = t.artist + (t.album ? ' — ' + t.album : '');
  $('#fullArt').innerHTML = t.art ? `<img src="${esc(t.art)}" alt="">` : `<div style="width:100%;height:100%;background:var(--grad)"></div>`;
  $('#playerBg').style.backgroundImage = t.art ? `url("${t.art}")` : 'var(--grad)';
  $('#playerBg').classList.add('show');
  $('#fullLike').innerHTML = icon('heart');
  $('#fullLike').classList.toggle('liked', liked(t.id));
  $('#fullContext').textContent = t.local ? 'من موبايلك' : 'موجة · ' + (t.license || 'رخصة حرة');
  document.querySelectorAll('.track').forEach(el => el.dataset.playing = String(el.dataset.id === t.id));
}

/* ---------- likes / playlists ---------- */
function toggleLike(id) {
  if (S.likes.has(id)) S.likes.delete(id); else S.likes.add(id);
  LS.set('likes', [...S.likes]); updatePlayerUI(); render();
  toast(S.likes.has(id) ? 'اتضافت لليكي' : 'اتشالت من الليكي');
}
function createPlaylist(name) {
  const p = { id: 'pl_' + Date.now().toString(36), name: name || 'قائمة جديدة', ids: [] };
  S.playlists.push(p); LS.set('playlists', S.playlists); renderSidePlaylists(); return p;
}
function addToPlaylist(pid, tid) {
  const p = S.playlists.find(x => x.id === pid); if (!p) return;
  if (!p.ids.includes(tid)) p.ids.push(tid);
  LS.set('playlists', S.playlists); toast('اتضافت في ' + p.name); renderSidePlaylists();
}

/* ---------- views ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [view, arg] = h.split('/');
  S.view = view;
  render();
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', route);

function render() {
  const v = $('#view');
  if (S.view === 'album') v.innerHTML = viewAlbum(decodeURIComponent(location.hash.split('/')[2] || ''));
  else if (S.view === 'playlist') v.innerHTML = viewPlaylist(location.hash.split('/')[2] || '');
  else if (S.view === 'search') v.innerHTML = viewSearch();
  else if (S.view === 'library') v.innerHTML = viewLibrary();
  else if (S.view === 'liked') v.innerHTML = viewLiked();
  else if (S.view === 'uploads') v.innerHTML = viewUploads();
  else if (S.view === 'downloads') v.innerHTML = viewDownloads();
  else v.innerHTML = viewHome();
  paintIcons(v);
  markTabs();
  renderInstallBanner();
  updatePlayerUI();
}
function markTabs() {
  const map = { home: 'home', search: 'search', library: 'library', liked: 'library', uploads: 'uploads', downloads: 'library', album: '', playlist: '' };
  $$('.tabbar a').forEach(a => a.setAttribute('aria-current', String(a.dataset.tab === map[S.view])));
  $$('.side-link').forEach(a => a.setAttribute('aria-current', String(a.dataset.to === map[S.view])));
}
function renderSidePlaylists() {
  const el = $('#sidePlaylists'); if (!el) return;
  el.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 14px 6px"><span style="font-size:12px;color:#7d7d8d">قوائم التشغيل</span><button class="icon-btn" style="width:26px;height:26px" data-action="new-playlist">${icon('plus')}</button></div>` +
    S.playlists.map(p => `<a href="#/playlist/${p.id}" data-action="nav" data-to="playlist" data-arg="${p.id}">${esc(p.name)}</a>`).join('');
  paintIcons(el);
}

const albumCard = a => `<div class="album-card" data-action="open-album" data-id="${a.id}">
  <div class="album-art"><img src="${esc(a.art)}" alt="" loading="lazy">
    <button class="play-fab" data-action="play-album" data-id="${a.id}" aria-label="شغّل">${icon('play')}</button>
  </div>
  <h3>${esc(a.title)}</h3><p>${esc(a.artist)}</p></div>`;

function trackRow(t, i, ctx) {
  return `<div class="track" data-id="${t.id}" data-action="play-track" data-ctx="${ctx}">
    <div class="t-index">${i + 1}</div>
    <div class="t-art">${t.art ? `<img src="${esc(t.art)}" alt="" loading="lazy">` : `<div style="width:100%;height:100%;background:var(--grad-soft)"></div>`}</div>
    <div class="t-meta"><div class="t-title">${esc(t.title)}</div><div class="t-sub">${esc(t.artist)}${t.album ? ' · ' + esc(t.album) : ''}</div></div>
    <div class="t-actions">
      <button class="icon-btn ${liked(t.id) ? 'liked' : ''}" data-action="like" data-id="${t.id}" aria-label="إعجاب">${icon('heart')}</button>
      <button class="icon-btn" data-action="download" data-id="${t.id}" aria-label="تحميل">${icon('download')}</button>
    </div>
    <div class="t-dur">${t.dur ? fmt(t.dur) : '—'}</div>
  </div>`;
}

function viewHome() {
  const albums = S.catalog.albums;
  const greeting = (() => { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : h < 18 ? 'نهارك سعيد' : 'مساء الخير'; })();
  const recentTracks = S.recents.map(trackById).filter(Boolean).slice(0, 6);
  const picks = albums.slice().sort(() => 0.5 - Math.random()).slice(0, 12);
  const fresh = albums.slice(0, 12);
  const tracks = S.catalog.tracks.slice().sort(() => 0.5 - Math.random()).slice(0, 10);
  const cats = [['شرقي', 'linear-gradient(135deg,#ff8a3d,#ff3d77)'], ['هادئ', 'linear-gradient(135deg,#2f80ed,#7b5cff)'], ['عالمي', 'linear-gradient(135deg,#12b886,#0ea5a5)'], ['حماسي', 'linear-gradient(135deg,#f76707,#e03131)']];
  return `
  <div class="install-banner" id="installBanner" style="display:none">
    <img src="icon-192.png" alt="" class="ib-icon">
    <div class="ib-text">ثبّت موجة على شاشتك</div>
    <button class="btn primary" data-action="install">تثبيت</button>
  </div>
  <div class="greeting"><h1>${greeting}</h1><p>موسيقى حرة، من غير حقوق محفوظة.</p></div>
  <div class="hero">
    <h2>موجة كلاسيك</h2>
    <p>مكتبة مختارة من الموسيقى الشرقية والعالمية بتراخيص حرة — تسمع، تحمّل، وتضيف أغانيك.</p>
    <div class="hero-actions">
      <button class="btn primary" data-action="shuffle-all">${icon('shuffle')} اسمع عشوائي</button>
      <button class="btn" data-action="nav" data-to="search">${icon('search')} استكشف</button>
    </div>
  </div>
  ${recentTracks.length ? `<div class="section"><div class="section-head"><h2 class="section-title">كمّل اللي سمعته</h2></div><div class="tracks">${recentTracks.map((t, i) => trackRow(t, i, 'recent')).join('')}</div></div>` : ''}
  <div class="section"><div class="section-head"><h2 class="section-title">ألبومات مختارة</h2><span class="section-more">${albums.length} ألبوم</span></div></div>
  <div class="rail">${picks.map(albumCard).join('')}</div>
  <div class="section"><div class="section-head"><h2 class="section-title">أغاني مقترحة</h2></div><div class="tracks">${tracks.map((t, i) => trackRow(t, i, 'home')).join('')}</div></div>
  <div class="section"><div class="section-head"><h2 class="section-title">اتفرج على الأجواء</h2></div></div>
  <div class="cats">${cats.map(([n, g]) => `<div class="cat" style="background:${g}" data-action="nav" data-to="search">${n}</div>`).join('')}</div>
  <div class="section"><div class="section-head"><h2 class="section-title">جديد في المكتبة</h2></div></div>
  <div class="rail">${fresh.map(albumCard).join('')}</div>`;
}

function viewAlbum(id) {
  const a = albumById(id);
  if (!a) return `<div class="empty">الألبوم مش موجود</div>`;
  return `<div class="album-head"><div class="album-hero">
      <div class="cover"><img src="${esc(a.art)}" alt=""></div>
      <div class="album-info"><div class="kind">ألبوم · ${a.tracks.length} أغنية</div>
        <h1>${esc(a.title)}</h1><div class="by">${esc(a.artist)}</div>
        <div class="meta">${esc(a.license)} · ${esc(a.source)}</div></div>
    </div></div>
    <div class="album-tools">
      <button class="play-fab-lg" data-action="play-album" data-id="${a.id}" aria-label="شغّل">${icon('play')}</button>
      <button class="icon-btn" data-action="shuffle-album" data-id="${a.id}" aria-label="عشوائي">${icon('shuffle')}</button>
      <a class="badge grad" href="${esc(a.sourceUrl)}" target="_blank" rel="noopener">${icon('info')} المصدر والترخيص</a>
    </div>
    <div class="tracks">${a.tracks.map((t, i) => trackRow(t, i, 'album:' + a.id)).join('')}</div>`;
}

function viewPlaylist(id) {
  const p = S.playlists.find(x => x.id === id);
  if (!p) return `<div class="empty">القائمة مش موجودة</div>`;
  const tracks = p.ids.map(trackById).filter(Boolean);
  return `<div class="album-head"><div class="album-hero">
      <div class="cover" style="display:grid;place-items:center;background:var(--grad-soft)">${icon('music')}</div>
      <div class="album-info"><div class="kind">قائمة تشغيل</div><h1>${esc(p.name)}</h1>
        <div class="by">${tracks.length} أغنية</div><div class="meta">قائمتك الخاصة</div></div></div></div>
    <div class="album-tools">
      <button class="play-fab-lg" data-action="play-playlist" data-id="${p.id}" aria-label="شغّل">${icon('play')}</button>
      <button class="icon-btn" data-action="rename-playlist" data-id="${p.id}" aria-label="تعديل">${icon('edit')}</button>
      <button class="icon-btn" data-action="delete-playlist" data-id="${p.id}" aria-label="حذف">${icon('trash')}</button>
    </div>
    ${tracks.length ? `<div class="tracks">${tracks.map((t, i) => trackRow(t, i, 'playlist:' + p.id)).join('')}</div>` : `<div class="empty">القائمة فاضية. ضيف أغاني من أي مكان في موجة.</div>`}`;
}

function viewSearch() {
  const q = S.q || '';
  const results = q ? searchAll(q) : null;
  const cats = [['شرقي', '#ff8a3d'], ['عالمي', '#12b886'], ['هادئ', '#2f80ed'], ['حماسي', '#e03131'], ['بيانو', '#7b5cff'], ['جيتار', '#f76707'], ['إلكتروني', '#0ea5a5'], ['أفلام', '#c2255c']];
  return `<div class="search-wrap"><div class="search-field">${icon('search')}
      <input id="q" type="search" placeholder="دوّر على أغنية أو فنان أو ألبوم" value="${esc(q)}" autocomplete="off">
    </div></div>
    ${!results ? `<div class="cats">${cats.map(([n, c]) => `<div class="cat" style="background:linear-gradient(135deg,${c},#00000055)" data-action="search-term" data-term="${n}">${n}</div>`).join('')}</div>`
      : `<div class="res-group"><h3>أغاني</h3>${results.tracks.length ? `<div class="tracks" style="padding:0">${results.tracks.slice(0, 30).map((t, i) => trackRow(t, i, 'search')).join('')}</div>` : `<div class="empty">مفيش نتايج</div>`}</div>
       ${results.albums.length ? `<div class="res-group"><h3>ألبومات</h3><div class="rail" style="padding-inline:0">${results.albums.slice(0, 12).map(albumCard).join('')}</div></div>` : ''}`}`;
}
function searchAll(q) {
  const n = norm(q);
  const tracks = allTracks().filter(t => norm(t.title + ' ' + t.artist + ' ' + (t.album || '')).includes(n)).slice(0, 60);
  const albums = S.catalog.albums.filter(a => norm(a.title + ' ' + a.artist).includes(n)).slice(0, 20);
  return { tracks, albums };
}

function viewLibrary() {
  const likes = [...S.likes].map(trackById).filter(Boolean);
  return `<div class="greeting"><h1>مكتبتي</h1></div>
  <div class="lib-grid">
    <div class="lib-card" data-action="nav" data-to="liked"><div class="ic">${icon('heart')}</div><div><b>الليكي</b><span>${likes.length} أغنية</span></div></div>
    <div class="lib-card" data-action="nav" data-to="uploads"><div class="ic">${icon('upload')}</div><div><b>أغناني</b><span>${S.uploads.length} أغنية</span></div></div>
    <div class="lib-card" data-action="nav" data-to="downloads"><div class="ic">${icon('download')}</div><div><b>التحميلات</b><span>${LS.get('downloads', []).length} أغنية</span></div></div>
    <div class="lib-card" data-action="new-playlist"><div class="ic">${icon('plus')}</div><div><b>قائمة جديدة</b><span>اجمع اللي بتحبه</span></div></div>
  </div>
  <div class="section"><div class="section-head"><h2 class="section-title">قوائمك</h2></div>
    ${S.playlists.length ? S.playlists.map(p => `<div class="track" data-action="nav" data-to="playlist" data-arg="${p.id}">
      <div class="t-art" style="display:grid;place-items:center;background:var(--grad-soft)">${icon('music')}</div>
      <div class="t-meta"><div class="t-title">${esc(p.name)}</div><div class="t-sub">${p.ids.length} أغنية</div></div>
      <div class="t-actions"><button class="icon-btn" data-action="play-playlist" data-id="${p.id}">${icon('play')}</button></div>
    </div>`).join('') : `<div class="empty">لسه مفيش قوائم. اعمل واحدة.</div>`}
  </div>`;
}
function viewLiked() {
  const tracks = [...S.likes].map(trackById).filter(Boolean);
  return `<div class="album-head"><div class="album-hero">
    <div class="cover" style="display:grid;place-items:center;background:var(--grad)">${icon('heart')}</div>
    <div class="album-info"><div class="kind">قائمة</div><h1>الليكي</h1><div class="by">${tracks.length} أغنية</div></div></div></div>
    <div class="album-tools"><button class="play-fab-lg" data-action="play-liked">${icon('play')}</button></div>
    ${tracks.length ? `<div class="tracks">${tracks.map((t, i) => trackRow(t, i, 'liked')).join('')}</div>` : `<div class="empty">اضغط على القلب في أي أغنية وهيظهر هنا.</div>`}`;
}
function viewUploads() {
  return `<div class="greeting"><h1>أغناني</h1><p>ارفع أغانيك من موبايلك — بتتخزن على جهازك وتشتغل في موجة.</p></div>
  <div class="drop">
    <div style="display:grid;place-items:center;width:56px;height:56px;margin:0 auto;border-radius:16px;background:var(--grad-soft)">${icon('upload')}</div>
    <h3>اسحب الملفات هنا أو اختار من الموبايل</h3>
    <p>MP3 · M4A · WAV · OGG — الملفات بتفضل على جهازك بس.</p>
    <label class="btn primary" style="cursor:pointer">اختار أغاني<input id="fileInput" type="file" accept="audio/*" multiple hidden></label>
  </div>
  ${S.uploads.length ? `<div class="section"><div class="section-head"><h2 class="section-title">مرفوعة (${S.uploads.length})</h2></div>
    <div class="tracks">${S.uploads.map((t, i) => trackRow(t, i, 'uploads')).join('')}</div></div>` : ''}`;
}
function viewDownloads() {
  const ids = LS.get('downloads', []);
  const tracks = ids.map(trackById).filter(Boolean);
  return `<div class="greeting"><h1>التحميلات</h1><p>الأغاني اللي حمّلتها للاستماع من غير نت.</p></div>
  ${tracks.length ? `<div class="tracks">${tracks.map((t, i) => trackRow(t, i, 'downloads')).join('')}</div>` : `<div class="empty">لسه محمّلتش حاجة. من أي أغنية اضغط أيقونة التحميل.</div>`}`;
}

/* ---------- actions ---------- */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  const id = el.dataset.id;
  switch (a) {
    case 'nav': {
      const to = el.dataset.to, arg = el.dataset.arg;
      if (to === 'playlist' && arg) location.hash = '#/playlist/' + arg;
      else location.hash = '#/' + to;
      break;
    }
    case 'open-album': location.hash = '#/album/' + id; break;
    case 'play-album': { const al = albumById(id); if (al) playQueue(al.tracks.map(t => t.id)); break; }
    case 'shuffle-album': { const al = albumById(id); if (al) { S.shuffle = true; LS.set('shuffle', true); playQueue(shuffleArr(al.tracks.map(t => t.id))); } break; }
    case 'shuffle-all': S.shuffle = true; LS.set('shuffle', true); playQueue(shuffleArr(S.catalog.tracks.map(t => t.id)).slice(0, 200)); break;
    case 'play-playlist': { const p = S.playlists.find(x => x.id === id); if (p && p.ids.length) playQueue(p.ids); break; }
    case 'play-liked': { const ids = [...S.likes]; if (ids.length) playQueue(ids); break; }
    case 'play-track': {
      const ctx = el.dataset.ctx || '';
      const list = ctx.startsWith('album:') ? albumById(ctx.split(':')[1])?.tracks.map(t => t.id)
        : ctx.startsWith('playlist:') ? S.playlists.find(p => p.id === ctx.split(':')[1])?.ids
        : ctx === 'liked' ? [...S.likes]
        : ctx === 'uploads' ? S.uploads.map(t => t.id)
        : ctx === 'recent' ? S.recents
        : ctx === 'search' ? (S.q ? searchAll(S.q).tracks.map(t => t.id) : [])
        : S.catalog.tracks.map(t => t.id);
      const ids = (list && list.length) ? list : [id];
      playQueue(ids, Math.max(0, ids.indexOf(id)));
      break;
    }
    case 'toggle': togglePlay(); break;
    case 'next': nextTrack(); break;
    case 'prev': prevTrack(); break;
    case 'expand': $('#player').dataset.open = 'true'; $('#playerBg').classList.add('show'); break;
    case 'collapse': $('#player').dataset.open = 'false'; $('#playerBg').classList.remove('show'); break;
    case 'like': toggleLike(id); break;
    case 'like-current': if (S.current) toggleLike(S.current.id); break;
    case 'download': await downloadTrack(trackById(id)); break;
    case 'download-current': if (S.current) await downloadTrack(S.current); break;
    case 'track-info': if (S.current) showTrackInfo(S.current); break;
    case 'track-menu': if (S.current) showTrackInfo(S.current); break;
    case 'add-to-playlist': if (S.current) showAddToPlaylist(S.current); break;
    case 'queue': showQueue(); break;
    case 'shuffle': S.shuffle = !S.shuffle; LS.set('shuffle', S.shuffle); $('#shuffleBtn').style.color = S.shuffle ? '#ff9d63' : ''; toast(S.shuffle ? 'عشوائي شغال' : 'عشوائي مقفول'); break;
    case 'repeat': S.repeat = S.repeat === 'off' ? 'all' : S.repeat === 'all' ? 'one' : 'off'; LS.set('repeat', S.repeat); $('#repeatBtn').style.color = S.repeat !== 'off' ? '#ff9d63' : ''; toast(S.repeat === 'off' ? 'تكرار مقفول' : S.repeat === 'all' ? 'تكرار الكل' : 'تكرار الأغنية'); break;
    case 'new-playlist': showNewPlaylist(); break;
    case 'rename-playlist': showRenamePlaylist(id); break;
    case 'delete-playlist': {
      S.playlists = S.playlists.filter(p => p.id !== id); LS.set('playlists', S.playlists);
      renderSidePlaylists(); location.hash = '#/library'; toast('اتشالت'); break;
    }
    case 'search-term': S.q = el.dataset.term; render(); break;
    case 'about': showAbout(); break;
    case 'install': doInstall(); break;
    case 'close-sheet': closeSheet(); break;
    case 'play-now': { const t = trackById(el.dataset.id); if (t) setCurrent(t); closeSheet(); break; }
    case 'add-to': addToPlaylist(el.dataset.pid, el.dataset.id); closeSheet(); break;
    case 'delete-upload': {
      await idbDel('meta', el.dataset.id); await idbDel('files', el.dataset.id);
      S.uploads = S.uploads.filter(t => t.id !== el.dataset.id); closeSheet(); render(); toast('اتشالت'); break;
    }
  }
});
function shuffleArr(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

$('#seek').addEventListener('input', e => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; });
$('#vol').addEventListener('input', e => { audio.volume = e.target.value / 100; });
document.addEventListener('input', e => {
  if (e.target.id === 'q') { S.q = e.target.value; const v = $('#view'); v.innerHTML = viewSearch(); paintIcons(v); const inp = $('#q'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'fileInput') { await uploadFiles(e.target.files); }
});

/* ---------- downloads ---------- */
async function downloadTrack(t) {
  if (!t) return;
  if (t.local) {
    const f = await idbGet('files', t.id); if (!f) return toast('الملف مش موجود');
    saveBlob(f, t.title + guessExt(f.type));
    return;
  }
  toast('بينزّل…');
  try {
    const res = await fetch(t.stream);
    const blob = await res.blob();
    saveBlob(blob, `${t.artist} - ${t.title}.mp3`);
    const d = LS.get('downloads', []); if (!d.includes(t.id)) { d.unshift(t.id); LS.set('downloads', d.slice(0, 200)); }
    toast('اتحمّلت · ' + t.license);
  } catch (err) { toast('التحميل فشل، جرّب تاني'); }
}
function guessExt(type) { return type.includes('mpeg') ? '.mp3' : type.includes('mp4') ? '.m4a' : type.includes('wav') ? '.wav' : '.mp3'; }
function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 8000);
}

/* ---------- sheets ---------- */
function openSheet(html) { $('#sheetIn').innerHTML = html; $('#sheet').dataset.open = 'true'; paintIcons($('#sheet')); }
function closeSheet() { $('#sheet').dataset.open = 'false'; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

function showTrackInfo(t) {
  openSheet(`<h3>${esc(t.title)}</h3>
    <div class="sub" style="margin-bottom:12px">${esc(t.artist)}${t.album ? ' — ' + esc(t.album) : ''}</div>
    <div class="row"><div class="ic">${icon('info')}</div><div><b>الترخيص</b><div class="sub">${esc(t.license || 'حر')}${t.licenseUrl ? ` — <a href="${esc(t.licenseUrl)}" target="_blank" rel="noopener" style="color:#ff9d63">نص الترخيص</a>` : ''}</div></div></div>
    <div class="row"><div class="ic">${icon('music')}</div><div><b>المصدر</b><div class="sub">${esc(t.source || '')}${t.sourceUrl ? ` — <a href="${esc(t.sourceUrl)}" target="_blank" rel="noopener" style="color:#ff9d63">صفحة العمل</a>` : ''}</div></div></div>
    <div class="row" data-action="download-current"><div class="ic">${icon('download')}</div><div><b>تحميل</b><div class="sub">مسموح حسب الترخيص — مع ذكر المصدر</div></div></div>
    <div class="row" data-action="add-to-playlist"><div class="ic">${icon('plus')}</div><div><b>ضيف لقائمة</b></div></div>`);
}
function showAddToPlaylist(t) {
  openSheet(`<h3>ضيف «${esc(t.title)}» لقائمة</h3>` +
    S.playlists.map(p => `<div class="row" data-action="add-to" data-pid="${p.id}" data-id="${t.id}"><div class="ic">${icon('music')}</div><div><b>${esc(p.name)}</b><div class="sub">${p.ids.length} أغنية</div></div></div>`).join('') +
    `<div class="row" data-action="new-playlist"><div class="ic">${icon('plus')}</div><div><b>قائمة جديدة</b></div></div>`);
}
function showNewPlaylist() {
  openSheet(`<h3>قائمة جديدة</h3><div class="search-field" style="margin-bottom:14px"><input id="plName" placeholder="اسم القائمة" autofocus></div>
    <button class="btn primary" style="width:100%;justify-content:center" data-action="create-playlist-confirm">اعمل القائمة</button>`);
  setTimeout(() => $('#plName')?.focus(), 60);
}
function showRenamePlaylist(id) {
  const p = S.playlists.find(x => x.id === id); if (!p) return;
  openSheet(`<h3>اسم القائمة</h3><div class="search-field" style="margin-bottom:14px"><input id="plName" value="${esc(p.name)}"></div>
    <button class="btn primary" style="width:100%;justify-content:center" data-action="rename-confirm" data-id="${id}">حفظ</button>`);
}
function showQueue() {
  const q = S.queue.map(trackById).filter(Boolean);
  openSheet(`<h3>التالي (${q.length})</h3>` + q.slice(0, 40).map((t, i) => `<div class="row" data-action="play-now" data-id="${t.id}"><div class="ic">${i === S.qi ? icon('play') : icon('music')}</div><div><b>${esc(t.title)}</b><div class="sub">${esc(t.artist)}</div></div></div>`).join(''));
}
function showAbout() {
  openSheet(`<h3>عن موجة</h3>
    <div class="sub" style="margin-bottom:14px">موجة تطبيق موسيقى بيشتغل على مكتبة من الأعمال المرخّصة بتراخيص حرة (Creative Commons والملك العام) من أرشيف الإنترنت. كل أغنية بتبيّن ترخيصها ومصدرها، والتحميل مسموح في حدود الترخيص مع ذكر صاحب العمل.</div>
    <div class="row"><div class="ic">${icon('check')}</div><div><b>مسموح</b><div class="sub">الاستماع والتحميل للاستخدام الشخصي، وذكر المصدر</div></div></div>
    <div class="row"><div class="ic">${icon('info')}</div><div><b>مش مسموح</b><div class="sub">إعادة نشر الأعمال للاستخدام التجاري من غير إذن صاحبها</div></div></div>
    <div class="row"><div class="ic">${icon('upload')}</div><div><b>أغناني</b><div class="sub">ملفاتك بتفضل على جهازك ومش بتترفع لأي سيرفر</div></div></div>
    <div class="row" data-action="install"><div class="ic">${icon('download')}</div><div><b>تثبيت موجة</b><div class="sub">أيقونة على شاشتك وتفتح بشاشة كاملة</div></div></div>
    <div class="sub" style="margin-top:10px">المكتبة: ${S.catalog.albums.length} ألبوم · ${S.catalog.tracks.length} أغنية</div>`);
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  if (el.dataset.action === 'create-playlist-confirm') {
    const name = $('#plName')?.value?.trim(); const p = createPlaylist(name); closeSheet();
    if (S.current) addToPlaylist(p.id, S.current.id);
    location.hash = '#/playlist/' + p.id;
  }
  if (el.dataset.action === 'rename-confirm') {
    const p = S.playlists.find(x => x.id === el.dataset.id); const name = $('#plName')?.value?.trim();
    if (p && name) { p.name = name; LS.set('playlists', S.playlists); renderSidePlaylists(); render(); }
    closeSheet();
  }
});

/* keyboard */
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  if (e.code === 'ArrowRight') nextTrack();
  if (e.code === 'ArrowLeft') prevTrack();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
boot();
renderSidePlaylists();
setTimeout(renderInstallBanner, 1200);
$('#shuffleBtn').style.color = S.shuffle ? '#ff9d63' : '';
$('#repeatBtn').style.color = S.repeat !== 'off' ? '#ff9d63' : '';
