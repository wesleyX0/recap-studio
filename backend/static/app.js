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
  right: '<path d="M9 6l6 6-6 6"/>',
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
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  yt: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/>',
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
  el.innerHTML = `<div class="spin"></div><div class="msg">${esc(S.job.cancelling ? 'Cancelando...' : (S.job.message || S.job.label))}</div><div class="minibar"><i style="width:${pct}%"></i></div><div class="pct">${pct}%</div><button class="btn ghost icon sm" title="Cancelar" ${S.job.cancelling ? 'disabled' : ''}>${icon('x', 'sm')}</button>`;
  $('button', el).onclick = () => { S.job.cancelling = true; renderJob(); post(`/api/jobs/${S.job.id}/cancel`); };
  document.dispatchEvent(new Event('jobchange'));
  updateToolbarState();
}

/* ============================================================ primeiro uso */
function onboarding() {
  let step = 0;
  const m = modal({ title: 'Bem-vindo ao Recap Studio', sub: 'Vamos deixar tudo pronto em 1 minuto', ic: 'sparkles', cls: 'wide onb',
    body: '<div class="mbody" id="obBody"></div>',
    foot: `<div class="dots" id="obDots"></div><div class="grow"></div><button class="btn ghost" id="obSkip">Pular</button><button class="btn" id="obBack">Voltar</button><button class="btn primary" id="obNext">Próximo</button>`,
    onClose: () => localStorage.setItem('onboarded', '1') });
  const el = m.el, body = $('#obBody', el);
  const steps = [
    () => `<div class="onb-hero"><h2>Do capítulo ao vídeo, sem editar na mão</h2><p>Você joga as páginas do manhwa e o app faz o resto.</p></div>
      <div class="onb-steps">${[['upload', 'Importe', 'Imagens, pasta, ZIP, CBZ ou PDF. Pode ser vários capítulos de uma vez.'], ['scissors', 'Corte', 'Os quadros são encontrados sozinhos.'], ['sparkles', 'Roteiro e voz', 'A IA lê os quadros, escreve a narração e a voz lê cada cena.'], ['export', 'CapCut e postagem', 'O projeto abre pronto no CapCut, e você agenda no YouTube e no TikTok.']].map(([ic, t, d], i) => `<div class="onb-step"><div class="tic">${icon(ic)}</div><b>${i + 1}. ${t}</b><span>${d}</span></div>`).join('')}</div>`,
    () => `<div class="onb-hero"><h2>Escolha as cores do app</h2><p>Dá pra trocar depois em Configurações.</p></div>
      <div class="themes" id="obThemes">${THEMES.map(([id, name, bg, ac]) => `<div class="theme ${document.documentElement.dataset.theme === id ? 'on' : ''}" data-t="${id}"><div class="sw" style="background:${id.startsWith('dark') ? '#0D0F14' : '#F5F6F8'}"><i style="background:${id.startsWith('dark') ? '#fff' : '#1B2130'}"></i><em style="background:${ac}"></em><b style="background:${ac}"></b></div><span>${name}</span></div>`).join('')}</div>`,
    () => `<div class="onb-hero"><h2>Conecte a IA que escreve os roteiros</h2><p>O Gemini do Google é grátis e é o mais rápido. Se preferir, use uma IA no seu PC, sem internet.</p></div>
      <div class="field"><label>Chave grátis do Gemini</label><div class="keybox"><input class="input" id="obKey" type="password" placeholder="Cole aqui (começa com AIza...)" value="${esc((S.settings && S.settings.gemini_key) || '')}"><button class="btn" id="obTest" style="flex:none">Testar</button></div>
        <div class="testmsg" id="obMsg"></div>
        <div class="hint"><a href="#" class="link" id="obGet">Criar a chave grátis</a> → entre com sua conta Google → "Create API key" → copie e cole aqui.</div></div>
      <div class="onb-or"><span>ou</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="obOll">${icon('cpu')} Usar IA no meu PC (Ollama)</button><button class="btn" id="obMore">${icon('key')} ChatGPT, Claude e outras</button></div>`,
    () => `<div class="onb-hero"><h2>Tudo pronto!</h2><p>Comece pelo seu primeiro capítulo. Se já tiver vários baixados, use "Vários capítulos".</p></div>
      <div class="onb-final"><button class="btn primary lg" id="obNew">${icon('plus')} Novo capítulo</button><button class="btn lg" id="obBatch">${icon('layers')} Vários capítulos</button></div>`,
  ];
  const render = () => {
    body.innerHTML = steps[step]();
    $('#obDots', el).innerHTML = steps.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('');
    $('#obBack', el).style.visibility = step ? 'visible' : 'hidden';
    $('#obNext', el).style.display = step === steps.length - 1 ? 'none' : '';
    $('#obSkip', el).style.display = step === steps.length - 1 ? 'none' : '';
    $$('#obThemes .theme', body).forEach(t => t.onclick = () => { applyTheme(t.dataset.t); $$('#obThemes .theme', body).forEach(x => x.classList.toggle('on', x === t)); });
    if ($('#obGet', body)) {
      $('#obGet', body).onclick = e => { e.preventDefault(); const u = 'https://aistudio.google.com/apikey'; D ? D.openExternal(u) : window.open(u); };
      $('#obTest', body).onclick = async () => {
        const msg = $('#obMsg', body), key = $('#obKey', body).value.trim();
        if (!key) { msg.className = 'testmsg bad'; msg.innerHTML = `${icon('alert', 'sm')} Cole a chave primeiro.`; return; }
        msg.className = 'testmsg'; msg.innerHTML = '<div class="spin"></div> Testando...';
        const r = await post('/api/settings/test', { provider: 'gemini', gemini_key: key });
        msg.className = 'testmsg ' + (r.ok ? 'ok' : 'bad'); msg.innerHTML = `${icon(r.ok ? 'check' : 'alert', 'sm')} ${esc(r.message)}`;
        if (r.ok) S.settings = await post('/api/settings', { provider: 'gemini', gemini_key: key });
      };
      $('#obOll', body).onclick = async () => { if (await setupOllama(() => { })) { step++; render(); } };
      $('#obMore', body).onclick = () => { m.close(); openSettings(); };
    }
    if ($('#obNew', body)) { $('#obNew', body).onclick = () => { m.close(); newChapter(); }; $('#obBatch', body).onclick = () => { m.close(); batchDialog([]); }; }
  };
  $('#obNext', el).onclick = async () => {
    if (step === 2) {
      const key = $('#obKey', body).value.trim();
      if (key && key !== S.settings.gemini_key) S.settings = await post('/api/settings', { provider: 'gemini', gemini_key: key });
    }
    step = Math.min(steps.length - 1, step + 1); render();
  };
  $('#obBack', el).onclick = () => { step = Math.max(0, step - 1); render(); };
  $('#obSkip', el).onclick = () => m.close();
  render();
}

/* ============================================================ painel */
const fmtNum = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const fmtWhen = t => new Date(t * 1000).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const POST_STATUS = { aguardando: ['clock', 'Na fila', ''], enviando: ['upload', 'Enviando', 'accent'], agendado: ['cal', 'Agendado no YouTube', 'info'], processando: ['clock', 'TikTok processando', 'info'], publicado: ['check', 'Publicado', 'ok'], erro: ['alert', 'Erro', 'bad'], cancelado: ['x', 'Cancelado', ''] };
const platIcon = p => p === 'tiktok' ? '<b class="plat tt">TikTok</b>' : '<b class="plat yt">YouTube</b>';

