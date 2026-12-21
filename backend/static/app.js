// Recap Studio — interface
'use strict';

/* ============================================================ utilidades */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const html = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const D = window.desktop || null;

const IC = {
  upload: '<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  play: '<path d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l11-7.2c.6-.4.6-1.2 0-1.6l-11-7.2C7.9 3.5 7 4 7 4.8z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  export: '<path d="M12 4v11m0 0l-4-4m4 4l4-4"/><path d="M4 17v1a2 2 0 002 2h12a2 2 0 002-2v-1"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 015.5 5H9l2 2h7.5A2.5 2.5 0 0121 9.5v7a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 16.5z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  split: '<path d="M3 12h18M12 3v5m0 0l-3-3m3 3l3-3M12 21v-5m0 0l-3 3m3-3l3 3"/>',
  merge: '<path d="M12 3v7m0 0l-3-3m3 3l3-3M12 21v-7m0 0l-3 3m3-3l3 3M4 12h16"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A9.8 9.8 0 0112 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.6M6.6 6.6C4.6 8 3.4 10 3 12c1 2.5 5 7 9 7 1.6 0 3-.4 4.3-1.1"/>',
  eye: '<path d="M2.5 12C4 8 7.6 5 12 5s8 3 9.5 7c-1.5 4-5.1 7-9.5 7s-8-3-9.5-7z"/><circle cx="12" cy="12" r="3"/>',
  refresh: '<path d="M20 11a8 8 0 00-14.9-3.5M4 4v4h4M4 13a8 8 0 0014.9 3.5M20 20v-4h-4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M17 6l3 3M15 8l2 2"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h4"/>',
  wand: '<path d="M15 4V2M15 10V8M11 6h2M17 6h2M4 20L14 10"/><path d="M18.5 13.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  draw: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/>',
  pointer: '<path d="M5 3l14 7-6 1.5L11 18z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  sub: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4M13 15h4M7 11h10"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${IC[n] || ''}</svg>`;

const LANG_NAMES = { pt: 'Português', en: 'Inglês', es: 'Espanhol' };
const STYLE_NAMES = { natural: 'Natural', dramatico: 'Dramático', epico: 'Épico', comedia: 'Comédia', misterio: 'Mistério', calmo: 'Calmo' };
const FX_SHORT = { none: 'Sem efeito', push_in: 'Zoom in', pull_back: 'Zoom out', fast_pullback: 'Zoom out rápido', pan_down: 'Pan ↓', pan_up: 'Pan ↑', pan_lr: 'Pan →', pan_rl: 'Pan ←', reveal_tb: 'Revelar ↓', reveal_lr: 'Revelar →', reveal_rl: 'Revelar ←' };
const fmtDur = s => s == null ? '' : s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fmtClock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const voiceName = v => (v || '').replace(/Neural$/, '').split('-').slice(2).join(' ') || v;
const timeAgo = ts => { const d = (Date.now() / 1000 - ts); if (d < 60) return 'agora'; if (d < 3600) return `há ${Math.floor(d / 60)} min`; if (d < 86400) return `há ${Math.floor(d / 3600)} h`; return `há ${Math.floor(d / 86400)} d`; };

async function api(url, opt = {}) {
  const o = { ...opt };
  if (o.body && !(o.body instanceof FormData)) { o.body = JSON.stringify(o.body); o.headers = { 'Content-Type': 'application/json' }; }
  let r;
  try { r = await fetch(url, o); } catch { throw new Error('O motor do app não respondeu.'); }
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch { } throw new Error(m); }
  return (r.headers.get('content-type') || '').includes('json') ? r.json() : r;
}
const post = (u, body) => api(u, { method: 'POST', body: body || {} });
const put = (u, body) => api(u, { method: 'PUT', body });

function toast(msg, kind = '', action) {
  const t = html(`<div class="toast ${kind}">${icon(kind === 'bad' ? 'alert' : kind === 'ok' ? 'check' : 'info')}<div>${esc(msg)}</div></div>`);
  if (action) { const b = html(`<button>${esc(action.label)}</button>`); b.onclick = () => { action.fn(); t.remove(); }; t.appendChild(b); }
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), kind === 'bad' ? 9000 : 4500);
}

/* ---------- modal ---------- */
let openModals = [];
function modal({ title, sub, ic = 'info', body, foot, cls = '', onClose }) {
  const ov = html(`<div class="overlay"><div class="modal ${cls}">
    ${title ? `<div class="mhead"><div class="ic">${icon(ic, 'lg')}</div><div class="grow"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button class="btn ghost icon sm" data-close>${icon('x')}</button></div>` : ''}
    <div class="mbody-wrap" style="display:contents"></div>
    ${foot !== undefined ? `<div class="mfoot"></div>` : ''}
  </div></div>`);
  const m = ov.firstElementChild;
  const wrap = $('.mbody-wrap', m);
  if (typeof body === 'string') wrap.replaceWith(html(`<div class="mbody">${body}</div>`)); else wrap.replaceWith(body);
  if (foot !== undefined) { const f = $('.mfoot', m); if (typeof foot === 'string') f.innerHTML = foot; else f.appendChild(foot); }
  const close = () => { ov.remove(); openModals = openModals.filter(x => x !== api_); onClose && onClose(); };
  const api_ = { el: m, ov, close };
  $$('[data-close]', m).forEach(b => b.onclick = close);
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  document.body.appendChild(ov);
  openModals.push(api_);
  return api_;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('.menu-pop')) closeMenu(); else if (openModals.length) openModals[openModals.length - 1].close(); } });

function confirmBox(title, text, okLabel = 'Confirmar', danger = false) {
  return new Promise(res => {
    const m = modal({ title, ic: danger ? 'alert' : 'info', body: `<p style="margin:0;color:var(--text-2);line-height:1.55">${esc(text)}</p>`,
      foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" id="okb">${esc(okLabel)}</button>`,
      onClose: () => res(false) });
    $('#okb', m.el).onclick = () => { res(true); m.ov.remove(); openModals = openModals.filter(x => x !== m); };
  });
}

/* ---------- menu ---------- */
function closeMenu() { $$('.menu-pop').forEach(x => x.remove()); }
function menu(anchor, items) {
  closeMenu();
  const m = html('<div class="menu-pop"></div>');
  for (const it of items) {
    if (it === '-') { m.appendChild(html('<hr>')); continue; }
    const b = html(`<button class="${it.cls || ''}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`);
    b.onclick = e => { e.stopPropagation(); closeMenu(); it.fn(); };
    m.appendChild(b);
  }
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.min(r.left, innerWidth - mw - 8) + 'px';
  m.style.top = (r.bottom + mh + 8 > innerHeight ? r.top - mh - 4 : r.bottom + 4) + 'px';
  setTimeout(() => document.addEventListener('mousedown', function h(e) { if (!m.contains(e.target)) { closeMenu(); document.removeEventListener('mousedown', h); } }), 0);
}

/* ============================================================ temas */
const THEMES = [
  ['dark-orange', 'Preto e laranja', '#15181F', '#F2542D'],
  ['dark-blue', 'Preto e azul', '#15181F', '#2F7BF5'],
  ['dark-purple', 'Preto e roxo', '#15181F', '#8B5CF6'],
  ['dark-green', 'Preto e verde', '#15181F', '#10B981'],
  ['dark-red', 'Preto e vermelho', '#15181F', '#EF4444'],
  ['dark-pink', 'Preto e rosa', '#15181F', '#EC4899'],
  ['light-orange', 'Branco e laranja', '#FFFFFF', '#F2542D'],
  ['light-blue', 'Branco e azul', '#FFFFFF', '#2F7BF5'],
  ['light-purple', 'Branco e roxo', '#FFFFFF', '#8B5CF6'],
];
function applyTheme(id) {
  const t = THEMES.find(x => x[0] === id) || THEMES[0];
  document.documentElement.dataset.theme = t[0];
  localStorage.setItem('theme', t[0]);
  const dark = t[0].startsWith('dark');
  if (D && D.setTheme) D.setTheme({ color: t[2], symbol: dark ? '#ECEEF3' : '#1D2433', bg: dark ? '#0D0F14' : '#F5F6F8', accent: t[3] });
}
applyTheme(localStorage.getItem('theme') || 'dark-orange');

/* ============================================================ estado */
const S = {
  meta: null, settings: null, view: 'home', P: null, filter: 'all', q: '', sel: new Set(), active: null,
  job: null, voices: {}, zoom: 1, drawMode: false, audio: null,
};

/* ---------- tarefas em segundo plano ---------- */
async function runJob(startUrl, body, { label, onDone, refresh } = {}) {
  if (S.job) { toast('Espere a tarefa atual terminar.', 'bad'); return null; }
  let jid;
  try { jid = (await post(startUrl, body)).job; } catch (e) { toast(e.message, 'bad'); return null; }
  S.job = { id: jid, label, progress: 0, message: label };
  renderJob();
  let last = 0;
  try {
    while (true) {
      await sleep(700);
      const j = await api('/api/jobs/' + jid);
      S.job.progress = j.progress; S.job.message = j.message;
      renderJob();
      if (refresh && S.P && Date.now() - last > 1500) { last = Date.now(); await reloadProject(true); }
      if (j.status === 'running') continue;
      S.job = null; renderJob();
      if (S.P) await reloadProject();
      if (j.status === 'error') { toast(j.error, 'bad'); return null; }
      if (j.status === 'cancelled') { toast('Tarefa cancelada.'); return null; }
      onDone && onDone(j.result);
      return j.result;
    }
  } catch (e) { S.job = null; renderJob(); toast(e.message, 'bad'); return null; }
}
function renderJob() {
  const el = $('#jobpill');
  if (!S.job) { el.classList.add('hidden'); document.dispatchEvent(new Event('jobchange')); updateToolbarState(); return; }
  el.classList.remove('hidden');
  const pct = Math.round((S.job.progress || 0) * 100);
  el.innerHTML = `<div class="spin"></div><div class="msg">${esc(S.job.message || S.job.label)}</div><div class="minibar"><i style="width:${pct}%"></i></div><div class="pct">${pct}%</div><button class="btn ghost icon sm" title="Cancelar">${icon('x', 'sm')}</button>`;
  $('button', el).onclick = () => post(`/api/jobs/${S.job.id}/cancel`);
  document.dispatchEvent(new Event('jobchange'));
  updateToolbarState();
}

