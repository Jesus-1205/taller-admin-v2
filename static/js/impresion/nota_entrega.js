/**
 * nota_entrega.js — Lógica de la vista de impresión de Nota de Entrega
 * (y de cualquier otro tipo de documento que use el mismo template).
 *
 * Globals esperados (declarados en el bloque <script> inline del template):
 *   const ITEMS   = [...];   // ítems de la orden (hasta 12)
 *   const NUM_DOC = "...";   // número del documento formateado
 *   const TIPO    = "...";   // tipo de documento (ej. "Nota de Entrega")
 */

/* ── Formateador ─────────────────────────────────────────────────────────── */
function fmt(n) {
  if (n === 0 || n === null) return "-";
  return n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ── Render: rellena orig + copia con los ítems y el total ──────────────── */
function renderNE() {
  let total    = 0;
  const filas  = [];

  for (let i = 0; i < 12; i++) {
    const item = ITEMS[i] || null;
    if (item && item.cant > 0) {
      const sub = item.cant * item.precio;
      total += sub;
      filas.push({ num: i + 1, cant: item.cant, desc: item.desc, precio: item.precio, sub, vacia: false });
    } else {
      filas.push({ num: i + 1, vacia: true });
    }
  }

  ["orig", "copia"].forEach(id => {
    const tbItems = document.getElementById("ne-items-" + id);
    if (!tbItems) return;

    tbItems.innerHTML = filas.map(f => {
      if (f.vacia) return `
        <tr class="fdet fvacia">
          <td class="c-item">${f.num}</td>
          <td class="c-dash"></td>
          <td colspan="4"></td>
          <td class="c-num c-dash"></td>
          <td class="c-num c-dash"></td>
        </tr>`;
      return `
        <tr class="fdet">
          <td class="c-item">${f.num}</td>
          <td class="c-cant">${f.cant}</td>
          <td colspan="4" class="c-desc">${f.desc}</td>
          <td class="c-num">${fmt(f.precio)}</td>
          <td class="c-num">${fmt(f.sub)}</td>
        </tr>`;
    }).join("");

    document.getElementById("ne-totales-" + id).innerHTML = `
      <tr class="ftot ftot-tall">
        <td colspan="2" class="c-empty"></td>
        <td colspan="2" class="c-docnum">${NUM_DOC}</td>
        <td colspan="3" class="c-tot-label box4-start box4-mid c-nowrap">TOTAL A PAGAR</td>
        <td class="c-tot-val box4-end">${fmt(total)}</td>
      </tr>
      <tr class="ffirma-ne"><td colspan="8"></td></tr>`;
  });
}

/* ── Calibración de membrete ─────────────────────────────────────────────── */
function parseCM(str) {
  if (!str) return 0;
  str = str.trim();
  if (str.endsWith("cm")) return Math.round(parseFloat(str) * 10 * 10) / 10;
  if (str.endsWith("mm")) return Math.round(parseFloat(str) * 10)       / 10;
  return 0;
}

const cur = { orig: { membrete: 0 }, copia: { membrete: 0 } };

function initCalValues() {
  const mOrig  = document.querySelector(".copia-orig  .membrete-ne");
  const mCopia = document.querySelector(".copia-copy .membrete-ne");
  const pyOrig  = mOrig  ? parseCM(mOrig.style.height)  : 38;
  const pyCopia = mCopia ? parseCM(mCopia.style.height) : 35;
  try {
    const saved = JSON.parse(localStorage.getItem("cal_taller") || "{}");
    cur.orig.membrete  = (saved.ne && saved.ne.orig  != null) ? saved.ne.orig  : pyOrig;
    cur.copia.membrete = (saved.ne && saved.ne.copia != null) ? saved.ne.copia : pyCopia;
  } catch (e) {
    cur.orig.membrete  = pyOrig;
    cur.copia.membrete = pyCopia;
  }
  document.getElementById("orig-membrete").value  = cur.orig.membrete.toFixed(1);
  document.getElementById("copia-membrete").value = cur.copia.membrete.toFixed(1);
}

function applyHeights() {
  document.querySelectorAll(".copia-orig  .membrete-ne").forEach(td => {
    td.style.height = cur.orig.membrete  + "mm";
  });
  document.querySelectorAll(".copia-copy .membrete-ne").forEach(td => {
    td.style.height = cur.copia.membrete + "mm";
  });
}

function setMM(copy, field, val) {
  const v = Math.round(parseFloat(val) * 10) / 10;
  if (!isNaN(v) && v >= 0) cur[copy][field] = v;
  applyHeights();
}

function ajustar(copy, field, delta) {
  const v = Math.round((cur[copy][field] + delta) * 10) / 10;
  cur[copy][field] = Math.max(0, v);
  document.getElementById(copy + "-" + field).value = cur[copy][field].toFixed(1);
  applyHeights();
}

function fijarNE() {
  try {
    const saved = JSON.parse(localStorage.getItem("cal_taller") || "{}");
    saved.ne = { orig: cur.orig.membrete, copia: cur.copia.membrete };
    localStorage.setItem("cal_taller", JSON.stringify(saved));
    const btn  = document.getElementById("ne-btn-fix");
    const prev = btn.innerHTML;
    btn.innerHTML      = "\u2713 Guardado";
    btn.style.background = "#065f46";
    btn.style.color      = "#6ee7b7";
    setTimeout(() => { btn.innerHTML = prev; btn.style.background = ""; btn.style.color = ""; }, 2000);
  } catch (e) {
    alert("No se pudo guardar.");
  }
}

function copiarValoresCal() {
  const o = cur.orig, c = cur.copia;
  const cm = v => (v / 10).toFixed(2) + "cm";
  const LB = "{", RB = "}";
  const txt =
    `# \u2500\u2500 Pegar en nota_entrega.html (macro ne_copia) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n` +
    `${LB}${LB} ne_copia("orig",  "${cm(o.membrete)}") ${RB}${RB}\n` +
    `${LB}${LB} ne_copia("copia", "${cm(c.membrete)}") ${RB}${RB}`;
  navigator.clipboard.writeText(txt)
    .then(() => {
      const btn  = document.querySelector(".btn-copy");
      const prev = btn.textContent;
      btn.textContent      = "\u2713 \u00a1Copiado!";
      btn.style.background = "#065f46";
      setTimeout(() => { btn.textContent = prev; }, 2000);
    })
    .catch(() => prompt("Copia este texto:", txt));
}

/* ── Bootstrap ───────────────────────────────────────────────────────────── */
window.addEventListener("DOMContentLoaded", () => {
  renderNE();
  initCalValues();
  applyHeights();
  // ⚠️ Auto-print desactivado — usa el botón 🖨️ de la barra superior
  // setTimeout(() => window.print(), 150);
});