async function showDash() {
  S.view = 'dash'; S.P = null; S.sel.clear(); S.active = null; stopAudio();
  renderTitle();
  const app = $('#app');
  app.innerHTML = '<div class="view home dash"><div class="spin"></div></div>';
  const root = $('.dash', app);
  let d;
  try { d = await api('/api/dashboard'); } catch (e) { root.innerHTML = `<p>${esc(e.message)}</p>`; return; }
  if (S.view !== 'dash') return;
  const max = Math.max(1, ...d.weeks.map(w => w.count));
  const H = 150, bw = 100 / d.weeks.length;
  const bars = d.weeks.map((w, i) => {
    const h = w.count ? Math.max(6, w.count / max * (H - 26)) : 0;
    const label = new Date(w.start * 1000 + 86400000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    return `<div class="wbar" style="left:${i * bw}%;width:${bw}%" data-tip="${w.count} ${w.count === 1 ? 'vídeo' : 'vídeos'} na semana de ${label}">
      ${w.count ? `<span class="v">${w.count}</span>` : ''}<i style="height:${h}px"></i><em>${label}</em></div>`;
  }).join('');
  const tiles = [
    ['film', d.videos, d.videos === 1 ? 'vídeo feito' : 'vídeos feitos', `${d.videos_week} nesta semana`],
    ['clock', fmtNum(d.hours_saved) + ' h', 'de edição economizadas', 'estimativa: 25 min por minuto de vídeo'],
    ['play', fmtNum(d.minutes) + ' min', 'de vídeo criados', `${d.scenes_narrated} cenas narradas`],
    ['send', d.posted, d.posted === 1 ? 'postagem' : 'postagens', `${d.upcoming.length} na fila`],
  ];
  root.innerHTML = `<div class="home-head"><div class="grow"><h1>Painel</h1><p>Seu canal em números</p></div>
      <button class="btn" id="dBatch">${icon('layers')} Vários capítulos</button><button class="btn primary" id="dNew">${icon('plus')} Novo capítulo</button></div>
    <div class="tiles">${tiles.map(([ic, v, l, s]) => `<div class="tile"><div class="tic">${icon(ic)}</div><b>${v}</b><span>${l}</span><small>${esc(String(s))}</small></div>`).join('')}</div>
    <div class="dgrid">
      <section class="panel"><div class="ph"><b>Vídeos por semana</b><span>últimas 8 semanas</span></div>
        <div class="wchart" style="height:${H + 22}px">${bars}</div>
        <table class="sr-only"><tr><th>Semana</th><th>Vídeos</th></tr>${d.weeks.map(w => `<tr><td>${new Date(w.start * 1000).toLocaleDateString('pt-BR')}</td><td>${w.count}</td></tr>`).join('')}</table></section>
      <section class="panel"><div class="ph"><b>Próximas postagens</b><button class="btn ghost sm" id="dPosts">Ver todas ${icon('right', 'sm')}</button></div>
        ${d.upcoming.length ? `<div class="plist">${d.upcoming.map(p => `<div class="prow">${platIcon(p.platform)}<div class="grow"><b>${esc(p.title)}</b><span>${esc(p.channel_name)} · ${fmtWhen(p.when)}</span></div><span class="pill ${POST_STATUS[p.status][2]}">${POST_STATUS[p.status][1]}</span></div>`).join('')}</div>`
          : `<div class="dempty">${icon('cal', 'lg')}<span>Nada agendado ainda.</span><button class="btn sm" id="dSched">${icon('plus', 'sm')} Agendar um vídeo</button></div>`}</section>
      <section class="panel"><div class="ph"><b>Continuar de onde parou</b></div>
        ${d.in_progress.length ? `<div class="plist">${d.in_progress.map(p => `<div class="prow click" data-slug="${esc(p.slug)}"><div class="mini" ${p.thumb ? `style="background-image:url('${esc(p.thumb)}')"` : ''}></div><div class="grow"><b>${esc(p.name)}</b><span>${p.scenes ? `${p.scripted}/${p.scenes} com roteiro · ${p.voiced}/${p.scenes} narradas` : `${p.pages} páginas · falta cortar`}</span></div>${icon('right', 'sm')}</div>`).join('')}</div>`
          : `<div class="dempty">${icon('check', 'lg')}<span>Tudo exportado. Bora pro próximo capítulo!</span></div>`}</section>
      <section class="panel"><div class="ph"><b>Últimos vídeos</b></div>
        ${d.recent.length ? `<div class="plist">${d.recent.map(e => `<div class="prow"><div class="tic sm">${icon('film', 'sm')}</div><div class="grow"><b>${esc(e.name || e.slug)}</b><span>${esc(e.series || 'Sem série')} · ${fmtClock(e.dur || 0)} · ${timeAgo(e.t)}</span></div></div>`).join('')}</div>`
          : `<div class="dempty">${icon('film', 'lg')}<span>Seus vídeos exportados aparecem aqui.</span></div>`}</section>
    </div>`;
  $('#dNew', root).onclick = newChapter;
  $('#dBatch', root).onclick = async () => batchDialog(await api('/api/projects'));
  $('#dPosts', root).onclick = showPosts;
  if ($('#dSched', root)) $('#dSched', root).onclick = () => postDialog();
  $$('.prow.click', root).forEach(r => r.onclick = () => openProject(r.dataset.slug));
  $$('.wbar', root).forEach(b => { b.title = b.dataset.tip; });
}

/* ============================================================ postagens */
async function showPosts() {
  S.view = 'posts'; S.P = null; S.sel.clear(); S.active = null; stopAudio();
  renderTitle();
  const app = $('#app');
  app.innerHTML = '<div class="view home posts"><div class="spin"></div></div>';
  const root = $('.posts', app);
  let d, ch;
  try { [d, ch] = await Promise.all([api('/api/posts'), api('/api/channels')]); } catch (e) { root.innerHTML = `<p>${esc(e.message)}</p>`; return; }
  if (S.view !== 'posts') return;
  const row = p => {
    const [ic, lab, cls] = POST_STATUS[p.status] || POST_STATUS.aguardando;
    return `<div class="prow post" data-id="${p.id}">${platIcon(p.platform)}
      <div class="grow"><b>${esc(p.title)}</b><span>${esc(p.channel_name)} · ${p.kind === 'short' ? 'Short · ' : ''}${fmtWhen(p.when)}${p.message ? ' · ' + esc(p.message) : ''}</span>
        ${p.status === 'enviando' ? `<div class="minibar" style="margin-top:6px"><i style="width:${Math.round(p.progress * 100)}%"></i></div>` : ''}</div>
      <span class="pill ${cls}">${icon(ic, 'sm')} ${lab}</span>
      ${p.url ? `<button class="btn ghost icon sm" data-open="${esc(p.url)}" title="Abrir">${icon('ext', 'sm')}</button>` : ''}
      ${['erro', 'cancelado'].includes(p.status) ? `<button class="btn ghost sm" data-retry="${p.id}">${icon('refresh', 'sm')} Tentar de novo</button>` : ''}
      <button class="btn ghost icon sm" data-del="${p.id}" title="${p.status === 'enviando' ? 'Cancelar envio' : 'Tirar da lista'}">${icon(p.status === 'enviando' ? 'x' : 'trash', 'sm')}</button></div>`;
  };
  const queue = d.posts.filter(p => ['aguardando', 'enviando'].includes(p.status));
  const done = d.posts.filter(p => !['aguardando', 'enviando'].includes(p.status));
  root.innerHTML = `<div class="home-head"><div class="grow"><h1>Postagens</h1><p>Agende vídeos e Shorts no YouTube e no TikTok</p></div>
      <button class="btn primary" id="pNew" ${ch.channels.length ? '' : 'disabled'}>${icon('cal')} Agendar vídeo</button></div>
    <div class="dgrid">
      <section class="panel"><div class="ph"><b>Canais conectados</b></div>
        ${ch.channels.length ? `<div class="plist">${ch.channels.map(c => `<div class="prow">${c.avatar ? `<img class="av" src="${esc(c.avatar)}" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${platIcon(c.platform)}<div class="grow"><b>${esc(c.name)}</b></div><button class="btn ghost icon sm" data-unlink="${esc(c.id)}" title="Desconectar">${icon('trash', 'sm')}</button></div>`).join('')}</div>` : '<div class="dempty" style="padding:14px">' + icon('link', 'lg') + '<span>Nenhum canal conectado ainda.</span></div>'}
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn block" id="cYt">${icon('plus', 'sm')} Conectar YouTube</button><button class="btn block" id="cTt">${icon('plus', 'sm')} Conectar TikTok</button></div></section>
      <section class="panel"><div class="ph"><b>Na fila</b><span>${queue.length}</span></div>
        ${queue.length ? `<div class="plist">${queue.map(row).join('')}</div>` : `<div class="dempty">${icon('cal', 'lg')}<span>${ch.channels.length ? 'Nada na fila. Clique em Agendar vídeo.' : 'Conecte um canal pra começar.'}</span></div>`}
        <div class="hint" style="margin-top:10px">${icon('info', 'sm')} YouTube: o vídeo sobe na hora e o próprio YouTube publica no horário marcado, mesmo com o PC desligado. TikTok: o app posta no horário, então o Recap Studio precisa estar aberto nessa hora.</div></section>
    </div>
    ${done.length ? `<section class="panel" style="margin-top:18px;max-width:1400px"><div class="ph"><b>Histórico</b></div><div class="plist">${done.map(row).join('')}</div></section>` : ''}`;
  $('#pNew', root).onclick = () => postDialog();
  $('#cYt', root).onclick = () => connectDialog('youtube', ch);
  $('#cTt', root).onclick = () => connectDialog('tiktok', ch);
  $$('[data-unlink]', root).forEach(b => b.onclick = async () => { if (await confirmBox('Desconectar canal?', 'Os vídeos já postados continuam no canal. As postagens na fila desse canal param.', 'Desconectar', true)) { await api('/api/channels/' + b.dataset.unlink, { method: 'DELETE' }); showPosts(); } });
  $$('[data-del]', root).forEach(b => b.onclick = async () => { await api('/api/posts/' + b.dataset.del, { method: 'DELETE' }); showPosts(); });
  $$('[data-retry]', root).forEach(b => b.onclick = async () => { await post(`/api/posts/${b.dataset.retry}/retry`, {}); showPosts(); });
  $$('[data-open]', root).forEach(b => b.onclick = () => D ? D.openExternal(b.dataset.open) : window.open(b.dataset.open));
  if (queue.length) setTimeout(() => { if (S.view === 'posts' && !document.querySelector('.overlay')) showPosts(); }, 4000);
}

function connectDialog(plat, ch) {
  const yt = plat === 'youtube';
  const cr = ch.creds[plat] || {};
  const simple = !!(ch.builtin && ch.builtin[plat]);
  const steps = yt ? `<ol class="steps-list">
      <li>Abra o <a href="#" class="link" data-url="https://console.cloud.google.com/projectcreate">Google Cloud</a> com a sua conta Google e crie um projeto (nome: Recap Studio).</li>
      <li>Ative a <a href="#" class="link" data-url="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube Data API v3</a> nesse projeto (botão "Ativar").</li>
      <li>Em <a href="#" class="link" data-url="https://console.cloud.google.com/auth/branding">Tela de consentimento</a>, preencha nome e e-mail, tipo "Externo", e adicione seu e-mail em "Usuários de teste".</li>
      <li>Em <a href="#" class="link" data-url="https://console.cloud.google.com/auth/clients">Clientes</a>, clique em "Criar cliente", tipo <b>App para computador</b>. Copie o <b>ID do cliente</b> e a <b>Chave secreta</b> e cole abaixo.</li>
      <li>Clique em Conectar e escolha o canal.</li></ol>
      <div class="check callout warn">${icon('alert')}<div><b>Vídeos ficam privados até o Google aprovar</b><span>Enquanto o projeto não passa pela verificação do Google (grátis, pedida na própria tela de consentimento), o YouTube deixa os vídeos enviados por app como privados. Depois de aprovado, eles saem públicos no horário marcado.</span></div></div>`
    : `<ol class="steps-list">
      <li>Entre no <a href="#" class="link" data-url="https://developers.tiktok.com/apps/">TikTok for Developers</a> e crie um app.</li>
      <li>Adicione os produtos <b>Login Kit</b> e <b>Content Posting API</b> (marque "Direct Post").</li>
      <li>No Login Kit, plataforma <b>Desktop</b>, coloque este endereço de retorno: <code>${esc(ch.redirect)}</code></li>
      <li>Copie o <b>Client key</b> e o <b>Client secret</b> e cole abaixo. Depois clique em Conectar.</li></ol>
      <div class="check callout warn">${icon('alert')}<div><b>Posts ficam privados até o TikTok aprovar o app</b><span>Até a revisão do TikTok, tudo que o app posta fica visível só pra você. Depois de aprovado, sai público.</span></div></div>`;
  const m = modal({ title: yt ? 'Conectar canal do YouTube' : 'Conectar TikTok', sub: 'Configura uma vez só. Depois é só clicar em Conectar pra cada canal.', ic: 'link', cls: 'wide',
    body: `<div class="mbody">${simple ? `<div class="onb-hero"><h2>${yt ? 'Entre com a conta Google do canal' : 'Entre com a sua conta do TikTok'}</h2><p>Clique em Conectar: o navegador abre, você entra na conta e autoriza. Só isso.</p></div><details class="adv"><summary>Avançado: usar um app próprio</summary>` : ''}${steps}
      <div class="row2"><div class="field"><label>${yt ? 'ID do cliente' : 'Client key'}</label><input class="input" id="cId" value="${esc(cr.client_id || '')}"></div>
        <div class="field"><label>${yt ? 'Chave secreta do cliente' : 'Client secret'}</label><input class="input" id="cSec" type="password" placeholder="${cr.has_secret ? 'Já salva (cole de novo pra trocar)' : ''}"></div></div>${simple ? '</details>' : ''}
      <div id="cMsg" class="testmsg"></div></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Fechar</button><button class="btn primary" id="cGo">${icon('link')} Conectar</button>` });
  $$('[data-url]', m.el).forEach(a => a.onclick = e => { e.preventDefault(); D ? D.openExternal(a.dataset.url) : window.open(a.dataset.url); });
  $('#cGo', m.el).onclick = async () => {
    const msg = $('#cMsg', m.el);
    try {
      if ($('#cId', m.el).value.trim() || !simple) await post('/api/channels/creds', { platform: plat, client_id: $('#cId', m.el).value, client_secret: $('#cSec', m.el).value });
      const r = await post('/api/channels/connect', { platform: plat });
      D ? D.openExternal(r.url) : window.open(r.url);
      msg.className = 'testmsg'; msg.innerHTML = '<div class="spin"></div> Termine o login no navegador que abriu...';
      const t0 = Date.now();
      while (Date.now() - t0 < 600000 && document.body.contains(m.el)) {
        await sleep(1500);
        const c = await api('/api/channels');
        if (c.pending && c.pending.t * 1000 > t0) {
          msg.className = 'testmsg ' + (c.pending.ok ? 'ok' : 'bad'); msg.innerHTML = `${icon(c.pending.ok ? 'check' : 'alert', 'sm')} ${esc(c.pending.message)}`;
          if (c.pending.ok) { toast(c.pending.message, 'ok'); setTimeout(() => { m.close(); showPosts(); }, 900); }
          return;
        }
      }
    } catch (e) { msg.className = 'testmsg bad'; msg.innerHTML = `${icon('alert', 'sm')} ${esc(e.message)}`; }
  };
}

async function postDialog(pre = {}) {
  const ch = await api('/api/channels');
  if (!ch.channels.length) { toast('Conecte um canal primeiro.', 'bad'); return showPosts(); }
  const plist = await api('/api/projects').catch(() => []);
  const now = new Date(Date.now() + 3600000); now.setMinutes(0, 0, 0);
  const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  let video = pre.video || '', thumb = '', kind = 'video';
  const picked = new Set();
  const m = modal({ title: 'Agendar vídeo', sub: 'Escolha o vídeo que o CapCut exportou, os canais e a hora.', ic: 'cal', cls: 'wide',
    body: `<div class="mbody">
      <div class="field"><label>Vídeo</label><div style="display:flex;gap:8px"><input class="input" id="pV" readonly placeholder="Nenhum vídeo escolhido" value="${esc(video)}"><button class="btn" id="pVPick" style="flex:none">${icon('folder')} Escolher MP4</button></div>
        <div class="hint">No CapCut, clique em Exportar e depois escolha o arquivo aqui. Também dá pra arrastar o arquivo pra esta janela.</div>
        <video id="pPrev" class="pprev" controls preload="metadata" hidden></video></div>
      <div class="field"><label>Tipo</label><div class="seg" id="pK"><button data-v="video" class="on">Vídeo normal</button><button data-v="short">Short / vertical</button></div></div>
      <div class="field"><label>Canais</label><div class="chips" id="pCh">${ch.channels.map(c => `<button class="chip" data-v="${esc(c.id)}">${c.platform === 'tiktok' ? 'TikTok' : 'YouTube'} · ${esc(c.name)}</button>`).join('')}</div></div>
      <div class="field"><label>Título</label><input class="input" id="pT" maxlength="100" placeholder="Título do vídeo"></div>
      <div class="field"><label>Descrição <span class="faint" style="font-weight:500">(opcional)</span></label><textarea class="textarea" id="pD" rows="4" placeholder="Descrição e hashtags"></textarea></div>
      <div class="row2"><div class="field"><label>Tags <span class="faint" style="font-weight:500">(separadas por vírgula, só YouTube)</span></label><input class="input" id="pTg" placeholder="manhwa, recap, anime"></div>
        <div class="field"><label>Thumbnail <span class="faint" style="font-weight:500">(opcional, só YouTube)</span></label><div style="display:flex;gap:8px"><input class="input" id="pTh" readonly placeholder="Nenhuma"><button class="btn icon" id="pThPick" title="Escolher imagem">${icon('image')}</button></div></div></div>
      <div class="row2"><div class="field"><label>Quando postar</label><input class="input" type="datetime-local" id="pW" value="${local(now)}"></div>
        <div class="field"><label>&nbsp;</label><div class="seg" id="pNow"><button data-v="sched" class="on">No horário</button><button data-v="now">Agora</button></div></div></div>
      <div id="pTT"></div>
      ${plist.length ? `<div class="field"><label>Capítulo <span class="faint" style="font-weight:500">(opcional, pro painel)</span></label><select class="select" id="pS"><option value="">Nenhum</option>${plist.map(p => `<option value="${esc(p.slug)}">${esc(p.name)}</option>`).join('')}</select></div>` : ''}
    </div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="pGo">${icon('cal')} Agendar</button>` });
  const el = m.el;
  let nowMode = false;
  if (ch.channels.length === 1) picked.add(ch.channels[0].id);
  const paint = () => $$('#pCh .chip', el).forEach(b => b.classList.toggle('on', picked.has(b.dataset.v)));
  paint();
  $$('#pCh .chip', el).forEach(b => b.onclick = () => { picked.has(b.dataset.v) ? picked.delete(b.dataset.v) : picked.add(b.dataset.v); paint(); renderTT(); });
  const tt = ttPanel(el, ch.channels, picked, () => duration);
  const renderTT = tt.render;
  let duration = 0;
  const preview = () => { const v = $('#pPrev', el); if (!video) { v.hidden = true; return; } v.hidden = false; v.src = '/api/localvideo?path=' + encodeURIComponent(video); v.onloadedmetadata = () => { duration = v.duration || 0; renderTT(true); }; };
  renderTT(); if (video) preview();
  $$('#pK button', el).forEach(b => b.onclick = () => { kind = b.dataset.v; $$('#pK button', el).forEach(x => x.classList.toggle('on', x === b)); });
  $$('#pNow button', el).forEach(b => b.onclick = () => { nowMode = b.dataset.v === 'now'; $$('#pNow button', el).forEach(x => x.classList.toggle('on', x === b)); $('#pW', el).disabled = nowMode; });
  $('#pVPick', el).onclick = async () => { if (!D) { toast('Disponível no app instalado.'); return; } const p = await (D.pickVideo ? D.pickVideo() : D.pickAudio()); if (p.length) { video = p[0]; $('#pV', el).value = video; preview(); if (!$('#pT', el).value) $('#pT', el).value = video.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''); } };
  $('#pThPick', el).onclick = async () => { if (!D) return; const p = await D.pickImages(); if (p.length) { thumb = p[0]; $('#pTh', el).value = thumb; } };
  el.ondragover = e => e.preventDefault();
  el.ondrop = e => { e.preventDefault(); const f = [...e.dataTransfer.files][0]; if (f && D) { video = D.pathForFile(f); $('#pV', el).value = video; preview(); } };
  $('#pGo', el).onclick = async () => {
    const when = nowMode ? Date.now() / 1000 : new Date($('#pW', el).value).getTime() / 1000;
    if (!video) { toast('Escolha o vídeo.', 'bad'); return; }
    if (!picked.size) { toast('Escolha pelo menos um canal.', 'bad'); return; }
    if (!nowMode && !(when > Date.now() / 1000 - 60)) { toast('Escolha uma data no futuro.', 'bad'); return; }
    const ttErr = tt.problem(); if (ttErr) { toast(ttErr, 'bad'); return; }
    try {
      const r = await post('/api/posts', { video, channels: [...picked], title: $('#pT', el).value, description: $('#pD', el).value, tags: $('#pTg', el).value, thumb, when, kind, slug: $('#pS', el) ? $('#pS', el).value : '', tiktok: tt.values() });
      m.close(); toast(`${r.posts.length === 1 ? 'Postagem agendada' : r.posts.length + ' postagens agendadas'}.`, 'ok'); showPosts();
    } catch (e) { toast(e.message, 'bad'); }
  };
}

/* TikTok: a tela de postagem segue as regras do TikTok (conta atual, privacidade sem padrão,
   interações desligadas por padrão, divulgação comercial e aviso de música). */
const TT_PRIV = { PUBLIC_TO_EVERYONE: 'Todo mundo', MUTUAL_FOLLOW_FRIENDS: 'Amigos (vocês se seguem)', FOLLOWER_OF_CREATOR: 'Seguidores', SELF_ONLY: 'Só eu' };
const TT_MUSIC = 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en';
const TT_BC = 'https://www.tiktok.com/legal/page/global/bc-policy/en';
function ttPanel(el, channels, picked, getDur) {
  const info = {}, st = {};
  const box = () => $('#pTT', el);
  const fmt = s => s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ' ' + (s % 60) + ' s' : ''}` : `${s} s`;
  const ids = () => channels.filter(c => c.platform === 'tiktok' && picked.has(c.id)).map(c => c.id);
  function block(c) {
    const i = info[c.id], s = st[c.id] || (st[c.id] = { privacy: '', comment: false, duet: false, stitch: false, commercial: false, brand_organic: false, brand_content: false });
    if (!i) return `<div class="ttbox"><div class="tthead"><b>TikTok · ${esc(c.name)}</b><span>Carregando dados da conta...</span></div></div>`;
    if (i.failed) return `<div class="ttbox"><div class="callout bad">${icon('alert')}<div><b>Não consegui ler a conta ${esc(c.name)}</b><span>${esc(i.failed)}</span></div></div></div>`;
    if (!i.can_post) return `<div class="ttbox"><div class="callout bad">${icon('alert')}<div><b>O TikTok não deixa postar nessa conta agora</b><span>${esc(i.error || '')} Tente de novo mais tarde.</span></div></div></div>`;
    const dur = getDur(), long = i.max_duration && dur > i.max_duration;
    const cb = (k, lab, dis) => `<label class="check tt-i${dis ? ' off' : ''}" ${dis ? 'title="Desligado nas configurações da sua conta do TikTok"' : ''}><input type="checkbox" data-k="${k}" ${s[k] && !dis ? 'checked' : ''} ${dis ? 'disabled' : ''}><div><b>${lab}</b></div></label>`;
    const label = s.brand_content ? 'Seu vídeo vai ser marcado como "Parceria paga".' : s.brand_organic ? 'Seu vídeo vai ser marcado como "Conteúdo promocional".' : '';
    return `<div class="ttbox" data-c="${esc(c.id)}">
      <div class="tthead">${i.avatar ? `<img src="${esc(i.avatar)}" alt="">` : ''}<div><b>Postando no TikTok como ${esc(i.nickname)}</b><span>${i.username ? '@' + esc(i.username) + ' · ' : ''}${i.max_duration ? 'vídeos de até ' + fmt(i.max_duration) : ''}</span></div></div>
      ${long ? `<div class="callout bad">${icon('alert')}<div><b>Vídeo longo demais pra essa conta</b><span>Ele tem ${fmt(Math.round(dur))} e o TikTok aceita até ${fmt(i.max_duration)} aqui.</span></div></div>` : ''}
      <div class="field"><label>Quem pode ver este vídeo</label><select class="select" data-k="privacy"><option value="" ${s.privacy ? '' : 'selected'} disabled>Escolha...</option>
        ${i.privacy.map(p => { const no = p === 'SELF_ONLY' && s.brand_content; return `<option value="${p}" ${s.privacy === p ? 'selected' : ''} ${no ? 'disabled title="Conteúdo de marca não pode ser privado."' : ''}>${TT_PRIV[p] || p}${no ? ' (não vale pra conteúdo de marca)' : ''}</option>`; }).join('')}</select></div>
      <div class="field"><label>Deixar as pessoas</label><div class="tt-row">${cb('comment', 'Comentar', i.comment_disabled)}${cb('duet', 'Fazer dueto', i.duet_disabled)}${cb('stitch', 'Fazer stitch', i.stitch_disabled)}</div></div>
      <div class="toggle-row"><div><b>Divulgar conteúdo comercial</b><span>Ligue se este vídeo promove você, uma marca, um produto ou um serviço.</span></div><label class="switch"><input type="checkbox" data-k="commercial" ${s.commercial ? 'checked' : ''}><i></i></label></div>
      ${s.commercial ? `<div class="tt-com">
        <label class="check"><input type="checkbox" data-k="brand_organic" ${s.brand_organic ? 'checked' : ''}><div><b>Sua marca</b><span>Você está promovendo você mesmo ou o seu próprio negócio.</span></div></label>
        <label class="check"><input type="checkbox" data-k="brand_content" ${s.brand_content ? 'checked' : ''}><div><b>Conteúdo de marca</b><span>Você está promovendo outra marca ou um terceiro.</span></div></label>
        ${label ? `<div class="hint">${label}</div>` : `<div class="hint bad">Diga se o vídeo promove você, um terceiro ou os dois.</div>`}</div>` : ''}
      <div class="hint tt-consent">Ao agendar, você concorda com ${s.commercial && s.brand_content ? `a <a href="#" class="link" data-url="${TT_BC}">Política de Conteúdo de Marca</a> e ` : ''}a <a href="#" class="link" data-url="${TT_MUSIC}">Confirmação de Uso de Música</a> do TikTok. Depois do envio, o TikTok pode levar alguns minutos pra processar antes do vídeo aparecer no seu perfil.</div>
    </div>`;
  }
  function wire() {
    $$('.ttbox[data-c]', box()).forEach(b => {
      const s = st[b.dataset.c];
      $$('[data-k]', b).forEach(inp => inp.onchange = () => {
        const k = inp.dataset.k;
        s[k] = inp.type === 'checkbox' ? inp.checked : inp.value;
        if (k === 'commercial' && !s.commercial) { s.brand_organic = false; s.brand_content = false; }
        if (k === 'brand_content' && s.brand_content && s.privacy === 'SELF_ONLY') { s.privacy = ''; toast('Conteúdo de marca não pode ser "Só eu". Escolha outra opção de quem pode ver.'); }
        draw();
      });
    });
    $$('[data-url]', box()).forEach(a => a.onclick = e => { e.preventDefault(); D ? D.openExternal(a.dataset.url) : window.open(a.dataset.url); });
  }
  function draw() {
    const list = channels.filter(c => c.platform === 'tiktok' && picked.has(c.id));
    box().innerHTML = list.map(block).join('');
    wire();
  }
  function render() {
    draw();
    ids().filter(id => !info[id]).forEach(id => {
      info[id] = null;
      api(`/api/channels/${encodeURIComponent(id)}/tiktok`).then(r => { info[id] = r; draw(); }).catch(e => { info[id] = { failed: e.message }; draw(); });
    });
  }
  function problem() {
    for (const id of ids()) {
      const i = info[id], s = st[id] || {}, name = (channels.find(c => c.id === id) || {}).name;
      if (!i) return 'Espere carregar os dados da conta do TikTok.';
      if (i.failed) return `Não consegui ler a conta ${name} do TikTok.`;
      if (!i.can_post) return `O TikTok não deixa postar na conta ${name} agora.`;
      if (i.max_duration && getDur() > i.max_duration) return 'O vídeo é mais longo do que o TikTok aceita nessa conta.';
      if (!s.privacy) return 'Escolha quem pode ver o vídeo no TikTok.';
      if (s.commercial && !s.brand_organic && !s.brand_content) return 'Diga se o vídeo promove você, um terceiro ou os dois.';
      if (s.brand_content && s.privacy === 'SELF_ONLY') return 'Conteúdo de marca não pode ser "Só eu".';
    }
    return '';
  }
  function values() {
    const o = {};
    for (const id of ids()) { const s = st[id]; o[id] = { privacy: s.privacy, comment: s.comment, duet: s.duet, stitch: s.stitch, brand_organic: s.commercial && s.brand_organic, brand_content: s.commercial && s.brand_content, consent: true }; }
    return o;
  }
  return { render, problem, values };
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
  const needKey = S.settings && !S.settings.has_key;
  const banner = needKey ? `<div class="banner"><div class="ic">${icon('sparkles', 'lg')}</div><div class="grow"><b>Escolha a IA que escreve os roteiros</b><span>Use o Ollama, que já está no seu PC (sem chave, offline), ou o Gemini do Google (grátis, precisa de chave).</span></div><button class="btn" id="bKey">${icon('key')} Usar Gemini</button><button class="btn primary" id="bOll">${icon('cpu')} Usar Ollama</button></div>` : '';
  if (!list.length) {
    root.innerHTML = `${banner}<div class="empty-home">
      <svg viewBox="0 0 64 64" width="72" height="72"><rect width="64" height="64" rx="16" style="fill:var(--accent)"/><rect x="14" y="16" width="20" height="32" rx="4" fill="#fff"/><rect x="38" y="16" width="12" height="14" rx="3" fill="#fff" opacity=".75"/><path d="M40 36.5v9l8-4.5z" fill="#fff"/></svg>
      <h2>Crie seu primeiro recap</h2><p>Transforme um capítulo de manhwa em vídeo narrado, pronto pro YouTube.</p>
      <div style="display:flex;gap:10px;justify-content:center"><button class="btn primary lg" id="bNew">${icon('plus')} Novo capítulo</button><button class="btn lg" id="bBatch">${icon('layers')} Vários capítulos</button></div>
      <div class="howto">
        <div><b><em>1</em>Importe</b><span>Arraste as páginas do capítulo.</span></div>
        <div><b><em>2</em>Corte</b><span>Os quadros são encontrados sozinhos.</span></div>
        <div><b><em>3</em>Narre</b><span>A IA escreve e a voz lê cada cena.</span></div>
        <div><b><em>4</em>Exporte</b><span>MP4 com movimento e legenda.</span></div>
      </div></div>`;
  } else {
    root.innerHTML = `${banner}<div class="home-head"><div class="grow"><h1>Seus capítulos</h1><p>${list.length} ${list.length === 1 ? 'capítulo' : 'capítulos'} · salvos em ${esc(S.settings?.data_dir || '')}</p></div>
      <button class="btn" id="bFolder">${icon('folder')} Abrir pasta</button><button class="btn" id="bComp">${icon('film')} Compilação</button><button class="btn" id="bBatch">${icon('layers')} Vários capítulos</button><button class="btn primary" id="bNew">${icon('plus')} Novo capítulo</button></div>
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
          { label: 'Versão em outro idioma', icon: 'refresh', fn: () => cloneLangDialog(p) },
          '-',
          { label: 'Apagar capítulo', icon: 'trash', cls: 'danger', fn: async () => { if (await confirmBox('Apagar capítulo?', `"${p.name}" e todos os arquivos dele (cenas, áudios e vídeos) serão apagados.`, 'Apagar', true)) { await api('/api/projects/' + p.slug, { method: 'DELETE' }); showHome(); } } },
        ]);
      };
      grid.appendChild(c);
    }
  }
  $('#bNew', root).onclick = newChapter;
  if ($('#bBatch', root)) $('#bBatch', root).onclick = () => batchDialog(list);
  if ($('#bComp', root)) $('#bComp', root).onclick = () => compDialog(list);
  if ($('#bKey', root)) $('#bKey', root).onclick = () => openSettings(true);
  if ($('#bOll', root)) $('#bOll', root).onclick = () => setupOllama();
  if ($('#bFolder', root)) $('#bFolder', root).onclick = () => D ? D.openPath(S.settings.data_dir) : toast(S.settings.data_dir);
}

/* ---------- compilação e outro idioma ---------- */
function compDialog(list) {
  const ok = list.filter(p => p.voiced > 0);
  if (ok.length < 2) { toast('Você precisa de pelo menos 2 capítulos narrados pra fazer uma compilação.', 'bad'); return; }
  const order = [];
  const m = modal({ title: 'Compilação de capítulos', sub: 'Junta vários capítulos num vídeo longo, na ordem em que você clicar.', ic: 'film', cls: 'wide',
    body: `<div class="mbody"><div class="bpick" id="cList" style="max-height:340px">${ok.map(p => `<label class="check"><input type="checkbox" value="${esc(p.slug)}"><div><b>${esc(p.name)}</b><span>${esc(p.series || 'Sem série')} · ${p.voiced} cenas narradas</span></div><em class="ord"></em></label>`).join('')}</div>
      <div class="field" style="margin-top:12px"><label>Nome do projeto no CapCut</label><input class="input" id="cName" placeholder="Ex.: Solo Leveling capítulos 1 a 10"></div>
      <div class="hint">O gancho e o "anteriormente" do primeiro capítulo abrem o vídeo, e o final do último fecha. Usa a música e o formato do primeiro capítulo.</div>
      <div id="cTot" class="hint" style="margin-top:6px"></div></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="cGo">${icon('export')} Mandar pro CapCut</button>` });
  const el = m.el;
  const paint = () => {
    $$('#cList label', el).forEach(l => { const i = order.indexOf($('input', l).value); $('.ord', l).textContent = i >= 0 ? i + 1 : ''; });
    $('#cTot', el).textContent = order.length ? `${order.length} capítulos escolhidos.` : '';
  };
  $$('#cList input', el).forEach(c => c.onchange = () => { const i = order.indexOf(c.value); if (c.checked && i < 0) order.push(c.value); if (!c.checked && i >= 0) order.splice(i, 1); paint(); });
  $('#cGo', el).onclick = async () => {
    if (order.length < 2) { toast('Escolha pelo menos 2 capítulos.', 'bad'); return; }
    m.close();
    const r = await runJob('/api/compilation', { slugs: order, name: $('#cName', el).value }, { label: 'Montando a compilação...' });
    if (r) toast(`Compilação "${r.name}" criada no CapCut (${r.chapters} capítulos, ${fmtClock(r.duration)}).`, 'ok');
  };
}
function cloneLangDialog(p) {
  const langs = Object.keys(LANG_NAMES).filter(k => k !== p.lang);
  let lang = langs[0];
  const m = modal({ title: 'Versão em outro idioma', sub: `Cria uma cópia de "${p.name}" com o roteiro traduzido e narrado.`, ic: 'refresh',
    body: `<div class="field"><label>Idioma</label><div class="seg" id="lLang">${langs.map((k, i) => `<button data-v="${k}" class="${i === 0 ? 'on' : ''}">${LANG_NAMES[k]}</button>`).join('')}</div></div>
      <p class="hint">Os cortes, efeitos e configurações continuam iguais. A voz muda pra uma voz natural do idioma escolhido, e dá pra trocar depois.</p>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="lGo">${icon('sparkles')} Criar versão</button>` });
  $$('#lLang button', m.el).forEach(b => b.onclick = () => { lang = b.dataset.v; $$('#lLang button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#lGo', m.el).onclick = async () => {
    m.close();
    const r = await runJob(`/api/projects/${p.slug}/clone_lang`, { lang }, { label: `Traduzindo pra ${LANG_NAMES[lang]}...` });
    if (r) { toast(`Pronto: "${r.name}" criado e narrado.`, 'ok'); openProject(r.slug); }
  };
}

/* ---------- vários capítulos de uma vez ---------- */
async function batchDialog(list) {
  const series = await api('/api/series').catch(() => []);
  let paths = [], lang = 'pt';
  const steps = { detect: true, script: true, tts: true, capcut: true };
  const pending = (list || []).filter(p => !p.exported);
  const m = modal({
    title: 'Vários capítulos de uma vez', sub: 'O app corta, escreve, narra e manda cada capítulo pro CapCut, um atrás do outro.', ic: 'layers', cls: 'wide',
    body: `<div class="mbody">
      <div class="section-t">1. Capítulos novos</div>
      <div class="drop" id="bDrop" style="padding:22px"><div class="big">${icon('upload', 'lg')}</div>
        <p style="margin-bottom:12px">Arraste aqui os arquivos <b>ZIP, CBZ ou PDF</b> (um por capítulo)<br>ou uma pasta com <b>uma subpasta por capítulo</b>.</p>
        <div style="display:flex;gap:8px;justify-content:center"><button class="btn" id="bFiles">${icon('upload')} Escolher arquivos</button><button class="btn" id="bDir">${icon('folder')} Escolher pasta</button></div></div>
      <div id="bList" class="hint" style="margin:8px 0 4px"></div>
      <div class="row2"><div class="field"><label>Série</label><input class="input" id="bSeries" list="bSer" placeholder="Ex.: Solo Leveling"><datalist id="bSer">${series.map(s => `<option value="${esc(s)}">`).join('')}</datalist></div>
        <div class="field"><label>Idioma da narração</label><div class="seg" id="bLang">${Object.keys(LANG_NAMES).map((k, i) => `<button data-v="${k}" class="${i === 0 ? 'on' : ''}">${LANG_NAMES[k]}</button>`).join('')}</div></div></div>
      ${pending.length ? `<div class="section-t" style="margin-top:6px">ou capítulos que você já criou</div>
        <div class="bpick">${pending.map(p => `<label class="check"><input type="checkbox" value="${esc(p.slug)}"><div><b>${esc(p.name)}</b><span>${esc(p.series || 'Sem série')} · ${p.scenes ? p.scenes + ' cenas' : p.pages + ' páginas'}</span></div></label>`).join('')}</div>` : ''}
      <div class="section-t" style="margin-top:12px">2. O que fazer em cada um</div>
      <div class="chips" id="bSteps">${[['detect', 'Cortar as cenas'], ['script', 'Escrever o roteiro'], ['tts', 'Narrar'], ['capcut', 'Mandar pro CapCut']].map(([k, l]) => `<button class="chip on" data-v="${k}">${icon('check', 'sm')} ${l}</button>`).join('')}</div>
      <div class="hint" style="margin-top:8px">Usa as configurações do último capítulo da série (voz, efeitos, música, formato). Os nomes dos personagens e a memória passam de um capítulo pro outro.</div>
    </div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="bGo">${icon('sparkles')} Começar</button>`,
  });
  const el = m.el;
  const showList = () => { $('#bList', el).innerHTML = paths.length ? `${icon('check', 'sm')} ${paths.length} ${paths.length === 1 ? 'item escolhido' : 'itens escolhidos'}: ${paths.map(p => esc(p.split(/[\\/]/).pop())).join(', ')}` : ''; };
  const drop = $('#bDrop', el);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (!D) { toast('Disponível no app instalado.'); return; } paths = paths.concat([...e.dataTransfer.files].map(f => D.pathForFile(f)).filter(Boolean)); showList(); };
  $('#bFiles', el).onclick = async () => { if (!D) { toast('Disponível no app instalado.'); return; } const p = await (D.pickChapters ? D.pickChapters() : D.pickImages()); paths = paths.concat(p); showList(); };
  $('#bDir', el).onclick = async () => { if (!D) { toast('Disponível no app instalado.'); return; } const p = await D.pickFolder(); paths = paths.concat(p); showList(); };
  $$('#bLang button', el).forEach(b => b.onclick = () => { lang = b.dataset.v; $$('#bLang button', el).forEach(x => x.classList.toggle('on', x === b)); });
  $$('#bSteps .chip', el).forEach(b => b.onclick = () => { steps[b.dataset.v] = !steps[b.dataset.v]; b.classList.toggle('on', steps[b.dataset.v]); });
  $('#bGo', el).onclick = async () => {
    const picked = $$('.bpick input:checked', el).map(x => x.value);
    const st = Object.keys(steps).filter(k => steps[k]);
    if (!paths.length && !picked.length) { toast('Escolha os capítulos primeiro.', 'bad'); return; }
    if (!st.length) { toast('Marque pelo menos uma etapa.', 'bad'); return; }
    if (st.includes('script') && !S.settings.has_key) { m.close(); toast('Conecte uma IA antes de escrever os roteiros.', 'bad'); openSettings(); return; }
    m.close();
    let slugs = picked;
    if (paths.length) {
      const r = await runJob('/api/batch/import', { paths, series: $('#bSeries', el).value.trim(), lang }, { label: 'Importando os capítulos...' });
      if (!r) { showHome(); return; }
      const sk = r.chapters.reduce((a, c) => a + c.skipped, 0);
      toast(`${r.chapters.length} capítulos importados.${sk ? ` ${sk} páginas de créditos ou repetidas puladas.` : ''}`, 'ok');
      slugs = slugs.concat(r.chapters.map(c => c.slug));
      showHome();
    }
    const r = await runJob('/api/batch/run', { slugs, steps: st }, { label: 'Fazendo os capítulos...' });
    showHome();
    if (!r) return;
    const msg = `${r.done.length} ${r.done.length === 1 ? 'capítulo pronto' : 'capítulos prontos'}${st.includes('capcut') ? ' no CapCut' : ''}.`;
    if (r.failed.length) {
      modal({ title: 'Alguns capítulos deram erro', ic: 'alert', body: `<p>${msg}</p>${r.failed.map(f => `<div class="check callout warn">${icon('alert')}<div><b>${esc(f.name)}</b><span>${esc(f.error)}</span></div></div>`).join('')}<p class="hint">Abra o capítulo pra ver e tentar de novo. O erro também ficou salvo no erros.log.</p>`,
        foot: '<div class="grow"></div><button class="btn primary" data-close>Ok</button>' });
    } else toast(msg, 'ok');
  };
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
        { label: 'Versão em outro idioma', icon: 'refresh', fn: () => cloneLangDialog(S.P) },
        { label: 'Novo capítulo', icon: 'plus', fn: newChapter },
      ]);
    };
    ex.classList.remove('hidden');
    ex.innerHTML = `${icon('export')} Exportar para o CapCut`;
    ex.disabled = !S.P.scenes.length;
  } else {
    const tabs = [['dash', 'grid', 'Painel', showDash], ['home', 'layers', 'Capítulos', showHome], ['posts', 'send', 'Postagens', showPosts]];
    cr.innerHTML = `<nav class="tabs">${tabs.map(([v, ic, l]) => `<button data-v="${v}" class="${S.view === v ? 'on' : ''}">${icon(ic, 'sm')}<span>${l}</span></button>`).join('')}</nav>`;
    $$('.tabs button', cr).forEach((b, i) => b.onclick = () => tabs[i][3]());
    ex.classList.add('hidden');
  }
}
async function renameChapter() {
  const m = modal({ title: 'Renomear capítulo', ic: 'sliders',
    body: `<div class="field"><label>Nome</label><input class="input" id="rn" value="${esc(S.P.name)}"></div><div class="field"><label>Série</label><input class="input" id="rs" value="${esc(S.P.series)}"></div>`,
    foot: `<div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="rok">Salvar</button>` });
  $('#rok', m.el).onclick = async () => { S.P = await put('/api/projects/' + S.P.slug, { name: $('#rn', m.el).value.trim() || S.P.name, series: $('#rs', m.el).value.trim() }); m.close(); renderTitle(); };
}
$('#brand').onclick = () => showDash();
$('#btnSettings').innerHTML = icon('sliders', 'lg');
$('#btnSettings').onclick = () => openSettings();
$('#btnExport').onclick = () => openExport();

/* ============================================================ capítulo */
async function openProject(slug) {
  try { S.P = await api('/api/projects/' + slug); } catch (e) { toast(e.message, 'bad'); return showHome(); }
  S.view = 'project'; S.sel.clear(); S.active = null; S.filter = 'all'; S.q = ''; S.zoom = 1; S.drawMode = false;
  renderTitle(); renderProject();
  setTimeout(() => pollReading(true), 400);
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
    <span class="readpill hidden" id="readPill"></span>
    <span class="muted" id="totalDur" style="font-size:12px;display:flex;gap:6px;align-items:center"></span>`;
  pollReading();
  $$('.tool', tb).forEach(b => b.onclick = () => ({ import: importDialog, cut: cutDialog, script: scriptDialog, voice: voiceDialog, fx: effectsDialog, yt: youtubeDialog }[b.dataset.step])());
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
    if (k === 'yt') { b.disabled = !!S.job || !P.scenes.length; return; }
    b.classList.toggle('done', !!done[k]); b.classList.toggle('next', k === next);
    $('.n', b).innerHTML = done[k] && k !== next ? icon('check', 'sm') : order.indexOf(k) + 1;
    b.disabled = !!S.job || (k !== 'import' && k !== 'cut' && !P.scenes.length) || (k === 'cut' && !P.pages.length);
  });
  const tot = act.reduce((a, s) => a + (s.dur || P.export.silent_dur) + P.export.gap, 0);
  if ($('#totalDur')) $('#totalDur').innerHTML = P.scenes.length ? `${icon('clock', 'sm')} Vídeo de ~${fmtClock(tot)} · ${act.length} cenas` : '';
  const ex = $('#btnExport'); if (ex) ex.disabled = !P.scenes.length || !!S.job;
}

/* ---------- leitura do capítulo em segundo plano ---------- */
let readTimer = null;
async function pollReading(start) {
  clearTimeout(readTimer);
  if (S.view !== 'project' || !S.P || !S.P.scenes.length) return;
  const slug = S.P.slug;
  let r;
  try { r = await (start ? post : api)(`/api/projects/${slug}/reading`, start ? {} : undefined); } catch (e) { return; }
  if (!S.P || S.P.slug !== slug) return;
  const el = $('#readPill'); if (!el) return;
  if (r.running) {
    el.className = 'readpill';
    if (S.settings?.provider === 'ollama' && S.cpuOnly === undefined && r.done > 0) {
      api('/api/ollama/status').then(o => { S.cpuOnly = o.gpu === false; }).catch(() => { });
    }
    el.innerHTML = `<div class="spin"></div> Lendo o capítulo pra IA · ${r.done}/${r.total}${S.cpuOnly ? ' · só no processador' : ''}`;
    el.title = S.cpuOnly ? 'O Ollama está rodando só no processador, por isso é lento. Atualize o Ollama (ollama.com) pra ele usar a sua placa de vídeo AMD.' : 'A IA está lendo os quadros agora, assim o roteiro sai bem mais rápido depois.';
    readTimer = setTimeout(() => pollReading(), 3000);
  } else if (r.total && r.done >= r.total) {
    el.className = 'readpill ok'; el.innerHTML = `${icon('check', 'sm')} Capítulo lido`;
    el.title = 'Os quadros já foram lidos. O roteiro vai sair rápido.';
  } else if (r.error) {
    el.className = 'readpill warn'; el.innerHTML = `${icon('alert', 'sm')} Leitura parou`;
    el.title = r.error;
    el.onclick = () => pollReading(true);
  } else el.className = 'readpill hidden';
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
  tr.onclick = e => { if (!e.target.closest('button,input,textarea')) setActive(s.id, false); };
  $('.c-num', tr).onclick = () => setActive(s.id, true);
  const pl = $('.play', tr); if (pl) pl.onclick = () => playScene(s);
  $('.fxbtn', tr).onclick = e => menu(e.currentTarget, Object.entries(S.meta.effects).map(([k, v]) => ({ label: v, cls: (s.effect || 'none') === k ? 'on' : '', fn: () => saveScenes([{ id: s.id, effect: k }]) })));
  $('.c-more button', tr).onclick = e => menu(e.currentTarget, [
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
  renderSceneView();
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
  if (!S.active || !P.scenes.some(s => s.id === S.active)) S.active = P.scenes[0]?.id || null;
  const mode = S.sideMode || 'scene';
  const tabs = `<div class="sidetabs"><button data-m="scene" class="${mode === 'scene' ? 'on' : ''}">${icon('image', 'sm')} Cena</button><button data-m="strip" class="${mode === 'strip' ? 'on' : ''}">${icon('scissors', 'sm')} Ajustar cortes</button></div>`;
  if (mode === 'scene') {
    side.innerHTML = `<div class="side-head">${tabs}</div>
      <div class="sceneview" id="scv"></div>
      <div class="side-foot"><div class="row2"><button class="btn" id="scPrev">${icon('left', 'sm')} Anterior</button><button class="btn" id="scNext">Próxima ${icon('right', 'sm')}</button></div></div>`;
    $('#scPrev', side).onclick = () => stepActive(-1);
    $('#scNext', side).onclick = () => stepActive(1);
    renderSceneView();
  } else {
    side.innerHTML = `<div class="side-head">${tabs}<div class="grow"></div>
      <button class="btn sm ${S.drawMode ? 'primary' : ''}" id="drawBtn" title="Desenhe um retângulo na tira pra criar uma cena">${icon('draw', 'sm')} Nova</button>
      <div class="zoom"><button id="zOut">${icon('minus', 'sm')}</button><span id="zv">${Math.round(S.zoom * 100)}%</span><button id="zIn">${icon('plus', 'sm')}</button></div></div>
    <div class="stripview" id="sv"><div class="strip ${S.drawMode ? 'draw' : ''}" id="strip"></div></div>
    <div class="side-foot"><div class="meta"><span>Arraste as bordas laranja pra ajustar · duplo clique divide a cena</span></div>
      <div class="row2"><select class="select" id="comic"><option value="manhwa">Manhwa / webtoon</option><option value="manga">Mangá (páginas)</option><option value="manhua">Manhua</option></select>
      <button class="btn" id="redetect">${icon('scissors')} Cortar de novo</button></div></div>`;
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
  $$('.sidetabs button', side).forEach(b => b.onclick = () => { S.sideMode = b.dataset.m; S.drawMode = false; renderSide(); });
}
function renderSceneView() {
  const box = $('#scv'); if (!box) return;
  const P = S.P; const i = P.scenes.findIndex(s => s.id === S.active); const s = P.scenes[i];
  if (!s) { box.innerHTML = '<div class="side-empty">Nenhuma cena.</div>'; return; }
  box.innerHTML = `<div class="scv-top"><span class="scv-pill"><i class="dot"></i>Cena ${i + 1} / ${P.scenes.length}</span><span class="scv-fx">${icon('layers', 'sm')} ${esc(FX_SHORT[s.effect || 'none'])}</span></div>
    <div class="scv-img"><img src="/files/${P.slug}/scenes/${s.id}.jpg?v=${s.img_v || ''}"></div>
    ${s.text ? `<div class="scv-text">${esc(s.text)}</div>` : ''}`;
  $('.scv-img img', box).ondblclick = () => { S.sideMode = 'strip'; renderSide(); };
}
function stepActive(d) {
  const sc = visibleScenes().map(r => r.s); if (!sc.length) return;
  let i = sc.findIndex(s => s.id === S.active); i = Math.max(0, Math.min(sc.length - 1, (i < 0 ? 0 : i + d)));
  setActive(sc[i].id, true);
}
document.addEventListener('keydown', e => {
  if (S.view !== 'project' || openModals.length || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); stepActive(1); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); stepActive(-1); }
});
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
    try { importToast(await api(`/api/projects/${S.P.slug}/pages`, { method: 'POST', body: fd })); } catch (err) { toast(err.message, 'bad'); }
    reloadProject();
  };
}
function importToast(r) {
  const sk = r.skipped ? ` ${r.skipped} ${r.skipped === 1 ? 'página de créditos ou repetida foi pulada' : 'páginas de créditos ou repetidas foram puladas'}.` : '';
  toast(r.added ? `${r.added} páginas importadas.${sk}` : 'Nenhuma imagem encontrada aí.', r.added ? 'ok' : 'bad');
}
async function importPaths(paths) {
  let r;
  try { r = await post(`/api/projects/${S.P.slug}/import_paths`, { paths }); } catch (e) { toast(e.message, 'bad'); return; }
  importToast(r);
  await reloadProject();
}
async function pickImages() {
  if (D) { const p = await D.pickImages(); if (p.length) importPaths(p); return; }
  const inp = html('<input type="file" multiple accept="image/*,.zip,.cbz,.pdf">');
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
        <div class="row2" style="margin-top:12px"><div class="field"><label>Duração do vídeo</label><select class="select" id="sDur"><option value="0">Automática</option>${[3, 5, 8, 10, 12, 15, 20].map(v => `<option value="${v}">Uns ${v} minutos</option>`).join('')}</select></div>
          <div class="field"><label>Tempo estimado agora</label><div class="estbox" id="sEst"></div></div></div>
        <div class="field"><label>Abertura e final</label><div class="chips" id="sXtra">${[['hook', 'Gancho no começo'], ['prev', '"Anteriormente" (resumo do capítulo anterior)'], ['end', 'Final pedindo inscrição']].map(([k, l]) => `<button class="chip ${(P.extras || {})[k] !== false ? 'on' : ''}" data-v="${k}">${icon('check', 'sm')} ${l}</button>`).join('')}</div>
          <div class="hint">São escritos junto com o roteiro e entram no vídeo antes da primeira cena e depois da última.</div></div>
        <div class="field" style="margin-top:12px"><label>Instruções extras <span class="faint" style="font-weight:500">(opcional)</span></label><textarea class="textarea" id="sGuid" rows="3" placeholder="Ex.: chame o protagonista de Jin-Woo, use um tom de suspense, termine com um gancho pro próximo capítulo.">${esc(P.guidance)}</textarea></div>
      </div>
      <div class="mbody" style="background:var(--surface-2)">
        <div class="section-t">Personagens da série</div>
        <p class="hint" style="margin:0 0 8px">Um por linha, no formato <b>Nome = quem é</b>. A IA usa sempre esses nomes, do jeito que estão escritos. Nomes novos que aparecerem no capítulo entram sozinhos aqui, e você pode corrigir.</p>
        <textarea class="textarea" id="sNames" rows="6" placeholder="Ex.:&#10;Sung Jinwoo = protagonista, caçador rank E&#10;Cha Hae-In = caçadora rank S">${esc(P.names || '')}</textarea>
        ${P.intro && (P.intro.hook || P.intro.prev || P.intro.end) ? `<div class="section-t" style="margin-top:14px">Abertura e final deste capítulo</div>
          ${[['hook', 'Gancho'], ['prev', 'Anteriormente'], ['end', 'Final']].map(([k, l]) => P.intro[k] && P.intro[k].text !== undefined ? `<div class="field" style="margin-bottom:8px"><label>${l} ${P.intro[k].audio ? '<span class="pill ok" style="height:18px">com voz</span>' : ''}</label><textarea class="textarea" rows="2" data-intro="${k}">${esc(P.intro[k].text || '')}</textarea></div>` : '').join('')}` : ''}
        <div class="section-t" style="margin-top:14px">Memória da série</div>
        <p class="hint" style="margin:0 0 10px">O que a IA já sabe: relações e história até aqui. Ela atualiza sozinha a cada capítulo, e você pode corrigir.</p>
        <textarea class="textarea" id="sMem" rows="7" placeholder="Vazia. Ela é preenchida depois do primeiro roteiro.">${esc(P.memory)}</textarea>
      </div></div>`,
    foot: `<div class="note">${icon(st.provider === 'ollama' ? 'cpu' : 'sparkles', 'sm')}${st.has_key ? esc(aiLabel(st)) : '<span style="color:var(--bad)">Falta conectar a chave da IA</span>'}</div>
      <div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="sGo">${icon('sparkles')} Gerar roteiro</button>`,
  });
  m.el.style.height = 'min(640px, 100%)';
  $('#sLang', m.el).value = lang;
  const xtra = { hook: true, prev: true, end: true, ...(P.extras || {}) };
  $$('#sXtra .chip', m.el).forEach(b => b.onclick = () => { xtra[b.dataset.v] = !xtra[b.dataset.v]; b.classList.toggle('on', xtra[b.dataset.v]); });
  $('#sDur', m.el).value = String(P.target_min || 0); if (!$('#sDur', m.el).value) $('#sDur', m.el).value = '0';
  const words = act.reduce((a, s) => a + (s.text || '').split(/\s+/).filter(Boolean).length, 0);
  const estSec = act.reduce((a, s) => a + (s.dur || (s.text ? (s.text.split(/\s+/).length / 2.4) : P.export.silent_dur)) + P.export.gap, 0);
  $('#sEst', m.el).innerHTML = words ? `<b>~${fmtClock(estSec)}</b> <span class="faint">(${words} palavras)</span>` : '<span class="faint">Sem roteiro ainda</span>';
  $$('[data-intro]', m.el).forEach(t => t.onchange = async () => { S.P = await put('/api/projects/' + P.slug, { intro: { [t.dataset.intro]: t.value } }); });
  $$('#sScope button', m.el).forEach(b => b.onclick = () => { scope = b.dataset.v; $$('#sScope button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $$('#sStyle .chip', m.el).forEach(b => b.onclick = () => { style = b.dataset.v; $$('#sStyle .chip', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#sGo', m.el).onclick = async () => {
    if (st.provider !== 'gemini' && !st.has_key) { m.close(); openSettings(); return; }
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
    const body = { ids: target, lang: $('#sLang', m.el).value, style, guidance: $('#sGuid', m.el).value, restructure: $('#sRestr', m.el).checked, memory: $('#sMem', m.el).value, names: $('#sNames', m.el).value, extras: xtra, target_min: +$('#sDur', m.el).value };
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
      ${P.target_min ? `<div class="check callout"><div class="grow"><b>Vídeo de uns ${P.target_min} minutos</b><span id="vFitMsg">Ajusta a velocidade da voz pro vídeo ficar perto desse tempo.</span></div><button class="btn sm" id="vFit" style="flex:none">${icon('clock', 'sm')} Ajustar velocidade</button></div>` : ''}
      <div class="toggle-row"><div><b>Voz no clima da cena</b><span>Fala mais devagar e grave nas cenas tensas e tristes, e com mais energia nas épicas. O clima vem do roteiro da IA.</span></div><label class="switch"><input type="checkbox" id="vMood" ${P.mood_voice !== false ? 'checked' : ''}><i></i></label></div>
      </div>`,
    foot: `<div class="note">${icon('info', 'sm')} Dica: recaps rendem melhor com velocidade +10% a +20%.</div><div class="grow"></div><button class="btn" data-close>Cancelar</button><button class="btn primary" id="vGo">${icon('mic')} Gerar narração</button>`,
  });
  $$('#vScope button', m.el).forEach(b => b.onclick = () => { scope = b.dataset.v; $$('#vScope button', m.el).forEach(x => x.classList.toggle('on', x === b)); });
  if ($('#vFit', m.el)) $('#vFit', m.el).onclick = () => {
    const all = P.scenes.filter(s => !s.skip);
    const words = all.reduce((a, s) => a + (s.text || '').split(/\s+/).filter(Boolean).length, 0) + ['hook', 'prev', 'end'].reduce((a, k) => a + (((P.intro || {})[k] || {}).text || '').split(/\s+/).filter(Boolean).length, 0);
    const silent = all.filter(s => !s.text).length * P.export.silent_dur + all.length * P.export.gap;
    const avail = P.target_min * 60 - silent;
    if (!words || avail <= 10) { toast('Escreva o roteiro primeiro.', 'bad'); return; }
    const base = 2.45;                                     // palavras por segundo na velocidade normal
    let rate = Math.round(((words / avail) / base - 1) * 100 / 5) * 5;
    rate = Math.max(-30, Math.min(50, rate));
    $('#vRate', m.el).value = rate; $('#rv', m.el).textContent = `${rate > 0 ? '+' : ''}${rate}%`;
    const got = words / (base * (1 + rate / 100)) + silent;
    $('#vFitMsg', m.el).textContent = `Velocidade ${rate > 0 ? '+' : ''}${rate}%: o vídeo fica com ~${fmtClock(got)}.${Math.abs(got - P.target_min * 60) > 60 ? ' Pra chegar mais perto, gere o roteiro de novo com essa duração.' : ''} Depois clique em Gerar narração (Refazer todas).`;
    scope = 'all'; $$('#vScope button', m.el).forEach(x => x.classList.toggle('on', x.dataset.v === 'all'));
  };
  const sel = $('#vVoice', m.el);
  try {
    const vs = await loadVoices(P.lang);
    const opt = v => `<option value="${esc(v.id)}">${esc(voiceName(v.id))} · ${v.gender === 'Male' ? 'masculina' : 'feminina'} · ${esc(v.locale)}</option>`;
    const nat = vs.filter(v => v.natural), rest = vs.filter(v => !v.natural);
    sel.innerHTML = (nat.length ? `<optgroup label="Mais naturais">${nat.map(opt).join('')}</optgroup>` : '') + `<optgroup label="Outras vozes">${rest.map(opt).join('')}</optgroup>`;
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
    const body = { voice, rate: +$('#vRate', m.el).value, pitch: +$('#vPitch', m.el).value, mood_voice: $('#vMood', m.el).checked, ids: scope === 'sel' ? ids : [], redo: scope !== 'missing' };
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

/* ============================================================ exportar para o CapCut */
async function openExport() {
  const P = S.P; if (!P || !P.scenes.length) return;
  stopAudio();
  const ex = { ...P.export };
  const scenes = P.scenes.filter(s => !s.skip);
  const noText = scenes.filter(s => !s.text).length, noVoice = scenes.filter(s => s.text && !s.audio).length;
  const total = scenes.reduce((a, s) => a + (s.dur || ex.silent_dur) + ex.gap, 0);
  let st = { found: true, running: false, dir: '' };
  try { st = await api('/api/capcut/status'); } catch (e) { }
  const m = modal({ onClose: () => window._musStop && window._musStop(), cls: 'wide', title: 'Exportar para o CapCut', sub: 'O projeto aparece pronto na tela inicial do CapCut, já editado.', ic: 'export',
    body: `<div class="mbody">
      <div class="capsum">
        <div class="capthumbs">${scenes.slice(0, 6).map(s => `<img src="/files/${P.slug}/scenes/${s.id}_t.jpg?v=${s.img_v || ''}">`).join('')}</div>
        <div class="capinfo"><b>${esc(P.name)}</b><span>${scenes.length} cenas · ~${fmtClock(total)} de vídeo</span>
          <span class="muted">Imagens com movimento, narração, legendas e música vão direto para a linha do tempo.</span></div>
      </div>
      ${!st.found ? `<div class="check callout warn">${icon('alert')}<div><b>Não achei o CapCut neste PC</b><span>Abra o CapCut uma vez ou escolha a pasta de projetos dele em Configurações.</span></div></div>` : ''}
      ${noText || noVoice ? `<div class="check callout warn">${icon('alert')}<div><b>${noText ? `${noText} cenas sem roteiro` : ''}${noText && noVoice ? ' e ' : ''}${noVoice ? `${noVoice} sem narração` : ''}</b><span>Elas entram sem fala, com ${String(ex.silent_dur).replace('.', ',')} s de duração.</span></div></div>` : ''}
      <div class="field"><label>Nome do projeto no CapCut</label><input class="input" id="eName" value="${esc(P.name)}"></div>
      <div class="section-t">Formato</div>
      <div class="aspects">${[['16:9', 'YouTube', 30, 17], ['9:16', 'Shorts', 17, 30], ['1:1', 'Quadrado', 24, 24], ['4:5', 'Feed', 22, 27]].map(([a, l, w, h]) => `<div class="asp ${ex.aspect === a ? 'on' : ''}" data-a="${a}"><div class="shape"><i style="width:${w}px;height:${h}px"></i></div><b>${a}</b><span>${l}</span></div>`).join('')}</div>
      <div class="row2"><div class="field"><label>Resolução</label><select class="select" id="eH"><option value="720">720p</option><option value="1080">1080p (Full HD)</option><option value="1440">1440p (2K)</option><option value="2160">4K</option></select></div>
        <div class="field"><label>Quadros por segundo</label><select class="select" id="eF"><option>24</option><option>30</option><option>60</option></select></div></div>
      <div class="row2"><div class="field"><label>Fundo atrás da imagem</label><div class="seg" id="eBg"><button data-v="blur">Desfocado</button><button data-v="black">Preto</button></div></div>
        <div class="field"><label>Pausa entre falas</label><select class="select" id="eGap"><option value="0">Nenhuma</option><option value="0.15">Curta</option><option value="0.25">Normal</option><option value="0.5">Longa</option></select></div></div>
      <div class="toggle-row"><div><b>Legendas</b><span>Coloca o texto da narração numa faixa de legenda, editável no CapCut</span></div><label class="switch"><input type="checkbox" id="eCap" ${ex.captions ? 'checked' : ''}><i></i></label></div>
      <div class="field ${ex.captions ? '' : 'hidden'}" id="capPosF"><div class="seg" id="ePos"><button data-v="bottom">Embaixo</button><button data-v="middle">No meio</button><button data-v="top">Em cima</button></div></div>
      <div class="section-t">Música e efeitos</div>
      <div class="field"><label>Música de fundo</label><div style="display:flex;gap:8px"><select class="select" id="eMusSel"></select><button class="btn icon" id="eMusPlay" title="Ouvir">${icon('play')}</button><button class="btn icon" id="eMusPick" title="Escolher um arquivo">${icon('folder')}</button></div>
        <div class="hint" id="eMusHint">Músicas do app são originais, sem direitos autorais. Pra ter mais opções, coloque músicas na <a href="#" class="link" id="eMusDir">pasta Músicas</a>. Músicas grátis e liberadas pra monetizar: <a href="#" class="link" id="eYtLib">Biblioteca de Áudio do YouTube</a>.</div></div>
      <div class="field ${ex.music ? '' : 'hidden'}" id="musVolF"><label>Volume da música <b id="mv" style="color:var(--text)">${Math.round(ex.music_vol * 100)}%</b></label><input type="range" id="eMusVol" min="2" max="40" value="${Math.round(ex.music_vol * 100)}"></div>
      <div class="field"><label>Som de transição ("whoosh") nas trocas de cena</label><div class="seg" id="eSfx"><button data-v="nenhum">Nenhum</button><button data-v="algumas">A cada 3 cenas</button><button data-v="todas">Em todas</button></div>
        <div class="hint">Também coloca um som de impacto no começo do vídeo. Tudo fica numa faixa "Efeitos" no CapCut, dá pra apagar ou mover.</div></div>
      <div class="toggle-row"><div><b>Tremor e impacto nas cenas fortes</b><span>Nas cenas que a IA marcou como golpe, explosão ou revelação, a imagem treme e entra um som de impacto.</span></div><label class="switch"><input type="checkbox" id="eShake" ${ex.shake !== false ? 'checked' : ''}><i></i></label></div>
      <div id="expArea"></div></div>`,
    foot: `<button class="btn" id="xShort" title="Pega o momento mais forte do capítulo e monta um vídeo vertical de até 1 minuto">${icon('film')} Criar Short</button><div class="grow"></div><button class="btn" data-close>Fechar</button><button class="btn primary" id="xGo">${icon('export')} Enviar para o CapCut</button>`,
  });
  const el = m.el;
  $('#eH', el).value = String(ex.height); if (!$('#eH', el).value) $('#eH', el).value = '1080';
  $('#eF', el).value = String(ex.fps); if (!$('#eF', el).value) $('#eF', el).value = '30';
  $('#eGap', el).value = String(ex.gap); if (!$('#eGap', el).value) $('#eGap', el).value = '0.25';
  if (ex.caption_pos === 'center') ex.caption_pos = 'middle';
  const segSet = (id, v) => $$(`#${id} button`, el).forEach(b => b.classList.toggle('on', b.dataset.v === v));
  segSet('eBg', ex.background); segSet('ePos', ex.caption_pos || 'bottom');
  $$('.asp', el).forEach(a => a.onclick = () => { ex.aspect = a.dataset.a; $$('.asp', el).forEach(x => x.classList.toggle('on', x === a)); });
  $('#eH', el).onchange = e => { ex.height = +e.target.value; };
  $('#eF', el).onchange = e => { ex.fps = +e.target.value; };
  $('#eGap', el).onchange = e => { ex.gap = +e.target.value; };
  $$('#eBg button', el).forEach(b => b.onclick = () => { ex.background = b.dataset.v; segSet('eBg', ex.background); });
  $('#eCap', el).onchange = e => { ex.captions = e.target.checked; $('#capPosF', el).classList.toggle('hidden', !ex.captions); };
  $$('#ePos button', el).forEach(b => b.onclick = () => { ex.caption_pos = b.dataset.v; segSet('ePos', ex.caption_pos); });
  const mus = await api('/api/music').catch(() => ({ builtin: [], files: [], folder: '' }));
  const fillMus = () => {
    const custom = ex.music && !ex.music.startsWith('builtin:') && ex.music !== 'pasta';
    $('#eMusSel', el).innerHTML = `<option value="">Sem música</option>
      <optgroup label="Músicas do app">${mus.builtin.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</optgroup>
      <optgroup label="Minhas músicas"><option value="pasta">Uma da pasta Músicas, sorteada (${mus.files.length})</option>${custom ? `<option value="${esc(ex.music)}">${esc(ex.music.split(/[\\/]/).pop())}</option>` : ''}</optgroup>`;
    $('#eMusSel', el).value = ex.music || '';
    $('#musVolF', el).classList.toggle('hidden', !ex.music);
    $('#eMusPlay', el).disabled = !(ex.music || '').startsWith('builtin:');
  };
  fillMus();
  let player = null;
  const stopPlay = () => { if (player) { player.pause(); player = null; $('#eMusPlay', el).innerHTML = icon('play'); } };
  $('#eMusSel', el).onchange = e => { stopPlay(); ex.music = e.target.value; if (ex.music === 'pasta' && !mus.files.length) toast('A pasta Músicas está vazia. Coloque músicas lá primeiro.', 'bad'); fillMus(); };
  $('#eMusPlay', el).onclick = () => {
    if (player) { stopPlay(); return; }
    player = new Audio('/api/music/preview?id=' + encodeURIComponent(ex.music)); player.volume = 0.6; player.play();
    player.onended = stopPlay; $('#eMusPlay', el).innerHTML = icon('x');
  };
  window._musStop = stopPlay;
  $('#eMusPick', el).onclick = async () => { if (!D) { toast('Disponível no app instalado.'); return; } const p = await D.pickAudio(); if (p.length) { ex.music = p[0]; fillMus(); } };
  $('#eMusDir', el).onclick = e => { e.preventDefault(); D ? D.openPath(mus.folder) : toast(mus.folder); };
  $('#eYtLib', el).onclick = e => { e.preventDefault(); const u = 'https://studio.youtube.com/channel/UC/music'; D ? D.openExternal(u) : window.open(u); };
  ex.sfx = ex.sfx || 'algumas';
  $('#eShake', el).onchange = e => { ex.shake = e.target.checked; };
  segSet('eSfx', ex.sfx);
  $$('#eSfx button', el).forEach(b => b.onclick = () => {
    ex.sfx = b.dataset.v; segSet('eSfx', ex.sfx);
    if (ex.sfx !== 'nenhum') { const a = new Audio('/api/music/preview?id=sfx:whoosh1'); a.volume = 0.5; a.play().catch(() => { }); }
  });
  $('#eMusVol', el).oninput = e => $('#mv', el).textContent = e.target.value + '%';
  $('#eMusVol', el).onchange = e => { ex.music_vol = +e.target.value / 100; };
  const area = $('#expArea', el), go = $('#xGo', el);
  $('#xShort', el).onclick = async () => {
    const narrated = scenes.filter(s => s.text && s.audio).length;
    if (narrated < 3) { toast('Narre o capítulo primeiro: o Short usa as falas e a voz que já estão prontas.', 'bad'); return; }
    S.P.export = ex; await put('/api/projects/' + P.slug, { export: ex });
    $('#xShort', el).disabled = true;
    const r = await runJob(`/api/projects/${P.slug}/short`, {}, { label: 'Criando o Short...' });
    $('#xShort', el).disabled = false;
    if (!r) return;
    area.innerHTML = `<div class="exp-done"><b>${icon('check')} Short "${esc(r.name)}" criado no CapCut</b>
      <span class="hint">${r.scenes} cenas, ~${Math.round(r.duration)} s. Começa com: "${esc(r.hook)}" e termina com: "${esc(r.cta)}"</span></div>`;
  };
  go.onclick = async () => {
    go.disabled = true;
    area.innerHTML = `<div class="exp-progress"><div style="display:flex;align-items:center;gap:8px"><div class="spin"></div><b id="xMsg">Preparando...</b></div><div class="bar"><i id="xBar" style="width:0%"></i></div></div>`;
    const onJob = () => { if (!S.job) return; $('#xMsg', area) && ($('#xMsg', area).textContent = S.job.message); $('#xBar', area) && ($('#xBar', area).style.width = Math.round(S.job.progress * 100) + '%'); };
    document.addEventListener('jobchange', onJob);
    const r = await runJob(`/api/projects/${P.slug}/capcut`, { export: ex, name: $('#eName', el).value }, { label: 'Enviando para o CapCut...' });
    document.removeEventListener('jobchange', onJob);
    go.disabled = false;
    if (!r) { area.innerHTML = ''; return; }
    S.P.export = ex;
    area.innerHTML = `<div class="exp-done"><b>${icon('check')} Pronto! Projeto "${esc(r.name)}" criado no CapCut</b>
      <span class="hint">${st.running ? 'O CapCut está aberto: se o projeto não aparecer na lista, feche e abra o CapCut de novo.' : 'Abra o CapCut: ele está na tela inicial, em Projetos.'}</span>
      <div class="row2" style="margin-top:10px"><button class="btn block" id="xShow">${icon('folder')} Ver arquivos</button></div></div>`;
    $('#xShow', area).onclick = () => D && D.openPath(r.folder);
    area.scrollIntoView({ block: 'end', behavior: 'smooth' });
    toast(`Projeto "${r.name}" enviado para o CapCut.`, 'ok');
  };
}

/* ============================================================ YouTube: thumbnail, títulos e descrição */
const COLOR_HEX = { amarelo: '#ffd600', vermelho: '#ff2e2e', ciano: '#00dcff', roxo: '#be5aff', verde: '#3cff78', laranja: '#ff8c00' };
async function youtubeDialog() {
  const P = S.P;
  const st = S.settings;
  let data = await api(`/api/projects/${P.slug}/promo`);
  let pr = data.promo;
  let ti = pr ? (pr.thumb || 0) : 0;
  let pickFor = 0;   // 0 = cena principal, 1 = segunda cena (estilo "Antes x depois")
  const m = modal({ title: 'YouTube: thumbnail, título e descrição', sub: 'Tudo criado a partir do mesmo gancho do capítulo, pra combinar entre si', ic: 'image', cls: 'xwide', body: html('<div class="mbody" id="ytBody"></div>'), foot: '<div id="ytFoot" style="display:contents"></div>' });
  m.el.style.height = 'min(860px, 100%)';
  const body = $('#ytBody', m.el), foot = $('#ytFoot', m.el);
  body.style.flex = '1'; body.style.padding = '0'; body.style.display = 'flex'; body.style.minHeight = '0';

  const generate = async () => {
    if (st.provider === 'gemini' && !st.has_key) { m.close(); openSettings(true); return; }
    const extra = $('#ytExtra', m.el) ? $('#ytExtra', m.el).value : '';
    const query = $('#ytQuery', m.el) ? $('#ytQuery', m.el).value.trim() : (pr && pr.query) || '';
    body.innerHTML = `<div class="yt-empty"><div class="spin"></div><b id="ytMsg">Começando...</b><div class="bar" style="width:320px"><i id="ytBar" style="width:0%"></i></div></div>`;
    foot.innerHTML = '';
    const onJob = () => { if (!S.job) return; const a = $('#ytMsg', m.el), b = $('#ytBar', m.el); a && (a.textContent = S.job.message); b && (b.style.width = Math.round(S.job.progress * 100) + '%'); };
    document.addEventListener('jobchange', onJob);
    const r = await runJob(`/api/projects/${P.slug}/promo`, { extra, query }, { label: 'Criando o pacote do YouTube...' });
    document.removeEventListener('jobchange', onJob);
    data = await api(`/api/projects/${P.slug}/promo`); pr = data.promo; ti = pr ? (pr.thumb || 0) : 0;
    if (!r && !pr) { renderEmpty(); return; }
    render();
    if (r) toast('Pacote do YouTube pronto. Edite o que quiser e salve.', 'ok');
  };

  const renderEmpty = () => {
    body.innerHTML = `<div class="yt-empty">
      <div class="yt-hero">${icon('sparkles', 'lg')}</div>
      <h3>Thumbnail, títulos e descrição em um clique</h3>
      <p class="hint" style="max-width:520px;text-align:center">A IA lê o capítulo, acha o momento mais chamativo e cria 3 thumbnails, 5 títulos, a descrição e as hashtags, tudo em volta da mesma ideia.</p>
      <div class="field" style="width:min(560px,100%);margin-top:8px"><label>Instruções extras <span class="faint" style="font-weight:500">(opcional)</span></label>
        <textarea class="textarea" id="ytExtra" rows="3" placeholder="Ex.: o nome do protagonista é Sung Jin-Woo; foque no momento em que ele derrota o chefe; nome do canal: Manhwa Brasil."></textarea></div>
      <div class="field" style="width:min(560px,100%)"><label>Nome do manhwa <span class="faint" style="font-weight:500">(pra buscar capas e artes oficiais na internet)</span></label>
        <input class="input" id="ytQuery" value="${esc(P.series || '')}" placeholder="Ex.: Solo Leveling">
        <div class="hint">Com o nome certo (de preferência em inglês), a thumbnail usa as artes oficiais e fica muito melhor. Sem o nome, ela usa os quadros do capítulo.</div></div>
    </div>`;
    foot.innerHTML = `<div class="grow"></div><button class="btn" data-close>Fechar</button><button class="btn primary" id="ytGo">${icon('sparkles')} Criar com IA</button>`;
    $('[data-close]', foot).onclick = m.close;
    $('#ytGo', m.el).onclick = generate;
  };

  const saveField = async (patch) => { try { pr = (await put(`/api/projects/${P.slug}/promo`, patch)).promo; } catch (e) { toast(e.message, 'bad'); } };
  let tmr = null;
  const saveSoon = (patch) => { clearTimeout(tmr); tmr = setTimeout(() => saveField(patch()), 500); };
  const copy = async (txt, what) => { try { await navigator.clipboard.writeText(txt); toast(`${what} copiado.`, 'ok'); } catch { toast('Não consegui copiar.', 'bad'); } };
  const fullDesc = () => `${$('#ytDesc', m.el).value.trim()}\n\n${$('#ytTags', m.el).value.trim()}`.trim();

  const rerender = async (patch) => {
    const big = $('#ytBig', m.el); big && big.classList.add('busy');
    try { pr = (await post(`/api/projects/${P.slug}/promo/thumb`, { i: ti, ...patch })).promo; } catch (e) { toast(e.message, 'bad'); }
    renderThumbSide();
  };

  const renderThumbSide = () => {
    const t = pr.thumbs[ti];
    const sceneUrl = id => id.startsWith('web_') ? `/files/${P.slug}/youtube/web/${id}_t.jpg` : `/files/${P.slug}/scenes/${id}_t.jpg`;
    const slots = { versus: ['Esquerda', 'Direita'], dupla: ['Esquerda', 'Direita'], trio: ['Meio', 'Esquerda', 'Direita'] }[t.style] || ['Cena'];
    if (pickFor >= slots.length) pickFor = 0;
    const fieldsFor = t => t.style === 'versus'
      ? `<div class="row2" style="margin-top:14px"><div class="field"><label>Texto da esquerda <span class="faint" style="font-weight:500">(amarelo)</span></label><input class="input" id="ytL" value="${esc((t.pair || [])[0] || '')}" maxlength="18"></div>
         <div class="field"><label>Texto da direita <span class="faint" style="font-weight:500">(vermelho)</span></label><input class="input" id="ytR" value="${esc((t.pair || [])[1] || '')}" maxlength="18"></div></div>`
      : t.style === 'heroi'
      ? `<div class="row2" style="margin-top:14px"><div class="field"><label>Texto com a seta</label><input class="input" id="ytText" value="${esc(t.text)}" maxlength="28"></div>
         <div class="field"><label>Selo <span class="faint" style="font-weight:500">(opcional, ex.: PARTE 2)</span></label><input class="input" id="ytTag" value="${esc(t.tag || '')}" maxlength="16"></div></div>`
      : `<div class="row2" style="margin-top:14px"><div class="field"><label>Texto da thumbnail</label><input class="input" id="ytText" value="${esc(t.text)}" maxlength="60"></div>
         <div class="field"><label>Palavra em destaque</label><input class="input" id="ytHl" value="${esc(t.hl)}" maxlength="20"></div></div>`;
    const pool = [...new Set([...(pr.web || []), ...(pr.ranked || []), ...P.scenes.filter(s => !s.skip).map(s => s.id)])].filter(id => id.startsWith('web_') || P.scenes.some(s => s.id === id));
    $('#ytLeft', m.el).innerHTML = `
      <div class="yt-big" id="ytBig"><img src="${t.url}" alt=""></div>
      <div class="yt-vars">${pr.thumbs.map((x, i) => `<button class="yt-var ${i === ti ? 'on' : ''}" data-i="${i}"><img src="${x.url}" alt=""><span>${i === pr.thumb ? icon('check', 'sm') + ' Escolhida' : 'Opção ' + (i + 1)}</span></button>`).join('')}</div>
      ${fieldsFor(t)}
      <div class="field"><label>Estilo</label><div class="seg" id="ytStyle">${Object.entries(data.styles).map(([k, v]) => `<button data-v="${k}" class="${t.style === k ? 'on' : ''}">${esc(v)}</button>`).join('')}</div></div>
      <div class="field"><label>Cor de destaque</label><div class="yt-colors">${data.colors.map(c => `<button class="yt-col ${t.color === c ? 'on' : ''}" data-v="${c}" title="${c}" style="background:${COLOR_HEX[c] || '#fff'}"></button>`).join('')}</div></div>
      <div class="field"><label style="display:flex;gap:8px;align-items:center">Cena da thumbnail
        ${slots.length > 1 ? `<span class="seg" id="ytPickFor" style="width:auto;margin-left:auto">${slots.map((n, k) => `<button data-v="${k}" class="${pickFor === k ? 'on' : ''}">${n}</button>`).join('')}</span>` : '<span class="faint" style="font-weight:500">as mais chamativas primeiro</span>'}</label>
        <div class="yt-scenes">${pool.map(id => `<button class="yt-sc ${t.scenes[pickFor] === id ? 'on' : ''} ${t.scenes.includes(id) ? 'used' : ''} ${id.startsWith('web_') ? 'web' : ''}" data-id="${id}"><img loading="lazy" src="${sceneUrl(id)}" alt=""></button>`).join('')}</div></div>
      <div class="field"><label>Artes prontas da internet <span class="faint" style="font-weight:500">(capas e artes oficiais do manhwa)</span></label>
        <div class="keybox"><input class="input" id="ytQ" value="${esc(pr.query || P.series || '')}" placeholder="Nome do manhwa, ex.: Solo Leveling"><button class="btn" id="ytQGo" style="flex:none">${icon('search')} Buscar</button></div>
        <div class="yt-web" id="ytWeb"></div></div>`;
    $$('.yt-var', m.el).forEach(b => b.onclick = () => { ti = +b.dataset.i; pickFor = 0; pr.thumb = ti; renderThumbSide(); saveField({ thumb: ti }).then(renderThumbSide); });
    const on = (sel, fn) => { const e = $(sel, m.el); if (e) e.onchange = fn; };
    on('#ytText', e => rerender({ text: t.style === 'versus' ? t.text : e.target.value }));
    on('#ytHl', e => rerender({ hl: e.target.value.toUpperCase() }));
    on('#ytTag', e => rerender({ tag: e.target.value }));
    on('#ytL', e => rerender({ pair: [e.target.value, (t.pair || [])[1] || ''] }));
    on('#ytR', e => rerender({ pair: [(t.pair || [])[0] || '', e.target.value] }));
    $$('#ytStyle button', m.el).forEach(b => b.onclick = () => { pickFor = 0; rerender({ style: b.dataset.v }); });
    $$('.yt-col', m.el).forEach(b => b.onclick = () => rerender({ color: b.dataset.v }));
    $$('#ytPickFor button', m.el).forEach(b => b.onclick = () => { pickFor = +b.dataset.v; renderThumbSide(); });
    const searchWeb = async () => {
      const q = $('#ytQ', m.el).value.trim(); if (!q) return;
      const box = $('#ytWeb', m.el); box.innerHTML = '<div class="hint" style="display:flex;gap:8px;align-items:center"><div class="spin"></div> Buscando...</div>';
      try {
        const r = await api(`/api/projects/${P.slug}/promo/web?q=${encodeURIComponent(q)}`);
        box.innerHTML = r.results.map(x => `<button class="yt-wr" data-url="${esc(x.url)}" title="${esc(x.title + ' · ' + x.kind + ' · ' + x.source)}"><img loading="lazy" src="/api/webthumb?u=${encodeURIComponent(x.thumb)}" alt=""><span>${esc(x.kind)}</span></button>`).join('');
        $$('.yt-wr', box).forEach(b => b.onclick = async () => {
          b.classList.add('busy');
          try {
            const res = await post(`/api/projects/${P.slug}/promo/web`, { url: b.dataset.url, q });
            pr = res.promo;
            const sc = [...pr.thumbs[ti].scenes]; while (sc.length < pickFor) sc.push(res.id); sc[pickFor] = res.id;
            rerender({ scenes: sc.slice(0, 3) });
          } catch (e) { toast(e.message, 'bad'); b.classList.remove('busy'); }
        });
      } catch (e) { box.innerHTML = `<div class="hint">${esc(e.message)}</div>`; }
    };
    $('#ytQGo', m.el).onclick = searchWeb;
    $('#ytQ', m.el).onkeydown = e => { if (e.key === 'Enter') searchWeb(); };
    $$('.yt-sc', m.el).forEach(b => b.onclick = () => {
      const sc = [...t.scenes];
      while (sc.length < pickFor) sc.push(b.dataset.id);
      sc[pickFor] = b.dataset.id;
      rerender({ scenes: sc.slice(0, 3) });
    });
  };

  const render = () => {
    body.innerHTML = `<div class="yt-grid"><div class="mbody" id="ytLeft"></div>
      <div class="mbody yt-right">
        ${pr.hook ? `<div class="yt-hook">${icon('sparkles', 'sm')}<div><b>Gancho do vídeo</b><span>${esc(pr.hook)}</span></div></div>` : ''}
        <div class="section-t" style="display:flex;align-items:center">Títulos<span class="grow"></span><span class="faint" style="font-weight:500;font-size:12px">clique pra escolher</span></div>
        <div class="yt-titles">${pr.titles.map((t, i) => `<div class="yt-title ${i === pr.title ? 'on' : ''}" data-i="${i}"><span class="yt-radio"></span><textarea rows="2" maxlength="100">${esc(t)}</textarea><small>${t.length}/100</small><button class="btn ghost icon sm" title="Copiar">${icon('copy', 'sm')}</button></div>`).join('')}</div>
        <div class="field" style="margin-top:14px"><label style="display:flex;align-items:center">Descrição<span class="grow"></span><button class="btn ghost sm" id="ytCopyDesc">${icon('copy', 'sm')} Copiar com hashtags</button></label>
          <textarea class="textarea" id="ytDesc" rows="9">${esc(pr.description)}</textarea></div>
        <div class="field"><label>Hashtags</label><textarea class="textarea" id="ytTags" rows="2">${esc((pr.hashtags || []).join(' '))}</textarea></div>
        <div class="field"><label style="display:flex;align-items:center">Tags do YouTube<span class="grow"></span><button class="btn ghost sm" id="ytCopyTags">${icon('copy', 'sm')} Copiar</button></label>
          <textarea class="textarea" id="ytKw" rows="2">${esc((pr.tags || []).join(', '))}</textarea></div>
      </div></div>`;
    foot.innerHTML = `<button class="btn" id="ytAgain">${icon('refresh')} Criar de novo</button><div class="grow"></div><button class="btn" data-close>Fechar</button><button class="btn primary" id="ytSave">${icon('folder')} Salvar thumbnail e textos</button>`;
    renderThumbSide();
    const titlesNow = () => $$('.yt-title textarea', m.el).map(x => x.value.trim());
    $$('.yt-title', m.el).forEach(row => {
      const i = +row.dataset.i, ta = $('textarea', row);
      row.onclick = e => { if (e.target.closest('button') || e.target === ta) return; pr.title = i; $$('.yt-title', m.el).forEach(r => r.classList.toggle('on', r === row)); saveField({ title: i }); };
      ta.onfocus = () => { if (pr.title !== i) { pr.title = i; $$('.yt-title', m.el).forEach(r => r.classList.toggle('on', r === row)); saveField({ title: i }); } };
      ta.oninput = () => { $('small', row).textContent = `${ta.value.length}/100`; saveSoon(() => ({ titles: titlesNow() })); };
      $('button', row).onclick = () => copy(ta.value.trim(), 'Título');
    });
    $('#ytDesc', m.el).oninput = () => saveSoon(() => ({ description: $('#ytDesc', m.el).value }));
    $('#ytTags', m.el).oninput = () => saveSoon(() => ({ hashtags: $('#ytTags', m.el).value.split(/\s+/).filter(Boolean) }));
    $('#ytKw', m.el).oninput = () => saveSoon(() => ({ tags: $('#ytKw', m.el).value.split(',').map(x => x.trim()).filter(Boolean) }));
    $('#ytCopyDesc', m.el).onclick = () => copy(fullDesc(), 'Descrição');
    $('#ytCopyTags', m.el).onclick = () => copy($('#ytKw', m.el).value.trim(), 'Tags');
    $('[data-close]', foot).onclick = m.close;
    $('#ytAgain', m.el).onclick = async () => {
      if (!(await confirmBox('Criar de novo?', 'A IA vai criar novas thumbnails, títulos e descrição. O que você editou aqui será substituído.', 'Criar de novo'))) return;
      renderEmpty();
    };
    $('#ytSave', m.el).onclick = async () => {
      clearTimeout(tmr);
      await saveField({ titles: titlesNow(), description: $('#ytDesc', m.el).value, hashtags: $('#ytTags', m.el).value.split(/\s+/).filter(Boolean), tags: $('#ytKw', m.el).value.split(',').map(x => x.trim()).filter(Boolean), thumb: ti, title: pr.title });
      try {
        const r = await post(`/api/projects/${P.slug}/promo/save`, {});
        renderThumbSide();
        toast('Salvo: thumbnail.jpg e "titulo e descricao.txt".', 'ok', D ? { label: 'Abrir pasta', fn: () => D.openPath(r.folder) } : null);
        D && D.openPath(r.folder);
      } catch (e) { toast(e.message, 'bad'); }
    };
  };

  if (pr) render(); else renderEmpty();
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
const AI_LIST = [
  { id: 'gemini', name: 'Google Gemini', tag: 'Grátis · online', vision: true },
  { id: 'ollama', name: 'IA no seu PC', tag: 'Ollama · grátis · offline', vision: true },
  { id: 'openai', name: 'ChatGPT', tag: 'OpenAI · pago', vision: true, paid: true, key_url: 'https://platform.openai.com/api-keys', hint: 'A chave começa com sk-' },
  { id: 'anthropic', name: 'Claude', tag: 'Anthropic · pago', vision: true, paid: true, key_url: 'https://console.anthropic.com/settings/keys', hint: 'A chave começa com sk-ant-' },
  { id: 'deepseek', name: 'DeepSeek', tag: 'Pago · bem barato · só texto', vision: false, paid: true, key_url: 'https://platform.deepseek.com/api_keys', hint: 'A chave começa com sk-' },
  { id: 'groq', name: 'Groq', tag: 'Tem plano grátis · rápido', vision: true, paid: true, key_url: 'https://console.groq.com/keys', hint: 'A chave começa com gsk_' },
  { id: 'openrouter', name: 'OpenRouter', tag: 'Uma chave pra várias IAs', vision: true, paid: true, key_url: 'https://openrouter.ai/keys', hint: 'A chave começa com sk-or-' },
];
const aiConnected = (s, id) => id === 'ollama' || !!(s[id + '_key'] || '').trim();
const aiLabel = st => {
  const p = AI_LIST.find(x => x.id === st.provider) || AI_LIST[0];
  const model = st.provider === 'ollama' ? st.ollama_model : (st[st.provider + '_model'] || 'auto');
  return `${p.name} · ${model === 'auto' ? 'automático' : model}`;
};
async function openSettings(focusKey) {
  const s = await api('/api/settings');
  let provider = s.provider;
  const m = modal({
    title: 'Configurações', ic: 'sliders',
    body: `<div class="mbody">
      <div class="section-t">Aparência</div>
      <div class="themes" id="themes">${THEMES.map(([id, name, bg, ac]) => `<div class="theme ${document.documentElement.dataset.theme === id ? 'on' : ''}" data-t="${id}"><div class="sw" style="background:${id.startsWith('dark') ? '#0D0F14' : '#F5F6F8'}"><i style="background:${id.startsWith('dark') ? '#fff' : '#1B2130'}"></i><em style="background:${ac}"></em><b style="background:${ac}"></b></div><span>${name}</span></div>`).join('')}</div>
      <div class="section-t" style="margin-top:22px">IA que escreve o roteiro</div>
      <div class="provider p3" id="prov">${AI_LIST.map(p => `<div class="prov" data-v="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.tag)}</span><i class="dot ${aiConnected(s, p.id) ? 'ok' : ''}"></i></div>`).join('')}</div>
      <div class="field"><label>IA que lê os quadros <span class="faint" style="font-weight:500">(precisa enxergar imagem)</span></label>
        <select class="select" id="rdSel"><option value="">A mesma do roteiro</option>${AI_LIST.filter(p => p.vision).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
        <div class="hint" id="rdHint">Dica: use o Gemini grátis pra ler e uma IA paga (ou a mesma) pra escrever.</div></div>
      <div id="pGem" class="aipanel">
        <div class="field"><label>Chave da API do Gemini</label><div class="keybox"><input class="input" id="kKey" type="password" value="${esc(s.gemini_key)}" placeholder="Cole aqui a chave (começa com AIza...)"><button class="btn" id="kTest" style="flex:none">Testar</button></div>
          <div class="testmsg" id="kMsg"></div>
          <div class="hint">Não tem? <a href="#" id="kGet" class="link">Criar chave grátis no Google AI Studio</a> → entre com sua conta Google → "Create API key" → copie e cole aqui.</div></div>
        <div class="field"><label>Modelo</label><input class="input" id="kModel" list="gm" value="${esc(s.gemini_model)}"><datalist id="gm"></datalist><div class="hint">Deixe "auto" pro app escolher sozinho o melhor Flash disponível.</div></div>
      </div>
      <div id="pPaid" class="aipanel hidden">
        <div class="field"><label id="pdLbl">Chave da API</label><div class="keybox"><input class="input" id="pdKey" type="password" placeholder=""><button class="btn" id="pdTest" style="flex:none">Testar</button></div>
          <div class="testmsg" id="pdMsg"></div>
          <div class="hint"><a href="#" id="pdGet" class="link">Criar chave no site</a> · <span id="pdHint"></span> · Essa IA é paga por uso: o site cobra direto de você.</div></div>
        <div class="field"><label>Modelo</label><input class="input" id="pdModel" list="pdm" value="auto"><datalist id="pdm"></datalist><div class="hint">Deixe "auto" pro app escolher um modelo bom e barato. Clique em Testar pra ver a lista.</div></div>
      </div>
      <div id="pOll" class="aipanel hidden">
        <div class="row2"><div class="field"><label>Endereço do Ollama</label><input class="input" id="oUrl" value="${esc(s.ollama_url)}"></div>
        <div class="field"><label>Modelo em uso</label><input class="input" id="oModel" list="om" value="${esc(s.ollama_model)}"><datalist id="om"></datalist></div></div>
        <div class="testmsg" id="oMsg"></div>
        <div class="section-t" style="margin-top:6px;display:flex;align-items:center">IAs no seu PC<span class="grow"></span><button class="btn ghost sm" id="oTest">${icon('refresh', 'sm')} Atualizar</button></div>
        <div class="hint" style="margin-bottom:8px">Rodam sem internet e sem pagar nada. Precisa do app <a href="#" id="oGet" class="link">Ollama</a> instalado e aberto. Se o PC tem 8 GB de RAM, use os marcados em verde.</div>
        <div id="oCat" class="lmlist"><div class="hint">Carregando...</div></div>
      </div>
      <div class="section-t" style="margin-top:22px">CapCut</div>
      <div class="field"><label>Pasta de projetos do CapCut</label><div class="keybox"><input class="input" id="sCap" value="${esc(s.capcut_dir || '')}" placeholder="Automático"><button class="btn" id="sCapOpen" style="flex:none">${icon('folder')} Abrir</button></div>
        <div class="hint" id="sCapMsg">Deixe em branco pra usar a pasta padrão. Só mude se você trocou o local dos rascunhos no CapCut (Configurações › Local do rascunho).</div></div>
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
  api('/api/capcut/status').then(c => { $('#sCap', el).placeholder = c.dir; if (!c.found) $('#sCapMsg', el).innerHTML = `<b style="color:var(--warn,#d97706)">Não achei essa pasta.</b> Abra o CapCut uma vez ou cole aqui o local dos rascunhos.`; }).catch(() => { });
  $('#sCapOpen', el).onclick = async () => { const c = await api('/api/capcut/status'); D && D.openPath($('#sCap', el).value.trim() || c.dir); };
  $$('.theme', el).forEach(t => t.onclick = () => { applyTheme(t.dataset.t); $$('.theme', el).forEach(x => x.classList.toggle('on', x === t)); });
  const keys = {}; AI_LIST.forEach(p => { if (p.paid) keys[p.id] = { key: s[p.id + '_key'] || '', model: s[p.id + '_model'] || 'auto' }; });
  let shown = provider;
  const storePaid = () => { if (keys[shown]) { keys[shown].key = $('#pdKey', el).value.trim(); keys[shown].model = $('#pdModel', el).value.trim() || 'auto'; } };
  const setProv = v => {
    storePaid();
    provider = v; shown = v;
    const info = AI_LIST.find(p => p.id === v);
    $$('.prov', el).forEach(p => p.classList.toggle('on', p.dataset.v === v));
    $('#pGem', el).classList.toggle('hidden', v !== 'gemini'); $('#pOll', el).classList.toggle('hidden', v !== 'ollama'); $('#pPaid', el).classList.toggle('hidden', !info.paid);
    if (info.paid) {
      $('#pdLbl', el).textContent = 'Chave da API · ' + info.name; $('#pdHint', el).textContent = info.hint || '';
      $('#pdKey', el).value = keys[v].key; $('#pdModel', el).value = keys[v].model; $('#pdMsg', el).className = 'testmsg'; $('#pdMsg', el).innerHTML = ''; $('#pdm', el).innerHTML = '';
    }
    if (v === 'ollama') loadCatalog();
    const rd = $('#rdSel', el).value;
    $('#rdHint', el).innerHTML = !info.vision && !rd ? `<b style="color:var(--warn,#d97706)">A ${esc(info.name)} não enxerga imagens.</b> Escolha acima qual IA vai ler os quadros (o Gemini grátis é o mais indicado).` : 'Dica: use o Gemini grátis pra ler e uma IA paga (ou a mesma) pra escrever.';
  };
  $('#rdSel', el).value = s.reader || '';
  $('#rdSel', el).onchange = () => setProv(provider);
  setProv(provider);
  $$('.prov', el).forEach(p => p.onclick = () => setProv(p.dataset.v));
  const openUrl = u => D ? D.openExternal(u) : window.open(u);
  $('#kGet', el).onclick = e => { e.preventDefault(); openUrl('https://aistudio.google.com/apikey'); };
  $('#pdGet', el).onclick = e => { e.preventDefault(); openUrl(AI_LIST.find(p => p.id === shown).key_url); };
  $('#oGet', el).onclick = e => { e.preventDefault(); openUrl('https://ollama.com/download'); };
  $('#sOpen', el).onclick = () => D && D.openPath(s.data_dir);
  const showMsg = (sel, r) => { const msg = $(sel, el); msg.className = 'testmsg ' + (r.ok ? 'ok' : 'bad'); msg.innerHTML = `${icon(r.ok ? 'check' : 'alert', 'sm')} ${esc(r.message)}`; };
  const testing = sel => { const msg = $(sel, el); msg.className = 'testmsg'; msg.innerHTML = '<div class="spin"></div> Testando...'; };
  $('#kTest', el).onclick = async () => {
    testing('#kMsg');
    const r = await post('/api/settings/test', { provider: 'gemini', gemini_key: $('#kKey', el).value.trim() });
    showMsg('#kMsg', r); if (r.models) $('#gm', el).innerHTML = r.models.map(x => `<option value="${esc(x)}">`).join('');
  };
  $('#pdTest', el).onclick = async () => {
    storePaid(); testing('#pdMsg');
    const r = await post('/api/settings/test', { provider: shown, [shown + '_key']: keys[shown].key });
    showMsg('#pdMsg', r); if (r.models) $('#pdm', el).innerHTML = r.models.map(x => `<option value="${esc(x)}">`).join('');
  };
  const loadCatalog = async () => {
    const box = $('#oCat', el);
    let c;
    try { c = await api('/api/ollama/catalog'); } catch (e) { box.innerHTML = `<div class="hint">${esc(e.message)}</div>`; return; }
    if (!c.running) { box.innerHTML = `<div class="testmsg bad">${icon('alert', 'sm')} O Ollama não está aberto. Abra o app do Ollama no seu PC e clique em Atualizar.</div>`; return; }
    $('#om', el).innerHTML = c.models.filter(m => m.installed).map(m => `<option value="${esc(m.id)}">`).join('') + c.others.map(m => `<option value="${esc(m)}">`).join('');
    box.innerHTML = c.models.map(m => `<div class="lm ${m.installed ? 'have' : ''}">
        <div class="grow"><b>${esc(m.name)}</b> <span class="pill">${m.gb.toString().replace('.', ',')} GB</span> <span class="pill ${m.ram <= 8 ? 'okp' : ''}">${m.ram} GB de RAM</span>${m.vision ? ' <span class="pill">lê imagens</span>' : ''}
          <div class="hint">${esc(m.note)}</div></div>
        ${m.installed
          ? `<button class="btn sm ${$('#oModel', el).value === m.id ? 'primary' : ''}" data-use="${esc(m.id)}">${$('#oModel', el).value === m.id ? icon('check', 'sm') + ' Em uso' : 'Usar'}</button><button class="btn ghost icon sm" title="Apagar do PC" data-del="${esc(m.id)}">${icon('trash', 'sm')}</button>`
          : `<button class="btn sm" data-pull="${esc(m.id)}">${icon('export', 'sm')} Baixar</button>`}
      </div>`).join('') + (c.others.length ? `<div class="hint" style="margin-top:6px">Outros modelos no seu PC: ${c.others.map(esc).join(', ')}</div>` : '');
    $$('[data-use]', box).forEach(b => b.onclick = () => { $('#oModel', el).value = b.dataset.use; loadCatalog(); });
    $$('[data-del]', box).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('Apagar do PC?', `O modelo ${b.dataset.del} será apagado do Ollama e libera espaço no disco. Dá pra baixar de novo depois.`, 'Apagar', true))) return;
      try { await post('/api/ollama/delete', { model: b.dataset.del }); toast('Modelo apagado.', 'ok'); } catch (e) { toast(e.message, 'bad'); }
      loadCatalog();
    });
    $$('[data-pull]', box).forEach(b => b.onclick = async () => {
      const id = b.dataset.pull;
      b.disabled = true; b.innerHTML = '<span class="spin"></span> Baixando...';
      const r = await runJob('/api/ollama/pull', { model: id, use: false }, { label: `Baixando ${id}...` });
      if (r) { toast(`${id} instalado no seu PC.`, 'ok'); if (!$('#oModel', el).value) $('#oModel', el).value = id; }
      loadCatalog();
    });
  };
  $('#oTest', el).onclick = loadCatalog;
  $('#sSave', el).onclick = async () => {
    storePaid();
    const body = { provider, reader: $('#rdSel', el).value, gemini_key: $('#kKey', el).value.trim(), gemini_model: $('#kModel', el).value.trim() || 'auto',
      ollama_url: $('#oUrl', el).value.trim(), ollama_model: $('#oModel', el).value.trim(), capcut_dir: $('#sCap', el).value.trim() };
    Object.entries(keys).forEach(([id, v]) => { body[id + '_key'] = v.key; body[id + '_model'] = v.model; });
    const info = AI_LIST.find(p => p.id === provider);
    if (info.paid && !keys[provider].key) { toast(`Cole a chave da ${info.name} ou escolha outra IA.`, 'bad'); return; }
    S.settings = await post('/api/settings', body);
    m.close(); toast('Configurações salvas.', 'ok');
    if (S.view === 'home') showHome(); else if (S.view === 'dash') showDash();
  };
  if (focusKey) setTimeout(() => $('#kKey', el).focus(), 60);
}

/* ============================================================ início */
(async () => {
  try {
    [S.meta, S.settings] = await Promise.all([api('/api/meta'), api('/api/settings')]);
  } catch (e) { document.body.innerHTML = `<p style="padding:40px">${esc(e.message)}</p>`; return; }
  showDash();
  if (!localStorage.getItem('onboarded')) {
    const list = await api('/api/projects').catch(() => []);
    if (!list.length) setTimeout(onboarding, 400); else localStorage.setItem('onboarded', '1');
  }
  setTimeout(autoCheckUpdate, 4000);
})();