/* ============================================================ início */
async function showHome() {
  S.view = 'home'; S.P = null; S.sel.clear(); S.active = null; stopAudio();
  renderTitle();
  const app = $('#app');
  app.innerHTML = '<div class="view home"></div>';
  const root = $('.home', app);
  let list = [];
  try { list = await api('/api/projects'); } catch (e) { toast(e.message, 'bad'); }
  const needKey = S.settings && S.settings.provider === 'gemini' && !S.settings.has_key;
  const banner = needKey ? `<div class="banner"><div class="ic">${icon('sparkles', 'lg')}</div><div class="grow"><b>Escolha a IA que escreve os roteiros</b><span>Use o Ollama, que já está no seu PC (sem chave, offline), ou o Gemini do Google (grátis, precisa de chave).</span></div><button class="btn" id="bKey">${icon('key')} Usar Gemini</button><button class="btn primary" id="bOll">${icon('cpu')} Usar Ollama</button></div>` : '';
  if (!list.length) {
    root.innerHTML = `${banner}<div class="empty-home">
      <svg viewBox="0 0 64 64" width="72" height="72"><rect width="64" height="64" rx="16" style="fill:var(--accent)"/><rect x="14" y="16" width="20" height="32" rx="4" fill="#fff"/><rect x="38" y="16" width="12" height="14" rx="3" fill="#fff" opacity=".75"/><path d="M40 36.5v9l8-4.5z" fill="#fff"/></svg>
      <h2>Crie seu primeiro recap</h2><p>Transforme um capítulo de manhwa em vídeo narrado, pronto pro YouTube.</p>
      <button class="btn primary lg" id="bNew">${icon('plus')} Novo capítulo</button>
      <div class="howto">
        <div><b><em>1</em>Importe</b><span>Arraste as páginas do capítulo.</span></div>
        <div><b><em>2</em>Corte</b><span>Os quadros são encontrados sozinhos.</span></div>
        <div><b><em>3</em>Narre</b><span>A IA escreve e a voz lê cada cena.</span></div>
        <div><b><em>4</em>Exporte</b><span>MP4 com movimento e legenda.</span></div>
      </div></div>`;
  } else {
    root.innerHTML = `${banner}<div class="home-head"><div class="grow"><h1>Seus capítulos</h1><p>${list.length} ${list.length === 1 ? 'capítulo' : 'capítulos'} · salvos em ${esc(S.settings?.data_dir || '')}</p></div>
      <button class="btn" id="bFolder">${icon('folder')} Abrir pasta</button><button class="btn primary" id="bNew">${icon('plus')} Novo capítulo</button></div>
      <div class="grid"></div>`;
    const grid = $('.grid', root);
    grid.appendChild(Object.assign(html(`<div class="card new"><div><div class="plus">${icon('plus', 'lg')}</div>Novo capítulo</div></div>`), { onclick: newChapter }));
    for (const p of list) {
      const steps = [p.scenes > 0, p.scenes > 0 && p.scripted >= p.scenes, p.scenes > 0 && p.voiced >= p.scenes, !!p.exported];
      const status = p.exported ? '<span class="pill ok"><span class="dot"></span>Exportado</span>' : p.scenes ? `<span class="pill accent"><span class="dot"></span>${p.scripted}/${p.scenes} roteiro</span>` : p.pages ? '<span class="pill warn"><span class="dot"></span>Cortar cenas</span>' : '<span class="pill"><span class="dot"></span>Novo</span>';
      const c = html(`<div class="card">
        <div class="cover" ${p.thumb ? `style="background-image:url('${esc(p.thumb)}')"` : ''}>${p.thumb ? '' : `<div class="ph">${icon('image', 'lg')}</div>`}<div class="tag">${status}</div></div>
        <div class="body"><h3>${esc(p.name)}</h3><div class="sub">${esc(p.series || 'Sem série')} · ${LANG_NAMES[p.lang] || p.lang}</div>
          <div class="steps">${steps.map(s => `<i class="${s ? 'on' : ''}"></i>`).join('')}</div>
          <div class="meta"><span>${p.scenes ? p.scenes + ' cenas' : p.pages + ' páginas'}</span><span>${timeAgo(p.updated)}</span></div></div>
        <button class="btn icon sm menu">${icon('more')}</button></div>`);
      c.onclick = () => openProject(p.slug);
      $('.menu', c).onclick = e => {
        e.stopPropagation();
        menu(e.currentTarget, [
          { label: 'Abrir', icon: 'folder', fn: () => openProject(p.slug) },
          { label: 'Mostrar arquivos', icon: 'folder', fn: () => D ? D.openPath(`${S.settings.data_dir}\\${p.slug}`) : null },
          '-',
          { label: 'Apagar capítulo', icon: 'trash', cls: 'danger', fn: async () => { if (await confirmBox('Apagar capítulo?', `"${p.name}" e todos os arquivos dele (cenas, áudios e vídeos) serão apagados.`, 'Apagar', true)) { await api('/api/projects/' + p.slug, { method: 'DELETE' }); showHome(); } } },
        ]);
      };
      grid.appendChild(c);
    }
  }
  $('#bNew', root).onclick = newChapter;
  if ($('#bKey', root)) $('#bKey', root).onclick = () => openSettings(true);
  if ($('#bOll', root)) $('#bOll', root).onclick = () => setupOllama();
  if ($('#bFolder', root)) $('#bFolder', root).onclick = () => D ? D.openPath(S.settings.data_dir) : toast(S.settings.data_dir);
}

