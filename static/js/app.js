/* ═══════════════════════════════════════════════
  app.js — Taller v2 shared utilities
   ═══════════════════════════════════════════════ */

// ── HTTP helpers ───────────────────────────────
async function GET(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  } catch(e) { toast(e.message, 'danger'); return null; }
}

async function POST(url, body) { return _req('POST', url, body); }
async function PUT(url, body)  { return _req('PUT',  url, body); }
async function DEL(url)        { return _req('DELETE', url); }

async function _req(method, url, body) {
  try {
    const r = await fetch(url, {
      method,
      headers: {'Content-Type': 'application/json'},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({detail: r.statusText}));
      throw new Error(err.detail || r.statusText);
    }
    return r.json();
  } catch(e) { toast(e.message, 'danger'); return null; }
}

// ── Formatting ─────────────────────────────────
function money(v, short = false) {
  if (v == null) return '0.00';
  const n = Number(v);
  if (short && n >= 1_000_000) return (n/1_000_000).toFixed(1) + 'M';
  if (short && n >= 1_000)     return (n/1_000).toFixed(1) + 'K';
  return n.toLocaleString('es-VE', {minimumFractionDigits:2, maximumFractionDigits:2});
}

function estalusBadgeClass(est) {
  const m = {
    'Pendiente': 'badge badge-warning',
    'Aprobado':  'badge badge-info',
    'En proceso':'badge badge-primary',
    'Procesado': 'badge badge-success',
    'Cancelado': 'badge badge-danger',
  };
  return m[est] || 'badge badge-gray';
}

function estalusChip(est) {
  return `<span class="${estalusBadgeClass(est)}">${est||'—'}</span>`;
}

function toast(msg, type = 'success') {
  const icons = {
    success: 'check-circle-fill',
    danger: 'x-circle-fill',
    warning: 'exclamation-triangle-fill'
  };

  const ic = icons[type] || 'info-circle-fill';
  const container = document.getElementById('toasts');
  
  const el = document.createElement('div');
  el.className = `toast ${type}`;

  const icon = document.createElement('i');
  icon.className = `bi bi-${ic}`;
  
  const text = document.createElement('span');
  text.textContent = msg; 

  el.appendChild(icon);
  el.appendChild(text);
  container.appendChild(el);

  setTimeout(() => el.style.opacity = '0', 2800);
  setTimeout(() => el.remove(), 3200);
}
// ── Modal helpers ───────────────────────────────
function openOverlay(id) {
  document.getElementById(id).classList.add('open');
  document.body.classList.add('modal-open');
}
function closeOverlay(id) {
  document.getElementById(id).classList.remove('open');
  // Only remove lock if no other modals are open
  if (!document.querySelector('.modal-overlay.open')) {
    document.body.classList.remove('modal-open');
  }
}
function outsideClick(e, overlayId, modalSelector = '.modal') {
  if (e.target.closest(modalSelector) === null) closeOverlay(overlayId);
}

// ── Debounce ────────────────────────────────────
function debounce(fn, ms = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ── Confirm ─────────────────────────────────────
function confirm2(msg) { return confirm(msg); }

// ── Modal portal: move overlays to <body> on load ──
// This ensures position:fixed modals are never trapped inside a
// CSS stacking context created by transform/animation on a parent.
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-overlay').forEach(el => {
    document.body.appendChild(el);
  });
});
