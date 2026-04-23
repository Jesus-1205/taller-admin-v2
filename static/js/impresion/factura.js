/**
 * factura.js — Lógica de la vista de impresión de Factura.
 *
 * Globals esperados (declarados en el bloque <script> inline del template,
 * antes de cargar este archivo):
 *   const ITEMS   = [...];   // ítems de la orden
 *   const NUM_DOC = "...";   // número de factura formateado
 *   const FECHA   = "...";   // fecha dd/mm/yyyy
 *   let   divisas = false;   // modo divisas inicial
 */

/* ── Formateadores ───────────────────────────────────────────────────────── */
function fmt(n) {
  if (n === 0 || n === null) return "-";
  return n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtTasa(n) {
  return n.toLocaleString("es-VE", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function parseCMFac(str) {
  if (!str) return 0;
  str = str.trim();
  if (str.endsWith("cm")) return Math.round(parseFloat(str) * 100) / 10;
  if (str.endsWith("mm")) return Math.round(parseFloat(str) * 10)  / 10;
  return 0;
}

/* ── Tasa BCV ────────────────────────────────────────────────────────────── */
function onTasaInput(el) {
  const v = parseFloat(el.value), ok = v > 0;
  el.classList.toggle("ok",  ok);
  el.classList.toggle("err", !ok && el.value !== "");
  document.getElementById("btn-imprimir").disabled = !ok;
  recalcular();
}

function showToast(type, msg) {
  const t = document.getElementById("bcv-toast");
  t.className = "bcv-toast" + (type ? " " + type : "");
  t.textContent = msg;
  if (type === "ok") {
    clearTimeout(t._t);
    t._t = setTimeout(() => { t.className = "bcv-toast"; t.textContent = ""; }, 5000);
  }
}

async function fetchTasaBCV() {
  const btn = document.getElementById("btn-bcv");
  btn.disabled = true;
  btn.innerHTML = '<span class="pm-spin">\u27F3</span> Consultando\u2026';
  showToast("", "");
  try {
    const r = await fetch("/api/ordenes/tasa-bcv");
    const d = await r.json();
    if (d.error) {
      showToast("err", "\u2717 Sin conexi\u00f3n");
    } else {
      const inp = document.getElementById("tasa-input");
      inp.value = d.tasa;
      onTasaInput(inp);
      showToast("ok", "\u2713 " + d.tasa + " Bs/USD");
    }
  } catch (e) {
    showToast("err", "\u2717 Error de red");
  } finally {
    btn.disabled = false;
    btn.innerHTML = "\uD83D\uDCE1 Obtener";
  }
}

/* ── Divisas ─────────────────────────────────────────────────────────────── */
function setDivisas(val) {
  divisas = val;
  document.getElementById("div-si-btn").classList.toggle("active",  val);
  document.getElementById("div-no").classList.toggle("active", !val);
  recalcular();
}

/* ── Imprimir ────────────────────────────────────────────────────────────── */
function imprimirFac() {
  const t = parseFloat(document.getElementById("tasa-input").value);
  if (!t || t <= 0) { showToast("err", "\u2717 Ingresa la tasa BCV"); return; }
  recalcular();
  setTimeout(() => window.print(), 120);
}

/* ── Recalcular tablas orig + copia ─────────────────────────────────────── */
function recalcular() {
  const tasa    = parseFloat(document.getElementById("tasa-input").value) || 0;
  let baseUSD   = 0;
  const filas   = [];

  for (let i = 0; i < 10; i++) {
    const item = ITEMS[i] || null;
    if (item && item.cant > 0) {
      const totUSD = item.cant * item.precio;
      baseUSD += totUSD;
      filas.push({ num: i + 1, cant: item.cant, desc: item.desc, precio: item.precio,
                   totUSD, totBs: totUSD * tasa, vacia: false });
    } else {
      filas.push({ num: i + 1, vacia: true });
    }
  }

  const ivaUSD   = Math.round(baseUSD * 0.16 * 100) / 100;
  const igtfUSD  = divisas ? Math.round(baseUSD * 0.03 * 100) / 100 : 0;
  const totalUSD = Math.round((baseUSD + ivaUSD + igtfUSD) * 100) / 100;
  const baseBs   = Math.round(baseUSD * tasa * 100) / 100;
  const ivaBs    = Math.round(ivaUSD  * tasa * 100) / 100;
  const igtfBs   = divisas ? Math.round(igtfUSD * tasa * 100) / 100 : 0;
  const totalBs  = Math.round(totalUSD * tasa * 100) / 100;

  ["orig", "copia"].forEach(id => {
    const tbody = document.getElementById("tbody-items-" + id);
    if (!tbody) return;

    tbody.innerHTML = filas.map(f => {
      if (f.vacia) return `<tr class="fdet fvacia">
          <td class="c-item">${f.num}</td><td class="c-cant c-dash">-</td>
          <td colspan="3"></td><td class="c-num c-dash">-</td>
          <td class="c-num c-dash">-</td><td class="c-num c-dash">-</td></tr>`;
      return `<tr class="fdet">
          <td class="c-item">${f.num}</td><td class="c-cant">${f.cant}</td>
          <td colspan="3" class="c-desc">${f.desc}</td>
          <td class="c-num">${fmt(f.precio)}</td>
          <td class="c-num">${fmt(f.totUSD)}</td>
          <td class="c-num">${fmt(f.totBs)}</td></tr>`;
    }).join("");

    document.getElementById("tbody-totales-" + id).innerHTML = `
      <tr class="ftot">
        <td colspan="2" class="c-empty"></td>
        <td class="c-divisas-lbl">Divisas</td><td class="c-divisas-val">${divisas ? "si" : "no"}</td>
        <td class="c-tot-label box4-start box4-mid">Base Imponible</td>
        <td class="box4-mid c-empty"></td>
        <td class="c-tot-usd box4-mid">${fmt(baseUSD)}</td>
        <td class="c-tot-bs  box4-end">${fmt(baseBs)}</td></tr>
      <tr class="ftot">
        <td colspan="2" class="c-docnum c-empty">FACTURA N&#176;</td>
        <td colspan="2" class="c-docnum">${NUM_DOC}</td>
        <td class="c-tot-label box4-start box4-mid">I.V.A.16%</td>
        <td class="box4-mid c-empty"></td>
        <td class="c-tot-usd box4-mid">${fmt(ivaUSD)}</td>
        <td class="c-tot-bs  box4-end">${fmt(ivaBs)}</td></tr>
      <tr class="ftot ftasa-row">
        <td colspan="3" class="tasa-texto">Tasa de cambio aplicada 1 BS/USD= seg&uacute;n la tasa del BCV al ${FECHA}, Providencia Nro. 0071</td>
        <td class="tasa-valor">${tasa > 0 ? fmtTasa(tasa) : "&mdash;"}</td>
        <td class="c-tot-label box4-start box4-mid">I.G.T.F 3%</td>
        <td class="box4-mid c-empty"></td>
        <td class="c-tot-usd box4-mid">${igtfUSD > 0 ? fmt(igtfUSD) : "-"}</td>
        <td class="c-tot-bs  box4-end">${igtfBs  > 0 ? fmt(igtfBs)  : "-"}</td></tr>
      <tr class="ftot">
        <td colspan="4" class="c-empty"></td>
        <td class="c-tot-label c-tot-final box4-start box4-mid c-nowrap">Total Bs./USD</td>
        <td class="box4-mid c-empty c-tot-final"></td>
        <td class="c-tot-usd c-tot-final box4-mid">${fmt(totalUSD)}</td>
        <td class="c-tot-bs  c-tot-final box4-end">${fmt(totalBs)}</td></tr>
      <tr class="ffirma-fac"><td colspan="8"></td></tr>`;
  });
}

/* ── Calibración de membrete ─────────────────────────────────────────────── */
const curFac = { orig: { membrete: 0 }, copia: { membrete: 0 } };

function initCalFac() {
  const mOrig  = document.querySelector(".copia-orig  .membrete-fac");
  const mCopia = document.querySelector(".copia-copy .membrete-fac");
  const pyOrig  = mOrig  ? parseCMFac(mOrig.style.height)  : 36;
  const pyCopia = mCopia ? parseCMFac(mCopia.style.height) : 37;
  try {
    const saved = JSON.parse(localStorage.getItem("cal_taller") || "{}");
    curFac.orig.membrete  = (saved.fac && saved.fac.orig  != null) ? saved.fac.orig  : pyOrig;
    curFac.copia.membrete = (saved.fac && saved.fac.copia != null) ? saved.fac.copia : pyCopia;
  } catch (e) {
    curFac.orig.membrete  = pyOrig;
    curFac.copia.membrete = pyCopia;
  }
  const f = id => document.getElementById(id);
  if (f("fac-orig-membrete"))  f("fac-orig-membrete").value  = curFac.orig.membrete.toFixed(1);
  if (f("fac-copia-membrete")) f("fac-copia-membrete").value = curFac.copia.membrete.toFixed(1);
}

function applyHeightsFac() {
  document.querySelectorAll(".copia-orig  .membrete-fac").forEach(td => {
    td.style.height = curFac.orig.membrete  + "mm";
  });
  document.querySelectorAll(".copia-copy .membrete-fac").forEach(td => {
    td.style.height = curFac.copia.membrete + "mm";
  });
}

function setMMFac(copy, field, val) {
  const v = Math.round(parseFloat(val) * 10) / 10;
  if (!isNaN(v) && v >= 0) curFac[copy][field] = v;
  applyHeightsFac();
}

function ajustarFac(copy, field, delta) {
  const v = Math.round((curFac[copy][field] + delta) * 10) / 10;
  curFac[copy][field] = Math.max(0, v);
  const el = document.getElementById("fac-" + copy + "-" + field);
  if (el) el.value = curFac[copy][field].toFixed(1);
  applyHeightsFac();
}

function fijarFac() {
  try {
    const saved = JSON.parse(localStorage.getItem("cal_taller") || "{}");
    saved.fac = { orig: curFac.orig.membrete, copia: curFac.copia.membrete };
    localStorage.setItem("cal_taller", JSON.stringify(saved));
    const btn  = document.getElementById("fac-btn-fix");
    const prev = btn.innerHTML;
    btn.innerHTML = "\u2713 Guardado";
    btn.style.background = "#065f46";
    btn.style.color      = "#6ee7b7";
    setTimeout(() => { btn.innerHTML = prev; btn.style.background = ""; btn.style.color = ""; }, 2000);
  } catch (e) {
    alert("No se pudo guardar en localStorage.");
  }
}

function copiarValoresFac() {
  const o = curFac.orig, c = curFac.copia;
  const cm = v => (v / 10).toFixed(2) + "cm";
  const LB = "{", RB = "}";
  const txt =
    `# \u2500\u2500 Pegar en factura.html (macro factura_copia) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n` +
    `${LB}${LB} factura_copia("orig",  "${cm(o.membrete)}") ${RB}${RB}\n` +
    `${LB}${LB} factura_copia("copia", "${cm(c.membrete)}") ${RB}${RB}`;
  navigator.clipboard.writeText(txt)
    .then(() => {
      const btn  = document.querySelector(".btn-copy");
      if (!btn) return;
      const prev = btn.innerHTML;
      btn.innerHTML = "\u2713 Copiado";
      setTimeout(() => { btn.innerHTML = prev; }, 2000);
    })
    .catch(() => prompt("Copia este texto:", txt));
}

/* ── Bootstrap ───────────────────────────────────────────────────────────── */
window.addEventListener("DOMContentLoaded", () => {
  recalcular();
  initCalFac();
  applyHeightsFac();
});