async function newChapter() {
  const series = await api('/api/series').catch(() => []);
  const m = modal({
    title: 'Novo capítulo', sub: 'Cada capítulo vira um vídeo.', ic: 'plus',
    body: `<div class="field"><label>Nome do capítulo</label><input class="input" id="nName" placeholder="Ex.: Solo Leveling · Capítulo 12" autofocus></div>
      <div class="field"><label>Série</label><input class="input" id="nSeries" list="seriesList" placeholder="Ex.: Solo Leveling"><datalist id="seriesList">${series.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <div class="hint">Capítulos da mesma série compartilham a memória dos personagens e as suas preferências.</div></div>
      <div class="field"><label>Idioma da narração</label><div class="seg" id="nLang">${Object.keys(LANG_NAMES).map((k, i) => `<button data-v="${k}" class="${i === 0 ? 'on' : ''}">${LANG_NAMES[k]}</button>`).join('')}</div></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="nOk">Criar capítulo</button>`,
  });
  let lang = 'pt';
  $$('#nLang button', m.el).forEach(b => b.onclick = () => { lang = b.dataset.v; $$('#nLang button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  const go = async () => {
    const name = $('#nName', m.el).value.trim();
    if (!name) { $('#nName', m.el).focus(); return; }
    const r = await post('/api/projects', { name, series: $('#nSeries', m.el).value.trim(), lang });
    m.close(); openProject(r.slug);
  };
  $('#nOk', m.el).onclick = go;
  $('#nName', m.el).onkeydown = e => { if (e.key === 'Enter') go(); };
  setTimeout(() => $('#nName', m.el).focus(), 50);
}

/* ============================================================ título */
function renderTitle() {
  const cr = $('#crumb');
  const ex = $('#btnExport');
  if (S.view === 'project' && S.P) {
    cr.innerHTML = `<span>/</span><button id="crumbBtn" title="Trocar de capítulo"><span>${esc(S.P.name)}</span>${S.P.series ? `<small>${esc(S.P.series)}</small>` : ''}${icon('down', 'sm')}</button>`;
    $('#crumbBtn').onclick = async e => {
      const list = await api('/api/projects');
      menu(e.currentTarget, [
        { label: 'Todos os capítulos', icon: 'left', fn: showHome }, '-',
        ...list.slice(0, 12).map(p => ({ label: p.name, cls: p.slug === S.P.slug ? 'on' : '', fn: () => openProject(p.slug) })),
        '-', { label: 'Renomear', icon: 'sliders', fn: renameChapter },
        { label: 'Novo capítulo', icon: 'plus', fn: newChapter },
      ]);
    };
    ex.classList.remove('hidden');
    ex.innerHTML = `${icon('film')} Prévia e exportar`;
    ex.disabled = !S.P.scenes.length;
  } else { cr.innerHTML = ''; ex.classList.add('hidden'); }
}
async function renameChapter() {
  const m = modal({ title: 'Renomear capítulo', ic: 'sliders',
    body: `<div class="field"><label>Nome</label><input class="input" id="rn" value="${esc(S.P.name)}"></div><div class="field"><label>Série</label><input class="input" id="rs" value="${esc(S.P.series)}"></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="rok">Salvar</button>` });
  $('#rok', m.el).onclick = async () => { S.P = await put('/api/projects/' + S.P.slug, { name: $('#rn', m.el).value.trim() || S.P.name, series: $('#rs', m.el).value.trim() }); m.close(); renderTitle(); };
}
$('#brand').onclick = () => showHome();
$('#btnSettings').innerHTML = icon('sliders', 'lg');
$('#btnSettings').onclick = () => openSettings();
$('#btnExport').onclick = () => openExport();

/* ============================================================ capítulo */
async function openProject(slug) {
  try { S.P = await api('/api/projects/' + slug); } catch (e) { toast(e.message, 'bad'); return showHome(); }
  S.view = 'project'; S.sel.clear(); S.active = null; S.filter = 'all'; S.q = ''; S.zoom = 1; S.drawMode = false;
  renderTitle(); renderProject();
}
async function reloadProject(soft) {
  if (!S.P) return;
  const slug = S.P.slug;
  const fresh = await api('/api/projects/' + slug).catch(() => null);
  if (!fresh || !S.P || S.P.slug !== slug) return;
  const hadScenes = S.P.scenes.length, hadPages = S.P.pages.length;
  S.P = fresh;
  if (soft && hadScenes === fresh.scenes.length && hadPages === fresh.pages.length && $('#tbody')) { refreshRows(); refreshCounts(); updateToolbarState(); return; }
  renderTitle(); renderProject();
}

function sceneStatus(s) {
  if (s.skip) return ['', 'Ignorada'];
  if (!s.text) return ['warn', 'Sem roteiro'];
  if (!s.audio) return ['info', 'Sem voz'];
  return ['ok', 'Pronta'];
}
function counts() {
  const sc = S.P.scenes;
  const act = sc.filter(s => !s.skip);
  return {
    all: sc.length, noscript: act.filter(s => !s.text).length, novoice: act.filter(s => s.text && !s.audio).length,
    nofx: act.filter(s => !s.effect || s.effect === 'none').length, done: act.filter(s => s.text && s.audio).length, skip: sc.length - act.length,
  };
}
function visibleScenes() {
  const q = S.q.trim().toLowerCase();
  return S.P.scenes.map((s, i) => ({ s, n: i + 1 })).filter(({ s }) => {
    if (q && !(s.text || '').toLowerCase().includes(q)) return false;
    switch (S.filter) {
      case 'noscript': return !s.skip && !s.text;
      case 'novoice': return !s.skip && s.text && !s.audio;
      case 'nofx': return !s.skip && (!s.effect || s.effect === 'none');
      case 'done': return !s.skip && s.text && s.audio;
      case 'skip': return s.skip;
      default: return true;
    }
  });
}

function renderProject() {
  const P = S.P, app = $('#app');
  const hasScenes = P.scenes.length > 0;
  app.innerHTML = `<div class="view">
    <div class="toolbar" id="toolbar"></div>
    ${hasScenes ? `<div class="filters" id="filters"></div>` : ''}
    <div class="workspace">
      ${hasScenes ? `<div class="tablewrap" id="tablewrap"></div><div class="side" id="side"></div>` : `<div class="importer" id="importer"></div>`}
    </div></div>`;
  renderToolbar();
  if (hasScenes) { renderFilters(); renderTable(); renderSide(); }
  else renderImporter();
}

/* ---------- barra de etapas ---------- */
function renderToolbar() {
  const tb = $('#toolbar'); if (!tb) return;
  tb.innerHTML = `
    <button class="tool" data-step="import">${'<span class="n">1</span>'}Importar</button><span class="tsep"></span>
    <button class="tool" data-step="cut"><span class="n">2</span>Cortar cenas</button><span class="tsep"></span>
    <button class="tool" data-step="script"><span class="n">3</span>Roteiro com IA</button><span class="tsep"></span>
    <button class="tool" data-step="voice"><span class="n">4</span>Narração</button><span class="tsep"></span>
    <button class="tool" data-step="fx"><span class="n">5</span>Efeitos</button>
    <div class="grow"></div>
    <span class="muted" id="totalDur" style="font-size:12px;display:flex;gap:6px;align-items:center"></span>`;
  $$('.tool', tb).forEach(b => b.onclick = () => ({ import: importDialog, cut: cutDialog, script: scriptDialog, voice: voiceDialog, fx: effectsDialog }[b.dataset.step])());
  updateToolbarState();
}
function updateToolbarState() {
  const tb = $('#toolbar'); if (!tb || !S.P) return;
  const P = S.P, c = counts(), act = P.scenes.filter(s => !s.skip);
  const done = { import: P.pages.length > 0, cut: P.scenes.length > 0, script: act.length > 0 && c.noscript === 0, voice: act.length > 0 && c.noscript === 0 && c.novoice === 0, fx: act.length > 0 && c.nofx < act.length };
  const order = ['import', 'cut', 'script', 'voice', 'fx'];
  const next = order.find(k => !done[k]);
  $$('.tool', tb).forEach(b => {
    const k = b.dataset.step;
    b.classList.toggle('done', !!done[k]); b.classList.toggle('next', k === next);
    $('.n', b).innerHTML = done[k] && k !== next ? icon('check', 'sm') : order.indexOf(k) + 1;
    b.disabled = !!S.job || (k !== 'import' && k !== 'cut' && !P.scenes.length) || (k === 'cut' && !P.pages.length);
  });
  const tot = act.reduce((a, s) => a + (s.dur || P.export.silent_dur) + P.export.gap, 0);
  if ($('#totalDur')) $('#totalDur').innerHTML = P.scenes.length ? `${icon('clock', 'sm')} Vídeo de ~${fmtClock(tot)} · ${act.length} cenas` : '';
  const ex = $('#btnExport'); if (ex) ex.disabled = !P.scenes.length || !!S.job;
}

/* ---------- filtros ---------- */
function renderFilters() {
  const f = $('#filters'); if (!f) return;
  if (S.sel.size) {
    f.innerHTML = `<div class="selbar"><b>${S.sel.size} ${S.sel.size === 1 ? 'cena selecionada' : 'cenas selecionadas'}</b>
      <button class="btn sm" data-a="script">${icon('sparkles', 'sm')} Escrever roteiro</button>
      <button class="btn sm" data-a="voice">${icon('mic', 'sm')} Narrar</button>
      <button class="btn sm" data-a="fx">${icon('layers', 'sm')} Efeito</button>
      <button class="btn sm" data-a="skip">${icon('eyeoff', 'sm')} Ignorar / usar</button>
      <button class="btn sm danger" data-a="del">${icon('trash', 'sm')} Apagar</button>
      <div class="grow"></div><button class="btn ghost sm" data-a="clear">${icon('x', 'sm')} Limpar seleção</button></div>`;
    $$('[data-a]', f).forEach(b => b.onclick = e => selAction(b.dataset.a, e.currentTarget));
    return;
  }
  const c = counts();
  const chips = [['all', 'Todas', c.all], ['noscript', 'Sem roteiro', c.noscript], ['novoice', 'Sem voz', c.novoice], ['nofx', 'Sem efeito', c.nofx], ['done', 'Prontas', c.done]];
  if (c.skip) chips.push(['skip', 'Ignoradas', c.skip]);
  f.innerHTML = chips.map(([k, l, n]) => `<button class="fchip ${S.filter === k ? 'on' : ''}" data-f="${k}">${l}<em>${n}</em></button>`).join('') +
    `<div class="grow"></div><div class="search">${icon('search', 'sm')}<input class="input" id="q" placeholder="Buscar no roteiro..." value="${esc(S.q)}"></div>`;
  $$('[data-f]', f).forEach(b => b.onclick = () => { S.filter = b.dataset.f; renderFilters(); renderTable(); });
  $('#q', f).oninput = e => { S.q = e.target.value; renderTable(); };
}
function refreshCounts() { if (!S.sel.size) { const q = $('#q'); const had = document.activeElement === q; renderFilters(); if (had) { const n = $('#q'); n.focus(); n.selectionStart = n.value.length; } } updateToolbarState(); }

async function selAction(a, anchor) {
  const ids = [...S.sel];
  if (a === 'clear') { S.sel.clear(); renderFilters(); renderTable(); return; }
  if (a === 'script') return scriptDialog(ids);
  if (a === 'voice') return voiceDialog(ids);
  if (a === 'fx') {
    return menu(anchor, [{ label: 'Sortear entre os efeitos escolhidos', icon: 'wand', fn: async () => { S.P = await post(`/api/projects/${S.P.slug}/effects`, { allowed: S.P.effects_allowed, ids }); renderProject(); } }, '-',
      ...Object.entries(S.meta.effects).map(([k, v]) => ({ label: v, fn: () => saveScenes(ids.map(id => ({ id, effect: k }))) }))]);
  }
  if (a === 'skip') {
    const allSkip = ids.every(id => S.P.scenes.find(s => s.id === id)?.skip);
    return saveScenes(ids.map(id => ({ id, skip: !allSkip })));
  }
  if (a === 'del') {
    if (!await confirmBox('Apagar cenas?', `${ids.length} cenas serão removidas do vídeo. Pra só esconder, use "Ignorar".`, 'Apagar', true)) return;
    S.P = await post(`/api/projects/${S.P.slug}/scenes/delete`, { ids }); S.sel.clear(); renderProject();
  }
}

async function saveScenes(list, rerender = true) {
  try {
    S.P = await put('/api/projects/' + S.P.slug, { scenes: list });
    if (rerender) { refreshRows(); refreshCounts(); renderBoxes(); }
  } catch (e) { toast(e.message, 'bad'); }
}

/* ---------- tabela ---------- */
function renderTable() {
  const tw = $('#tablewrap'); if (!tw) return;
  const rows = visibleScenes();
  tw.innerHTML = `<table class="scenes"><thead><tr>
    <th class="c-sel"><input type="checkbox" id="selAll"></th><th>#</th><th>Cena</th><th>Roteiro <span style="text-transform:none;letter-spacing:0;font-weight:500">· ${LANG_NAMES[S.P.lang]}</span></th><th>Voz</th><th>Efeito</th><th>Status</th><th></th>
    </tr></thead><tbody id="tbody"></tbody></table>${rows.length ? '' : '<div class="list-empty">Nenhuma cena neste filtro.</div>'}`;
  const tb = $('#tbody');
  for (const { s, n } of rows) tb.appendChild(rowEl(s, n));
  const all = $('#selAll');
  all.checked = rows.length && rows.every(r => S.sel.has(r.s.id));
  all.onchange = () => { rows.forEach(r => all.checked ? S.sel.add(r.s.id) : S.sel.delete(r.s.id)); renderFilters(); renderTable(); };
  $$('textarea', tb).forEach(autosize);
}
function autosize(t) { t.style.height = 'auto'; t.style.height = Math.max(62, t.scrollHeight + 2) + 'px'; }

function rowEl(s, n) {
  const tr = html(`<tr data-id="${s.id}"></tr>`);
  fillRow(tr, s, n);
  return tr;
}
function fillRow(tr, s, n) {
  const [st, stl] = sceneStatus(s);
  tr.className = `${S.active === s.id ? 'active' : ''} ${s.skip ? 'skip' : ''}`;
  const playing = S.audio && S.audio.id === s.id;
  tr.innerHTML = `
    <td class="c-sel"><input type="checkbox" ${S.sel.has(s.id) ? 'checked' : ''}></td>
    <td class="c-num">${String(n).padStart(2, '0')}</td>
    <td class="c-img"><img loading="lazy" src="/files/${S.P.slug}/scenes/${s.id}_t.jpg?v=${s.img_v || ''}"></td>
    <td class="c-txt"><textarea spellcheck="false" placeholder="${s.skip ? 'Cena ignorada (não entra no vídeo)' : 'Sem narração. Gere com a IA ou escreva aqui.'}"></textarea></td>
    <td class="c-voice">${s.audio ? `<div class="voicecell"><button class="play ${playing ? 'playing' : ''}" title="Ouvir">${icon(playing ? 'pause' : 'play', 'sm')}</button><div><div class="vn">${esc(voiceName(s.voice || S.P.voice))}</div><div class="vd">${fmtDur(s.dur)}</div></div></div>` : `<div class="voicecell faint">—</div>`}</td>
    <td class="c-fx"><button class="fxbtn ${!s.effect || s.effect === 'none' ? 'none' : ''}">${icon('layers', 'sm')}<span>${esc(FX_SHORT[s.effect || 'none'])}</span>${icon('down', 'sm')}</button></td>
    <td class="c-st"><span class="pill ${st}"><span class="dot"></span>${stl}</span></td>
    <td class="c-more"><button class="btn ghost icon sm">${icon('more')}</button></td>`;
  const ta = $('textarea', tr);
  ta.value = s.text || '';
  ta.oninput = () => { autosize(ta); queueText(s.id, ta.value); };
  ta.onfocus = () => setActive(s.id, false);
  $('input', tr).onchange = e => { e.target.checked ? S.sel.add(s.id) : S.sel.delete(s.id); renderFilters(); };
  $('img', tr).onclick = () => setActive(s.id, true);
  $('.c-num', tr).onclick = () => setActive(s.id, true);
  const pl = $('.play', tr); if (pl) pl.onclick = () => playScene(s);
  $('.fxbtn', tr).onclick = e => menu(e.currentTarget, Object.entries(S.meta.effects).map(([k, v]) => ({ label: v, cls: (s.effect || 'none') === k ? 'on' : '', fn: () => saveScenes([{ id: s.id, effect: k }]) })));
  $('.c-more button', tr).onclick = e => menu(e.currentTarget, [
    { label: 'Ver prévia da cena', icon: 'eye', fn: () => scenePreview(s.id) },
    { label: 'Escrever com a IA', icon: 'sparkles', fn: () => scriptDialog([s.id]) },
    { label: s.audio ? 'Refazer narração' : 'Narrar', icon: 'mic', fn: () => runJob(`/api/projects/${S.P.slug}/tts`, { ids: [s.id], redo: true }, { label: 'Narrando...' }) },
    '-',
    { label: 'Dividir no meio', icon: 'split', fn: async () => { try { S.P = await post(`/api/projects/${S.P.slug}/scenes/${s.id}/split`, { at: 0.5 }); renderProject(); } catch (er) { toast(er.message, 'bad'); } } },
    { label: 'Juntar com a próxima', icon: 'merge', fn: async () => { try { S.P = await post(`/api/projects/${S.P.slug}/scenes/${s.id}/merge`); renderProject(); } catch (er) { toast(er.message, 'bad'); } } },
    { label: s.skip ? 'Usar no vídeo' : 'Ignorar (não usar no vídeo)', icon: s.skip ? 'eye' : 'eyeoff', fn: () => saveScenes([{ id: s.id, skip: !s.skip }]) },
    '-',
    { label: 'Apagar cena', icon: 'trash', cls: 'danger', fn: async () => { S.P = await post(`/api/projects/${S.P.slug}/scenes/delete`, { ids: [s.id] }); S.sel.delete(s.id); renderProject(); } },
  ]);
}
function refreshRows() {
  const tb = $('#tbody'); if (!tb) return;
  const idx = new Map(S.P.scenes.map((s, i) => [s.id, i + 1]));
  for (const tr of $$('tr[data-id]', tb)) {
    const s = S.P.scenes.find(x => x.id === tr.dataset.id);
    if (!s) { tr.remove(); continue; }
    const ta = $('textarea', tr);
    if (document.activeElement === ta) { // não atrapalha quem está digitando
      const [st, stl] = sceneStatus(s);
      $('.c-st', tr).innerHTML = `<span class="pill ${st}"><span class="dot"></span>${stl}</span>`;
      continue;
    }
    fillRow(tr, s, idx.get(s.id));
    autosize($('textarea', tr));
  }
}

const textTimers = new Map();
function queueText(id, text) {
  clearTimeout(textTimers.get(id));
  const s = S.P.scenes.find(x => x.id === id); if (s) { if (s.text !== text) { s.audio = null; s.dur = null; } s.text = text; }
  textTimers.set(id, setTimeout(() => { textTimers.delete(id); saveScenes([{ id, text }]); }, 700));
}

function setActive(id, scroll) {
  S.active = id;
  $$('#tbody tr').forEach(tr => tr.classList.toggle('active', tr.dataset.id === id));
  $$('.box').forEach(b => b.classList.toggle('active', b.dataset.id === id));
  if (scroll) {
    const box = $(`.box[data-id="${id}"]`); if (box) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const tr = $(`#tbody tr[data-id="${id}"]`); if (tr) tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

/* ---------- áudio ---------- */
function stopAudio() { if (S.audio) { S.audio.el.pause(); const id = S.audio.id; S.audio = null; const s = S.P?.scenes.find(x => x.id === id); if (s) refreshRows(); } }
function playScene(s) {
  if (S.audio && S.audio.id === s.id) { stopAudio(); return; }
  stopAudio();
  const el = new Audio(`/files/${S.P.slug}/audio/${s.audio}`);
  S.audio = { id: s.id, el };
  el.onended = () => { if (S.audio && S.audio.el === el) { S.audio = null; refreshRows(); } };
  el.play(); refreshRows();
}

/* ---------- tira (lado direito) ---------- */
function renderSide() {
  const side = $('#side'); if (!side) return;
  const P = S.P;
  side.innerHTML = `
    <div class="side-head"><span class="title">Capítulo</span><span class="muted" style="font-size:12px">${P.scenes.length} cenas</span><div class="grow"></div>
      <button class="btn sm ${S.drawMode ? 'primary' : ''}" id="drawBtn" title="Desenhe um retângulo na tira pra criar uma cena">${icon('draw', 'sm')} Nova cena</button>
      <div class="zoom"><button id="zOut">${icon('minus', 'sm')}</button><span id="zv">${Math.round(S.zoom * 100)}%</span><button id="zIn">${icon('plus', 'sm')}</button></div></div>
    <div class="stripview" id="sv"><div class="strip ${S.drawMode ? 'draw' : ''}" id="strip"></div></div>
    <div class="side-foot"><div class="meta"><span>Arraste as bordas pra ajustar · duplo clique divide</span></div>
      <div class="row2"><select class="select" id="comic"><option value="manhwa">Manhwa / webtoon</option><option value="manga">Mangá (páginas)</option><option value="manhua">Manhua</option></select>
      <button class="btn" id="redetect">${icon('scissors')} Encontrar quadros</button></div></div>`;
  $('#comic', side).value = P.comic || 'manhwa';
  $('#comic', side).onchange = e => put('/api/projects/' + P.slug, { comic: e.target.value }).then(p => S.P = p);
  $('#redetect', side).onclick = cutDialog;
  $('#zIn', side).onclick = () => setZoom(S.zoom * 1.25);
  $('#zOut', side).onclick = () => setZoom(S.zoom / 1.25);
  $('#drawBtn', side).onclick = () => { S.drawMode = !S.drawMode; renderSide(); };
  const strip = $('#strip', side);
  strip.style.width = `calc(${(S.zoom * 100).toFixed(1)}% - 24px)`;
  strip.style.margin = '12px auto';
  (P.tiles || []).forEach((h, i) => strip.appendChild(html(`<img src="/files/${P.slug}/tiles/${String(i).padStart(3, '0')}.jpg?v=${P.tiles_v || ''}" style="aspect-ratio:${P.strip_size[0]}/${h}">`)));
  renderBoxes();
  setupDraw(strip);
  if (S.active) setTimeout(() => setActive(S.active, true), 50);
}
function setZoom(z) { S.zoom = Math.max(0.5, Math.min(4, z)); const sv = $('#sv'); const ratio = sv.scrollTop / Math.max(1, sv.scrollHeight); renderSide(); const n = $('#sv'); n.scrollTop = ratio * n.scrollHeight; }
function stripScale() { const st = $('#strip'); return st ? st.clientWidth / S.P.strip_size[0] : 1; }

function renderBoxes() {
  const strip = $('#strip'); if (!strip || !S.P.strip_size) return;
  $$('.box', strip).forEach(b => b.remove());
  const k = stripScale();
  S.P.scenes.forEach((s, i) => {
    const b = s.box;
    const el = html(`<div class="box ${s.skip ? 'skip' : ''} ${S.active === s.id ? 'active' : ''}" data-id="${s.id}" style="left:${b.x0 * k}px;top:${b.y0 * k}px;width:${(b.x1 - b.x0) * k}px;height:${(b.y1 - b.y0) * k}px">
      <div class="lab">${i + 1}</div><div class="h t"></div><div class="h b"></div><div class="hx l"></div><div class="hx r"></div></div>`);
    el.onmousedown = e => { if (S.drawMode) return; if (!e.target.classList.contains('h') && !e.target.classList.contains('hx')) { setActive(s.id, false); const tr = $(`#tbody tr[data-id="${s.id}"]`); if (tr) tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    el.ondblclick = async e => {
      if (S.drawMode) return;
      const r = el.getBoundingClientRect();
      const y = Math.round(b.y0 + (e.clientY - r.top) / k);
      try { S.P = await post(`/api/projects/${S.P.slug}/scenes/${s.id}/split`, { y }); renderProject(); toast('Cena dividida em duas.', 'ok'); } catch (er) { toast(er.message, 'bad'); }
    };
    $$('.h, .hx', el).forEach(h => h.onmousedown = e => startResize(e, s, el, h.classList.contains('t') ? 'y0' : h.classList.contains('b') ? 'y1' : h.classList.contains('l') ? 'x0' : 'x1'));
    strip.appendChild(el);
  });
}
function startResize(e, s, el, edge) {
  e.preventDefault(); e.stopPropagation();
  const k = stripScale(); const start = e.clientY, startX = e.clientX; const b = { ...s.box };
  const move = ev => {
    if (edge === 'y0' || edge === 'y1') b[edge] = Math.round(s.box[edge] + (ev.clientY - start) / k);
    else b[edge] = Math.round(s.box[edge] + (ev.clientX - startX) / k);
    if (b.y1 - b.y0 < 20 || b.x1 - b.x0 < 20) return;
    Object.assign(el.style, { left: b.x0 * k + 'px', top: b.y0 * k + 'px', width: (b.x1 - b.x0) * k + 'px', height: (b.y1 - b.y0) * k + 'px' });
  };
  const up = async () => {
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    if (JSON.stringify(b) !== JSON.stringify(s.box)) { await saveScenes([{ id: s.id, box: b }]); }
  };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
}
function setupDraw(strip) {
  strip.onmousedown = e => {
    if (!S.drawMode || e.button !== 0) return;
    e.preventDefault();
    const r0 = strip.getBoundingClientRect(); const k = stripScale();
    const x0 = e.clientX - r0.left, y0 = e.clientY - r0.top;
    const rect = html('<div class="drawrect"></div>'); strip.appendChild(rect);
    let x1 = x0, y1 = y0;
    const move = ev => { const r = strip.getBoundingClientRect(); x1 = Math.max(0, Math.min(r.width, ev.clientX - r.left)); y1 = Math.max(0, Math.min(r.height, ev.clientY - r.top)); Object.assign(rect.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px', width: Math.abs(x1 - x0) + 'px', height: Math.abs(y1 - y0) + 'px' }); };
    const up = async () => {
      removeEventListener('mousemove', move); removeEventListener('mouseup', up); rect.remove();
      const box = { x0: Math.round(Math.min(x0, x1) / k), y0: Math.round(Math.min(y0, y1) / k), x1: Math.round(Math.max(x0, x1) / k), y1: Math.round(Math.max(y0, y1) / k) };
      if (box.x1 - box.x0 < 30 || box.y1 - box.y0 < 30) return;
      try { S.P = await post(`/api/projects/${S.P.slug}/scenes`, { box }); S.drawMode = false; renderProject(); toast('Cena criada.', 'ok'); } catch (er) { toast(er.message, 'bad'); }
    };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  };
}
window.addEventListener('resize', () => { if ($('#strip')) renderBoxes(); });

/* ---------- importar ---------- */
function renderImporter() {
  const box = $('#importer'); if (!box) return;
  const P = S.P;
  if (!P.pages.length) {
    box.innerHTML = `<div class="drop" id="drop"><div class="big">${icon('upload', 'lg')}</div>
      <h2>Importe o capítulo</h2><p>Arraste aqui as páginas (ou a tira inteira do webtoon), ou uma pasta.<br>A ordem segue o nome dos arquivos: 1, 2, 3... 10.</p>
      <div class="acts"><button class="btn primary lg" id="pImgs">${icon('image')} Escolher imagens</button><button class="btn lg" id="pDir">${icon('folder')} Escolher pasta</button></div></div>`;
  } else {
    box.innerHTML = `<div class="drop" id="drop"><div class="big">${icon('scissors', 'lg')}</div>
      <h2>${P.pages.length} ${P.pages.length === 1 ? 'imagem importada' : 'imagens importadas'}</h2><p>Agora o app encontra cada quadro do capítulo e corta em cenas.<br>Depois você revisa e ajusta como quiser.</p>
      <div class="acts"><button class="btn primary lg" id="pCut">${icon('scissors')} Encontrar quadros</button><button class="btn lg" id="pImgs">${icon('plus')} Adicionar mais</button><button class="btn lg ghost danger" id="pClear">${icon('trash')} Limpar</button></div>
      <div class="pages">${P.pages.slice(0, 40).map(f => `<img loading="lazy" src="/files/${P.slug}/pages/${encodeURIComponent(f)}">`).join('')}</div></div>`;
    $('#pCut', box).onclick = () => cutDialog();
    $('#pClear', box).onclick = async () => { await api(`/api/projects/${P.slug}/pages`, { method: 'DELETE' }); reloadProject(); };
  }
  $('#pImgs', box).onclick = pickImages;
  if ($('#pDir', box)) $('#pDir', box).onclick = pickFolder;
  setupDrop($('#drop', box));
}
function setupDrop(el) {
  el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = async e => {
    e.preventDefault(); el.classList.remove('over');
    const files = [...e.dataTransfer.files];
    if (D) { const paths = files.map(f => D.pathForFile(f)).filter(Boolean); if (paths.length) return importPaths(paths); }
    const fd = new FormData(); files.forEach(f => fd.append('files', f, f.name));
    const r = await api(`/api/projects/${S.P.slug}/pages`, { method: 'POST', body: fd });
    toast(`${r.added} imagens importadas.`, 'ok'); reloadProject();
  };
}
async function importPaths(paths) {
  const r = await post(`/api/projects/${S.P.slug}/import_paths`, { paths });
  toast(r.added ? `${r.added} imagens importadas.` : 'Nenhuma imagem encontrada aí.', r.added ? 'ok' : 'bad');
  await reloadProject();
}
async function pickImages() {
  if (D) { const p = await D.pickImages(); if (p.length) importPaths(p); return; }
  const inp = html('<input type="file" multiple accept="image/*">');
  inp.onchange = async () => { const fd = new FormData(); [...inp.files].forEach(f => fd.append('files', f, f.name)); await api(`/api/projects/${S.P.slug}/pages`, { method: 'POST', body: fd }); reloadProject(); };
  inp.click();
}
async function pickFolder() { if (D) { const p = await D.pickFolder(); if (p.length) importPaths(p); } else pickImages(); }
function importDialog() {
  if (!S.P.scenes.length) { renderProject(); return; }
  const m = modal({ title: 'Importar páginas', sub: `${S.P.pages.length} imagens neste capítulo`, ic: 'upload',
    body: `<div class="drop" id="drop2" style="padding:30px"><div class="big">${icon('upload', 'lg')}</div><p style="margin-bottom:16px">Arraste mais imagens aqui ou escolha abaixo.<br>Depois clique em <b>Encontrar quadros</b> de novo.</p>
      <div class="acts"><button class="btn primary" id="i1">${icon('image')} Escolher imagens</button><button class="btn" id="i2">${icon('folder')} Pasta</button></div></div>`,
    foot: `<button class="btn danger" id="iClear">${icon('trash')} Remover todas as páginas</button><div class="grow"></div><button class="btn" data-close>Fechar</button>` });
  $('#i1', m.el).onclick = async () => { await pickImages(); m.close(); };
  $('#i2', m.el).onclick = async () => { await pickFolder(); m.close(); };
  setupDrop($('#drop2', m.el));
  $('#iClear', m.el).onclick = async () => { if (await confirmBox('Remover páginas?', 'As imagens importadas serão removidas. As cenas já cortadas continuam.', 'Remover', true)) { await api(`/api/projects/${S.P.slug}/pages`, { method: 'DELETE' }); m.close(); reloadProject(); } };
}

/* ============================================================ etapas */
async function cutDialog() {
  const P = S.P;
  const run = async (sens, comic) => {
    await runJob(`/api/projects/${P.slug}/detect`, { sensitivity: sens, comic }, { label: 'Procurando quadros...', onDone: r => toast(`${r.scenes} cenas encontradas. Revise na lista e na tira ao lado.`, 'ok') });
  };
  if (!P.scenes.length) return run('normal', P.comic || 'manhwa');
  const m = modal({ title: 'Encontrar quadros', sub: 'Corta o capítulo em cenas automaticamente', ic: 'scissors',
    body: `<div class="field"><label>Tipo</label><select class="select" id="cComic"><option value="manhwa">Manhwa / webtoon (tira vertical)</option><option value="manga">Mangá (páginas)</option><option value="manhua">Manhua</option></select></div>
      <div class="field"><label>Separação entre quadros</label><div class="seg" id="cSens"><button data-v="alta">Junta pouco</button><button data-v="normal" class="on">Normal</button><button data-v="baixa">Junta mais</button></div>
      <div class="hint">Se vierem quadros grudados, use "Junta pouco". Se vierem picados demais, "Junta mais".</div></div>
      <div class="check callout accent">${icon('alert')}<div><b>Isso recomeça as cenas</b><span>O roteiro, as narrações e os efeitos atuais (${P.scenes.length} cenas) serão apagados.</span></div></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="cGo">${icon('scissors')} Encontrar quadros</button>` });
  $('#cComic', m.el).value = P.comic || 'manhwa';
  let sens = 'normal';
  $$('#cSens button', m.el).forEach(b => b.onclick = () => { sens = b.dataset.v; $$('#cSens button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#cGo', m.el).onclick = () => { const c = $('#cComic', m.el).value; m.close(); run(sens, c); };
}

/* ---------- roteiro ---------- */
async function scriptDialog(ids) {
  const P = S.P;
  ids = Array.isArray(ids) ? ids : [...S.sel];
  const st = S.settings;
  const act = P.scenes.filter(s => !s.skip);
  let scope = ids.length ? 'sel' : 'all', lang = P.lang, style = P.style;
  const m = modal({
    title: 'Roteiro com IA', sub: 'A IA olha as cenas em ordem e escreve uma fala pra cada uma', ic: 'sparkles', cls: 'wide',
    body: `<div class="split" style="flex:1;min-height:0"><div class="mbody">
        <div class="field"><label>Quais cenas</label><div class="seg" id="sScope">
          ${ids.length ? `<button data-v="sel" class="on">Selecionadas (${ids.length})</button>` : ''}
          <button data-v="all" class="${ids.length ? '' : 'on'}">Capítulo inteiro (${act.length})</button>
          <button data-v="empty">Só as sem roteiro (${act.filter(s => !s.text).length})</button></div></div>
        <div class="row2"><div class="field"><label>Idioma da narração</label><select class="select" id="sLang">${Object.entries(LANG_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
          <div class="field"><label>Série</label><input class="input" id="sSeries" value="${esc(P.series)}" placeholder="Sem série"></div></div>
        <div class="field"><label>Estilo da narração</label><div class="chips" id="sStyle">${S.meta.styles.map(k => `<button class="chip ${k === style ? 'on' : ''}" data-v="${k}">${STYLE_NAMES[k] || k}</button>`).join('')}</div></div>
        <label class="check"><input type="checkbox" id="sRestr" ${P.restructure ? 'checked' : ''}><div><b>Reorganizar a narração</b><span>Permite mover informação entre as falas pra história fluir melhor.</span></div></label>
        <div class="field" style="margin-top:12px"><label>Instruções extras <span class="faint" style="font-weight:500">(opcional)</span></label><textarea class="textarea" id="sGuid" rows="3" placeholder="Ex.: chame o protagonista de Jin-Woo, use um tom de suspense, termine com um gancho pro próximo capítulo.">${esc(P.guidance)}</textarea></div>
      </div>
      <div class="mbody" style="background:var(--surface-2)">
        <div class="section-t">Memória da série</div>
        <p class="hint" style="margin:0 0 10px">O que a IA já sabe: personagens, relações e história até aqui. Ela atualiza sozinha a cada capítulo, e você pode corrigir.</p>
        <textarea class="textarea" id="sMem" rows="14" placeholder="Vazia. Ela é preenchida depois do primeiro roteiro.">${esc(P.memory)}</textarea>
      </div></div>`,
    foot: `<div class="note">${icon(st.provider === 'ollama' ? 'cpu' : 'sparkles', 'sm')}${st.provider === 'ollama' ? `Ollama no seu PC · ${esc(st.ollama_model)}` : st.has_key ? `Gemini grátis · ${esc(st.gemini_model)}` : '<span style="color:var(--bad)">Falta conectar a chave do Gemini</span>'}</div>
      <div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="sGo">${icon('sparkles')} Gerar roteiro</button>`,
  });
  m.el.style.height = 'min(640px, 100%)';
  $('#sLang', m.el).value = lang;
  $$('#sScope button', m.el).forEach(b => b.onclick = () => { scope = b.dataset.v; $$('#sScope button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $$('#sStyle .chip', m.el).forEach(b => b.onclick = () => { style = b.dataset.v; $$('#sStyle .chip', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#sGo', m.el).onclick = async () => {
    if (st.provider === 'gemini' && !st.has_key) {
      m.close();
      const useOll = await confirmBox('Falta conectar a IA', 'Você ainda não colocou a chave do Gemini. Quer usar o Ollama, que já está no seu PC (sem chave)?', 'Usar Ollama');
      if (useOll) await setupOllama(() => scriptDialog(ids)); else openSettings(true);
      return;
    }
    const target = scope === 'sel' ? ids : scope === 'empty' ? act.filter(s => !s.text).map(s => s.id) : [];
    if (scope === 'empty' && !target.length) { toast('Todas as cenas já têm roteiro.'); return; }
    const willOverwrite = (scope === 'all' ? act : act.filter(s => target.includes(s.id))).filter(s => s.text).length;
    if (willOverwrite && !(await confirmBox('Reescrever falas?', `${willOverwrite} cenas já têm texto e serão reescritas pela IA.`, 'Reescrever'))) return;
    const series = $('#sSeries', m.el).value.trim();
    if (series !== P.series) S.P = await put('/api/projects/' + P.slug, { series });
    const body = { ids: target, lang: $('#sLang', m.el).value, style, guidance: $('#sGuid', m.el).value, restructure: $('#sRestr', m.el).checked, memory: $('#sMem', m.el).value };
    m.close();
    if (body.lang !== P.lang) { await ensureVoiceForLang(body.lang); }
    runJob(`/api/projects/${P.slug}/script`, body, { label: 'Escrevendo o roteiro...', refresh: true, onDone: r => toast(`Roteiro pronto: ${r.scenes} cenas. Revise e edite à vontade.`, 'ok') });
  };
}
async function ensureVoiceForLang(lang) {
  const def = { pt: 'pt-BR-AntonioNeural', en: 'en-US-AndrewNeural', es: 'es-MX-JorgeNeural' }[lang];
  if (!S.P.voice.startsWith({ pt: 'pt-', en: 'en-', es: 'es-' }[lang])) S.P = await put('/api/projects/' + S.P.slug, { voice: def });
}

/* ---------- narração ---------- */
async function loadVoices(lang) {
  if (!S.voices[lang]) S.voices[lang] = await api('/api/voices?lang=' + lang);
  return S.voices[lang];
}
async function voiceDialog(ids) {
  const P = S.P;
  ids = Array.isArray(ids) ? ids : [...S.sel];
  const act = P.scenes.filter(s => !s.skip && s.text);
  const missing = act.filter(s => !s.audio).length;
  let scope = ids.length ? 'sel' : 'missing', voice = P.voice;
  const m = modal({
    title: 'Narração', sub: 'Transforma o roteiro em voz. A duração de cada cena segue a fala.', ic: 'mic',
    body: `<div class="mbody">
      <div class="field"><label>Quais cenas</label><div class="seg" id="vScope">
        ${ids.length ? `<button data-v="sel" class="on">Selecionadas (${ids.length})</button>` : ''}
        <button data-v="missing" class="${ids.length ? '' : 'on'}">Sem voz (${missing})</button>
        <button data-v="all">Refazer todas (${act.length})</button></div></div>
      <div class="field"><label>Provedor</label><div class="provider">
        <div class="prov on"><b>Vozes neurais Microsoft</b><span>Grátis · precisa de internet</span></div>
        <div class="prov off"><b>Kokoro (offline)</b><span>Em breve</span></div></div></div>
      <div class="field"><label>Voz · ${LANG_NAMES[P.lang]}</label><div style="display:flex;gap:8px"><select class="select" id="vVoice"><option>Carregando vozes...</option></select><button class="btn" id="vTest" style="flex:none">${icon('play', 'sm')} Ouvir</button></div></div>
      <div class="row2"><div class="field"><label>Velocidade <b id="rv" style="color:var(--text)">${P.rate > 0 ? '+' : ''}${P.rate}%</b></label><input type="range" id="vRate" min="-30" max="50" step="5" value="${P.rate}"></div>
        <div class="field"><label>Tom <b id="pv" style="color:var(--text)">${P.pitch > 0 ? '+' : ''}${P.pitch} Hz</b></label><input type="range" id="vPitch" min="-20" max="20" step="2" value="${P.pitch}"></div></div>
      </div>`,
    foot: `<div class="note">${icon('info', 'sm')} Dica: recaps rendem melhor com velocidade +10% a +20%.</div><div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="vGo">${icon('mic')} Gerar narração</button>`,
  });
  $$('#vScope button', m.el).forEach(b => b.onclick = () => { scope = b.dataset.v; $$('#vScope button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  const sel = $('#vVoice', m.el);
  try {
    const vs = await loadVoices(P.lang);
    sel.innerHTML = vs.map(v => `<option value="${esc(v.id)}">${esc(voiceName(v.id))} · ${v.gender === 'Male' ? 'masculina' : 'feminina'} · ${esc(v.locale)}</option>`).join('');
    if (!vs.some(v => v.id === voice) && vs.length) voice = vs[0].id;
    sel.value = voice;
  } catch (e) { sel.innerHTML = '<option>Sem conexão com o serviço de voz</option>'; toast(e.message, 'bad'); }
  sel.onchange = () => voice = sel.value;
  $('#vRate', m.el).oninput = e => $('#rv', m.el).textContent = `${e.target.value > 0 ? '+' : ''}${e.target.value}%`;
  $('#vPitch', m.el).oninput = e => $('#pv', m.el).textContent = `${e.target.value > 0 ? '+' : ''}${e.target.value} Hz`;
  let testAudio = null;
  $('#vTest', m.el).onclick = async () => {
    const btn = $('#vTest', m.el); btn.disabled = true; btn.innerHTML = '<div class="spin"></div> Gerando';
    const sample = (P.scenes.find(s => s.text) || {}).text || { pt: 'Ele nunca imaginou que aquele dia mudaria tudo.', en: 'He never imagined that day would change everything.', es: 'Nunca imaginó que ese día lo cambiaría todo.' }[P.lang];
    try {
      const r = await post('/api/tts/test', { voice, rate: +$('#vRate', m.el).value, pitch: +$('#vPitch', m.el).value, text: sample.slice(0, 220) });
      if (testAudio) testAudio.pause();
      testAudio = new Audio(URL.createObjectURL(await r.blob())); testAudio.play();
    } catch (e) { toast(e.message, 'bad'); }
    btn.disabled = false; btn.innerHTML = `${icon('play', 'sm')} Ouvir`;
  };
  $('#vGo', m.el).onclick = () => {
    if (testAudio) testAudio.pause();
    const body = { voice, rate: +$('#vRate', m.el).value, pitch: +$('#vPitch', m.el).value, ids: scope === 'sel' ? ids : [], redo: scope !== 'missing' };
    if (scope === 'missing' && !missing) { toast('Todas as cenas com texto já têm voz.'); return; }
    m.close();
    runJob(`/api/projects/${P.slug}/tts`, body, { label: 'Narrando...', refresh: true, onDone: r => toast(`Narração pronta (${r.done} cenas).`, 'ok') });
  };
}

/* ---------- efeitos ---------- */
function effectsDialog() {
  const P = S.P;
  const ids = [...S.sel];
  const chosen = new Set(P.effects_allowed);
  const sample = P.scenes.find(s => s.id === S.active) || P.scenes.find(s => !s.skip) || P.scenes[0];
  const m = modal({
    title: 'Efeitos de movimento', sub: 'Marque os efeitos que combinam com o seu canal. Cada cena recebe um deles, sem repetir em seguida.', ic: 'layers', cls: 'wide',
    body: `<div class="split" style="flex:1;min-height:0;grid-template-columns:1fr 400px"><div class="mbody"><div class="fxgrid">
      ${Object.entries(S.meta.effects).map(([k, v]) => `<div class="fx ${k} ${chosen.has(k) ? 'on' : ''}" data-k="${k}"><div class="ck">${icon('check', 'sm')}</div><div class="demo"><i></i></div><b>${esc(v)}</b></div>`).join('')}
      </div></div>
      <div class="mbody" style="background:var(--surface-2);display:flex;flex-direction:column">
        <div class="section-t">Prévia na cena ${P.scenes.indexOf(sample) + 1}</div>
        <div class="pv" style="aspect-ratio:16/9"><canvas id="fxc"></canvas></div>
        <div class="scrub"><button class="roundbtn" id="fxPlay">${icon('pause', 'sm')}</button><select class="select" id="fxSel" style="height:32px"></select></div>
        <p class="hint" style="margin-top:12px">Quadros muito altos (comuns em webtoon) descem automaticamente pela tela, mostrando tudo.</p>
      </div></div>`,
    foot: `<div class="note">${icon('info', 'sm')} ${ids.length ? `Vai aplicar em ${ids.length} cenas selecionadas.` : `Vai aplicar em todas as ${P.scenes.length} cenas.`}</div><div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="fxGo">${icon('wand')} Aplicar efeitos</button>`,
    onClose: () => { stop = true; },
  });
  m.el.style.height = 'min(620px, 100%)';
  let stop = false, playing = true, cur = [...chosen][0] || 'push_in';
  const fs = $('#fxSel', m.el);
  const fillSel = () => { fs.innerHTML = Object.entries(S.meta.effects).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join(''); fs.value = cur; };
  fillSel();
  fs.onchange = () => { cur = fs.value; t0 = performance.now(); build(); };
  $$('.fx', m.el).forEach(el => el.onclick = () => {
    const k = el.dataset.k; chosen.has(k) ? chosen.delete(k) : chosen.add(k); el.classList.toggle('on', chosen.has(k));
    if (chosen.has(k)) { cur = k; fs.value = k; t0 = performance.now(); build(); }
  });
  $('#fxPlay', m.el).onclick = () => { playing = !playing; $('#fxPlay', m.el).innerHTML = icon(playing ? 'pause' : 'play', 'sm'); t0 = performance.now(); };
  const cv = $('#fxc', m.el); const [W, H] = RecapPreview.outSize(P.export.aspect, 360);
  cv.width = W; cv.height = H; cv.parentElement.style.aspectRatio = `${W}/${H}`;
  const ctx = cv.getContext('2d'); let img = null, R = null, t0 = performance.now(); const DUR = 3.2;
  const build = () => { if (img) R = new RecapPreview.SceneRenderer(img, W, H, cur, { ...P.export, text: sample.text, captions: false }); };
  RecapPreview.loadImg(`/files/${P.slug}/scenes/${sample.id}.jpg?v=${sample.img_v || ''}`).then(im => { img = im; build(); });
  const loop = () => {
    if (stop) return;
    if (R) { const t = playing ? ((performance.now() - t0) / 1000) % (DUR + 0.6) : DUR; R.draw(ctx, Math.min(t, DUR), DUR); }
    requestAnimationFrame(loop);
  };
  loop();
  $('#fxGo', m.el).onclick = async () => {
    if (!chosen.size) { toast('Escolha pelo menos um efeito.', 'bad'); return; }
    S.P = await post(`/api/projects/${P.slug}/effects`, { allowed: [...chosen], ids });
    m.close(); refreshRows(); refreshCounts(); toast('Efeitos aplicados. Dá pra trocar cena por cena na coluna Efeito.', 'ok');
  };
}

/* ---------- prévia de uma cena ---------- */
function scenePreview(id) {
  const P = S.P; const s = P.scenes.find(x => x.id === id);
  const [W, H] = RecapPreview.outSize(P.export.aspect, 540);
  const m = modal({ title: `Cena ${P.scenes.indexOf(s) + 1}`, sub: FX_SHORT[s.effect || 'none'], ic: 'eye', cls: 'wide',
    body: `<div class="mbody"><div class="pv" style="aspect-ratio:${W}/${H};max-height:62vh;margin:auto"><canvas id="spc" width="${W}" height="${H}"></canvas></div></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Fechar</button>`, onClose: () => { stop = true; au && au.pause(); } });
  let stop = false, au = null;
  const dur = (s.dur || P.export.silent_dur) + P.export.gap;
  const ctx = $('#spc', m.el).getContext('2d');
  RecapPreview.loadImg(`/files/${P.slug}/scenes/${s.id}.jpg?v=${s.img_v || ''}`).then(img => {
    const R = new RecapPreview.SceneRenderer(img, W, H, s.effect || 'none', { ...P.export, text: s.text });
    let t0 = performance.now();
    if (s.audio) { au = new Audio(`/files/${P.slug}/audio/${s.audio}`); au.play(); }
    const loop = () => { if (stop) return; const t = (performance.now() - t0) / 1000; if (t > dur + 0.8) { t0 = performance.now(); if (au) { au.currentTime = 0; au.play(); } } R.draw(ctx, Math.min(t, dur), dur); requestAnimationFrame(loop); };
    loop();
  });
}

/* ============================================================ prévia e exportar */
async function openExport() {
  const P = S.P; if (!P || !P.scenes.length) return;
  stopAudio();
  const ex = { ...P.export };
  const scenes = P.scenes.filter(s => !s.skip);
  const fpsQ = () => ex.fps;
  const timeline = () => { let t = 0; return scenes.map(s => { const d = Math.ceil(((s.dur || ex.silent_dur) + ex.gap) * fpsQ()) / fpsQ(); const r = { s, t0: t, d }; t += d; return r; }); };
  let TL = timeline(), total = TL.reduce((a, r) => a + r.d, 0);
  const noVoice = scenes.filter(s => s.text && !s.audio).length;
  const m = modal({ cls: 'xwide', title: 'Prévia e exportar', sub: 'A prévia roda no seu PC com as imagens, efeitos e narrações reais.', ic: 'film',
    body: `<div class="split" style="flex:1;min-height:0;grid-template-columns:1fr 380px">
      <div class="player"><div class="pv" id="pvbox"><canvas id="pvc"></canvas></div>
        <div class="scrub"><button class="roundbtn" id="pp">${icon('play', 'sm')}</button><input type="range" id="seek" min="0" max="1000" value="0"><span class="t" id="tt">0:00 / ${fmtClock(total)}</span></div>
        <div class="timeline" id="tl"></div></div>
      <div class="expside">
        <div class="section-t">Formato</div>
        <div class="aspects">${[['16:9', 'YouTube', 30, 17], ['9:16', 'Shorts', 17, 30], ['1:1', 'Quadrado', 24, 24], ['4:5', 'Feed', 22, 27]].map(([a, l, w, h]) => `<div class="asp ${ex.aspect === a ? 'on' : ''}" data-a="${a}"><div class="shape"><i style="width:${w}px;height:${h}px"></i></div><b>${a}</b><span>${l}</span></div>`).join('')}</div>
        <div class="row2"><div class="field"><label>Resolução</label><select class="select" id="eH"><option value="720">720p</option><option value="1080">1080p (Full HD)</option><option value="1440">1440p (2K)</option></select></div>
          <div class="field"><label>Quadros por segundo</label><select class="select" id="eF"><option>24</option><option>30</option><option>60</option></select></div></div>
        <div class="field"><label>Fundo</label><div class="seg" id="eBg"><button data-v="blur">Imagem desfocada</button><button data-v="black">Preto</button></div></div>
        <div class="field" id="blurF"><label>Desfoque do fundo <b id="bv" style="color:var(--text)">${ex.blur}</b></label><input type="range" id="eBlur" min="10" max="100" step="5" value="${ex.blur}"></div>
        <div class="toggle-row"><div><b>Legendas no vídeo</b><span>Texto da narração queimado na imagem</span></div><label class="switch"><input type="checkbox" id="eCap" ${ex.captions ? 'checked' : ''}><i></i></label></div>
        <div class="field ${ex.captions ? '' : 'hidden'}" id="capPosF"><div class="seg" id="ePos"><button data-v="bottom">Embaixo</button><button data-v="center">No meio</button></div></div>
        <div class="field"><label>Marca d'água</label><input class="input" id="eWm" value="${esc(ex.watermark)}" placeholder="Ex.: @SeuCanal"></div>
        <div class="field"><label>Música de fundo</label><div style="display:flex;gap:8px"><input class="input" id="eMus" value="${esc(ex.music)}" placeholder="Nenhuma" readonly><button class="btn icon" id="eMusPick" title="Escolher">${icon('music')}</button><button class="btn icon" id="eMusClr" title="Remover">${icon('x')}</button></div></div>
        <div class="field ${ex.music ? '' : 'hidden'}" id="musVolF"><label>Volume da música <b id="mv" style="color:var(--text)">${Math.round(ex.music_vol * 100)}%</b></label><input type="range" id="eMusVol" min="2" max="40" value="${Math.round(ex.music_vol * 100)}"></div>
        <div class="row2"><div class="field"><label>Pausa entre falas</label><select class="select" id="eGap"><option value="0">Nenhuma</option><option value="0.15">Curta</option><option value="0.25">Normal</option><option value="0.5">Longa</option></select></div>
          <div class="field"><label>Cena sem fala</label><select class="select" id="eSil"><option value="1.5">1,5 s</option><option value="2.5">2,5 s</option><option value="3.5">3,5 s</option></select></div></div>
        <div id="expArea"></div>
      </div></div>`,
    onClose: () => { stop = true; pauseAll(); },
  });
  const el = m.el;
  $('#eH', el).value = String(ex.height); $('#eF', el).value = String(ex.fps);
  $('#eGap', el).value = String(ex.gap); if (!$('#eGap', el).value) $('#eGap', el).value = '0.25';
  $('#eSil', el).value = String(ex.silent_dur); if (!$('#eSil', el).value) $('#eSil', el).value = '2.5';
  const segSet = (id, v) => $$(`#${id} button`, el).forEach(b => b.classList.toggle('on', b.dataset.v === v));
  segSet('eBg', ex.background); segSet('ePos', ex.caption_pos);
  $('#blurF', el).classList.toggle('hidden', ex.background === 'black');

  // player
  const cv = $('#pvc', el); const ctx = cv.getContext('2d');
  let W, H, stop = false, playing = false, t = 0, last = 0, curIdx = -1, imgs = {}, rends = {};
  const audios = {};
  scenes.forEach(s => { if (s.audio) { const a = new Audio(`/files/${P.slug}/audio/${s.audio}`); a.preload = 'auto'; audios[s.id] = a; } });
  const pauseAll = () => Object.values(audios).forEach(a => a.pause());
  const setupCanvas = () => {
    [W, H] = RecapPreview.outSize(ex.aspect, 720); cv.width = W; cv.height = H;
    const box = $('#pvbox', el); box.style.aspectRatio = ''; rends = {};
    const fit = () => { const bw = box.clientWidth, bh = box.clientHeight; const k = Math.min(bw / W, bh / H); cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; };
    fit(); new ResizeObserver(fit).observe(box);
  };
  setupCanvas();
  const renderer = r => {
    const key = r.s.id; if (rends[key]) return rends[key];
    const im = imgs[key]; if (!im) return null;
    return rends[key] = new RecapPreview.SceneRenderer(im, W, H, r.s.effect || 'none', { ...ex, text: r.s.text });
  };
  scenes.forEach(s => RecapPreview.loadImg(`/files/${P.slug}/scenes/${s.id}.jpg?v=${s.img_v || ''}`).then(im => { imgs[s.id] = im; if (!playing) draw(); }));
  const tlEl = $('#tl', el);
  const buildTL = () => {
    tlEl.innerHTML = '';
    TL.forEach((r, i) => { const d = html(`<div class="tl" style="width:${Math.max(40, r.d * 16)}px;background-image:url('/files/${P.slug}/scenes/${r.s.id}_t.jpg?v=${r.s.img_v || ''}')"><span>${r.d.toFixed(1)}s</span></div>`); d.onclick = () => seekTo(r.t0 + 0.01); tlEl.appendChild(d); });
  };
  buildTL();
  const idxAt = tt => { let i = TL.findIndex(r => tt < r.t0 + r.d); return i < 0 ? TL.length - 1 : i; };
  const draw = () => {
    const i = idxAt(t); const r = TL[i]; if (!r) return;
    const R = renderer(r);
    if (R) R.draw(ctx, t - r.t0, r.d); else { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); }
    if (i !== curIdx) {
      $$('.tl', tlEl).forEach((x, k) => x.classList.toggle('on', k === i));
      const on = $$('.tl', tlEl)[i]; if (on) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      if (playing) { pauseAll(); const a = audios[r.s.id]; if (a) { a.currentTime = Math.max(0, t - r.t0); a.play().catch(() => { }); } }
      curIdx = i;
    }
    $('#seek', el).value = Math.round(t / total * 1000);
    $('#tt', el).textContent = `${fmtClock(t)} / ${fmtClock(total)}`;
  };
  const loop = now => {
    if (stop) return;
    if (playing) { t += (now - last) / 1000; last = now; if (t >= total) { t = total - 0.001; setPlay(false); } draw(); }
    requestAnimationFrame(loop);
  };
  const setPlay = v => {
    playing = v; $('#pp', el).innerHTML = icon(v ? 'pause' : 'play', 'sm');
    if (v) { if (t >= total - 0.01) t = 0; last = performance.now(); curIdx = -1; } else pauseAll();
  };
  const seekTo = tt => { t = Math.max(0, Math.min(total - 0.001, tt)); curIdx = -1; if (!playing) { pauseAll(); } draw(); };
  $('#pp', el).onclick = () => setPlay(!playing);
  $('#seek', el).oninput = e => seekTo(e.target.value / 1000 * total);
  requestAnimationFrame(loop);
  setTimeout(draw, 300);

  const changed = () => { rends = {}; TL = timeline(); total = TL.reduce((a, r) => a + r.d, 0); buildTL(); curIdx = -1; draw(); put('/api/projects/' + P.slug, { export: ex }).then(p => { S.P = p; }); };
  $$('.asp', el).forEach(a => a.onclick = () => { ex.aspect = a.dataset.a; $$('.asp', el).forEach(x => x.classList.toggle('on', x === a)); setupCanvas(); changed(); });
  $('#eH', el).onchange = e => { ex.height = +e.target.value; changed(); };
  $('#eF', el).onchange = e => { ex.fps = +e.target.value; changed(); };
  $$('#eBg button', el).forEach(b => b.onclick = () => { ex.background = b.dataset.v; segSet('eBg', ex.background); $('#blurF', el).classList.toggle('hidden', ex.background === 'black'); changed(); });
  $('#eBlur', el).oninput = e => { $('#bv', el).textContent = e.target.value; };
  $('#eBlur', el).onchange = e => { ex.blur = +e.target.value; changed(); };
  $('#eCap', el).onchange = e => { ex.captions = e.target.checked; $('#capPosF', el).classList.toggle('hidden', !ex.captions); changed(); };
  $$('#ePos button', el).forEach(b => b.onclick = () => { ex.caption_pos = b.dataset.v; segSet('ePos', ex.caption_pos); changed(); });
  $('#eWm', el).onchange = e => { ex.watermark = e.target.value; changed(); };
  $('#eGap', el).onchange = e => { ex.gap = +e.target.value; changed(); };
  $('#eSil', el).onchange = e => { ex.silent_dur = +e.target.value; changed(); };
  $('#eMusPick', el).onclick = async () => { if (!D) { toast('Disponível no app instalado.'); return; } const p = await D.pickAudio(); if (p.length) { ex.music = p[0]; $('#eMus', el).value = p[0]; $('#musVolF', el).classList.remove('hidden'); changed(); } };
  $('#eMusClr', el).onclick = () => { ex.music = ''; $('#eMus', el).value = ''; $('#musVolF', el).classList.add('hidden'); changed(); };
  $('#eMusVol', el).oninput = e => $('#mv', el).textContent = e.target.value + '%';
  $('#eMusVol', el).onchange = e => { ex.music_vol = +e.target.value / 100; changed(); };

  // exportar
  const area = $('#expArea', el);
  const showButtons = () => {
    const last = S.P.last_export;
    area.innerHTML = `${noVoice ? `<div class="check callout warn">${icon('alert')}<div><b>${noVoice} cenas sem narração</b><span>Elas entram em silêncio. Gere a narração antes, se quiser.</span></div></div>` : ''}
      <button class="btn primary lg block" id="xMp4">${icon('export')} Exportar MP4</button>
      <div class="row2" style="margin-top:8px"><button class="btn block" id="xCap">${icon('film')} Pacote CapCut</button><button class="btn block" id="xSrt">${icon('sub')} Legenda .srt</button></div>
      ${last && last.file && last.kind === 'mp4' ? `<p class="hint" style="margin-top:10px">Último vídeo: <a href="#" id="xLast" class="link">abrir pasta</a></p>` : ''}`;
    $('#xMp4', area).onclick = () => doExport(false);
    $('#xCap', area).onclick = () => doExport(true);
    $('#xSrt', area).onclick = async () => { const txt = await (await api(`/api/projects/${P.slug}/srt`)).text(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = `${P.name}.srt`; a.click(); };
    if ($('#xLast', area)) $('#xLast', area).onclick = e => { e.preventDefault(); D ? D.showItem(last.file) : null; };
  };
  const doExport = async capcut => {
    setPlay(false);
    await put('/api/projects/' + P.slug, { export: ex });
    area.innerHTML = `<div class="exp-progress"><div style="display:flex;align-items:center;gap:8px"><div class="spin"></div><b id="xMsg">Preparando...</b></div><div class="bar"><i id="xBar" style="width:0%"></i></div><div class="hint" id="xPct">0%</div>
      <button class="btn sm" id="xCancel" style="margin-top:8px">Cancelar</button></div>`;
    const onJob = () => { if (!S.job) return; $('#xMsg', area) && ($('#xMsg', area).textContent = S.job.message); const p = Math.round(S.job.progress * 100); $('#xBar', area) && ($('#xBar', area).style.width = p + '%'); $('#xPct', area) && ($('#xPct', area).textContent = p + '%'); };
    document.addEventListener('jobchange', onJob);
    $('#xCancel', area).onclick = () => S.job && post(`/api/jobs/${S.job.id}/cancel`);
    const r = await runJob(`/api/projects/${P.slug}/render`, { capcut, export: ex }, { label: capcut ? 'Montando pacote CapCut...' : 'Exportando vídeo...' });
    document.removeEventListener('jobchange', onJob);
    if (!r) { showButtons(); return; }
    area.innerHTML = `<div class="exp-done"><b>${icon('check')} ${capcut ? 'Pacote do CapCut pronto' : 'Vídeo exportado'}</b><div class="path">${esc(r.file || r.folder)}</div>
      <div class="row2">${r.file ? `<button class="btn primary block" id="xOpen">${icon('play', 'sm')} Assistir</button>` : `<button class="btn primary block" id="xOpenDir">${icon('folder')} Abrir pasta</button>`}<button class="btn block" id="xShow">${icon('folder')} Mostrar na pasta</button></div></div>
      <button class="btn ghost block" id="xAgain" style="margin-top:8px">Exportar de novo</button>`;
    if ($('#xOpen', area)) $('#xOpen', area).onclick = () => D ? D.openPath(r.file) : window.open(r.url);
    if ($('#xOpenDir', area)) $('#xOpenDir', area).onclick = () => D && D.openPath(r.folder);
    $('#xShow', area).onclick = () => D && D.showItem(r.file || r.folder);
    $('#xAgain', area).onclick = showButtons;
    toast(capcut ? 'Pacote do CapCut pronto.' : 'Vídeo exportado!', 'ok');
  };
  showButtons();
}

/* ============================================================ atualizações */
function updateDialog(r) {
  const m = modal({ title: `Atualização ${r.latest} disponível`, sub: `Você está na versão ${r.current}`, ic: 'refresh',
    body: `<div class="mbody"><div class="section-t">O que tem de novo</div><ul style="margin:0;padding-left:18px;line-height:1.7;color:var(--text-2)">${(r.notes || []).map(n => `<li>${esc(n)}</li>`).join('') || '<li>Melhorias e correções.</li>'}</ul>
      ${r.needsInstaller ? `<div class="check callout warn" style="margin-top:14px">${icon('alert')}<div><b>Essa versão precisa do instalador completo</b><span>Ela troca componentes grandes do app. Baixe o instalador novo e instale por cima (seus capítulos continuam).</span></div></div>` : ''}
      <div id="upProg" class="hidden" style="margin-top:14px"><div class="exp-progress"><div style="display:flex;gap:8px;align-items:center"><div class="spin"></div><b id="upTxt">Baixando...</b></div><div class="bar"><i id="upBar" style="width:0%"></i></div></div></div></div>`,
    foot: `<div class="note">${icon('info', 'sm')} O app reinicia sozinho no fim. Seus capítulos não mudam.</div><div class="grow"></div><button class="btn" data-close>Depois</button>${r.needsInstaller ? (r.installer && r.installer.url ? '<button class="btn primary" id="upGo">Baixar instalador</button>' : '') : `<button class="btn primary" id="upGo">${icon('refresh')} Atualizar e reiniciar</button>`}` });
  const go = $('#upGo', m.el); if (!go) return;
  go.onclick = async () => {
    if (r.needsInstaller) { D.openExternal(r.installer.url); return; }
    if (S.job) { toast('Espere a tarefa atual terminar antes de atualizar.', 'bad'); return; }
    go.disabled = true; $('#upProg', m.el).classList.remove('hidden');
    D.onUpdateProgress(p => { $('#upBar', m.el).style.width = Math.round(p.done / p.total * 100) + '%'; $('#upTxt', m.el).textContent = `Baixando ${p.done} de ${p.total} arquivos...`; });
    try { await D.applyUpdate(); $('#upTxt', m.el).textContent = 'Reiniciando...'; }
    catch (e) { toast('A atualização falhou: ' + e.message, 'bad'); go.disabled = false; }
  };
}
async function autoCheckUpdate() {
  if (!D || !D.checkUpdate) return;
  const r = await D.checkUpdate().catch(() => null);
  if (r && r.available) toast(`Nova versão ${r.latest} disponível.`, '', { label: 'Ver', fn: () => updateDialog(r) });
}

/* ============================================================ ollama */
async function setupOllama(after) {
  const st = await api('/api/ollama/status');
  if (!st.running) {
    toast('O Ollama não está aberto. Abra o app do Ollama no seu PC e tente de novo.', 'bad');
    return false;
  }
  if (st.vision.length) {
    const model = st.vision.find(m => m.startsWith('gemma3')) || st.vision[0];
    S.settings = await post('/api/settings', { provider: 'ollama', ollama_model: model });
    toast(`Pronto! Os roteiros vão usar o Ollama (${model}) no seu PC.`, 'ok');
    after ? after() : (S.view === 'home' && showHome());
    return true;
  }
  const ok = await confirmBox('Baixar o modelo de IA?', 'Pra escrever roteiros o Ollama precisa de um modelo que enxerga imagens. Vou baixar o gemma3:4b (cerca de 3,3 GB, uma vez só). Depois tudo funciona offline.', 'Baixar agora');
  if (!ok) return false;
  const r = await runJob('/api/ollama/pull', { model: 'gemma3:4b' }, { label: 'Baixando o modelo de IA...' });
  if (r) { S.settings = await api('/api/settings'); toast('Modelo instalado. Os roteiros vão usar o Ollama no seu PC.', 'ok'); after ? after() : (S.view === 'home' && showHome()); return true; }
  return false;
}

/* ============================================================ configurações */
async function openSettings(focusKey) {
  const s = await api('/api/settings');
  let provider = s.provider;
  const m = modal({
    title: 'Configurações', ic: 'sliders',
    body: `<div class="mbody">
      <div class="section-t">Aparência</div>
      <div class="themes" id="themes">${THEMES.map(([id, name, bg, ac]) => `<div class="theme ${document.documentElement.dataset.theme === id ? 'on' : ''}" data-t="${id}"><div class="sw" style="background:${id.startsWith('dark') ? '#0D0F14' : '#F5F6F8'}"><i style="background:${id.startsWith('dark') ? '#fff' : '#1B2130'}"></i><em style="background:${ac}"></em><b style="background:${ac}"></b></div><span>${name}</span></div>`).join('')}</div>
      <div class="section-t" style="margin-top:22px">IA do roteiro</div>
      <div class="provider" id="prov">
        <div class="prov" data-v="gemini"><b>Google Gemini</b><span>Grátis · online · recomendado</span></div>
        <div class="prov" data-v="ollama"><b>Ollama</b><span>Offline no seu PC · mais lento</span></div></div>
      <div id="pGem">
        <div class="field"><label>Chave da API do Gemini</label><div class="keybox"><input class="input" id="kKey" type="password" value="${esc(s.gemini_key)}" placeholder="Cole aqui a chave (começa com AIza...)"><button class="btn" id="kTest" style="flex:none">Testar</button></div>
          <div class="testmsg" id="kMsg"></div>
          <div class="hint">Não tem? <a href="#" id="kGet" class="link">Criar chave grátis no Google AI Studio</a> → entre com sua conta Google → "Create API key" → copie e cole aqui.</div></div>
        <div class="field"><label>Modelo</label><input class="input" id="kModel" list="gm" value="${esc(s.gemini_model)}"><datalist id="gm"></datalist><div class="hint">O padrão funciona bem. Clique em Testar pra ver os modelos disponíveis.</div></div>
      </div>
      <div id="pOll" class="hidden">
        <div class="row2"><div class="field"><label>Endereço</label><input class="input" id="oUrl" value="${esc(s.ollama_url)}"></div>
        <div class="field"><label>Modelo com visão</label><input class="input" id="oModel" list="om" value="${esc(s.ollama_model)}"><datalist id="om"></datalist></div></div>
        <div class="testmsg" id="oMsg"></div>
        <div class="hint">Precisa de um modelo que enxerga imagens. O recomendado pro seu PC é o <b>gemma3:4b</b> (3,3 GB). Com 8 GB de RAM ele é mais lento que o Gemini, mas funciona sem internet e sem chave.</div>
        <div style="display:flex;gap:8px;margin-top:10px"><button class="btn sm" id="oTest">Testar conexão</button><button class="btn sm primary" id="oPull">${icon('export', 'sm')} Baixar gemma3:4b</button></div>
      </div>
      <div class="section-t" style="margin-top:22px">Exportação</div>
      <div class="field"><label>Acelerar com a placa de vídeo</label><select class="select" id="sEnc"><option value="amd">AMD Radeon</option><option value="nvidia">NVIDIA GeForce</option><option value="intel">Intel</option><option value="cpu">Não usar (processador)</option></select>
        <div class="hint">Se a placa falhar, o app usa o processador sozinho.</div></div>
      <div class="section-t" style="margin-top:22px">Atualizações</div>
      <div class="field"><div class="keybox" style="align-items:center"><div class="grow"><b id="upCur">Recap Studio</b><div class="hint" id="upMsg">Verifica se tem versão nova com mais funções.</div></div><button class="btn" id="upBtn" style="flex:none">${icon('refresh')} Verificar atualizações</button></div></div>
      <div class="section-t" style="margin-top:22px">Arquivos</div>
      <div class="field"><label>Pasta dos capítulos</label><div class="keybox"><input class="input" readonly value="${esc(s.data_dir)}"><button class="btn" id="sOpen" style="flex:none">${icon('folder')} Abrir</button></div></div>
    </div>`,
    foot: `<div class="note" id="ver"></div><div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="sSave">Salvar</button>`,
  });
  const el = m.el;
  el.style.height = 'min(680px, 100%)';
  $('.mbody', el).style.flex = '1';
  if (D) D.version().then(v => { $('#ver', el).textContent = 'Recap Studio ' + v; $('#upCur', el).textContent = 'Versão ' + v; });
  $('#upBtn', el).onclick = async () => {
    if (!D || !D.checkUpdate) { $('#upMsg', el).textContent = 'Disponível no app instalado.'; return; }
    $('#upMsg', el).innerHTML = '<span style="display:inline-flex;gap:6px;align-items:center"><span class="spin"></span> Procurando...</span>';
    const r = await D.checkUpdate();
    if (r.error) { $('#upMsg', el).textContent = 'Não consegui verificar agora (' + r.error + ').'; return; }
    if (!r.available) { $('#upMsg', el).textContent = 'Você já está na versão mais nova.'; return; }
    m.close(); updateDialog(r);
  };
  $('#sEnc', el).value = s.encoder;
  $$('.theme', el).forEach(t => t.onclick = () => { applyTheme(t.dataset.t); $$('.theme', el).forEach(x => x.classList.toggle('on', x === t)); });
  const setProv = v => { provider = v; $$('.prov', el).forEach(p => p.classList.toggle('on', p.dataset.v === v)); $('#pGem', el).classList.toggle('hidden', v !== 'gemini'); $('#pOll', el).classList.toggle('hidden', v !== 'ollama'); };
  setProv(provider);
  $$('.prov', el).forEach(p => p.onclick = () => setProv(p.dataset.v));
  $('#kGet', el).onclick = e => { e.preventDefault(); const u = 'https://aistudio.google.com/apikey'; D ? D.openExternal(u) : window.open(u); };
  $('#sOpen', el).onclick = () => D && D.openPath(s.data_dir);
  const test = async (which) => {
    const msg = $(which === 'gemini' ? '#kMsg' : '#oMsg', el);
    msg.className = 'testmsg'; msg.innerHTML = '<div class="spin"></div> Testando...';
    const r = await post('/api/settings/test', { provider: which, gemini_key: $('#kKey', el).value.trim(), ollama_url: $('#oUrl', el).value.trim() });
    msg.className = 'testmsg ' + (r.ok ? 'ok' : 'bad'); msg.innerHTML = `${icon(r.ok ? 'check' : 'alert', 'sm')} ${esc(r.message)}`;
    if (r.models) $(which === 'gemini' ? '#gm' : '#om', el).innerHTML = r.models.map(x => `<option value="${esc(x)}">`).join('');
  };
  $('#kTest', el).onclick = () => test('gemini');
  $('#oTest', el).onclick = () => test('ollama');
  $('#oPull', el).onclick = async () => { m.close(); await setupOllama(); };
  $('#sSave', el).onclick = async () => {
    S.settings = await post('/api/settings', { provider, gemini_key: $('#kKey', el).value.trim(), gemini_model: $('#kModel', el).value.trim() || 'gemini-2.5-flash',
      ollama_url: $('#oUrl', el).value.trim(), ollama_model: $('#oModel', el).value.trim(), encoder: $('#sEnc', el).value });
    m.close(); toast('Configurações salvas.', 'ok');
    if (S.view === 'home') showHome();
  };
  if (focusKey) setTimeout(() => $('#kKey', el).focus(), 60);
}

/* ============================================================ início */
(async () => {
  try {
    [S.meta, S.settings] = await Promise.all([api('/api/meta'), api('/api/settings')]);
  } catch (e) { document.body.innerHTML = `<p style="padding:40px">${esc(e.message)}</p>`; return; }
  showHome();
  setTimeout(autoCheckUpdate, 4000);
})();
