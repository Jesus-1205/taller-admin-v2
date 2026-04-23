/**
 * presupuesto.js — Lógica de la vista de impresión de Presupuesto.
 *
 * Globals esperados (declarados en el bloque <script> inline del template):
 *   const ITEMS = [...];   // ítems de la orden (hasta 28)
 *   const NUM   = "...";   // número de presupuesto formateado
 */

/* ── Formateador ─────────────────────────────────────────────────────────── */
function fmt(n) {
  if (!n || n === 0) return "-";
  return n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ── Render principal ────────────────────────────────────────────────────── */
function renderPresupuesto() {
  let totalNeto = 0;
  const rows    = [];

  for (let i = 0; i < 28; i++) {
    const it = ITEMS[i] || null;
    if (it && it.cant > 0) {
      const sub = it.cant * it.precio;
      totalNeto += sub;
      rows.push(`<tr>
        <td class="pi-num">${i + 1}</td>
        <td class="pi-cant">${it.cant}</td>
        <td class="pi-desc">${it.desc}</td>
        <td class="pi-unit">${fmt(it.precio)}</td>
        <td class="pi-tot">${fmt(sub)}</td>
      </tr>`);
    } else {
      rows.push(`<tr>
        <td class="pi-num">${i + 1}</td>
        <td class="pi-cant"></td>
        <td class="pi-desc"></td>
        <td class="pi-unit"></td>
        <td class="pi-tot"></td>
      </tr>`);
    }
  }

  document.getElementById("pres-tbody").innerHTML = rows.join("");

  const ivaAmt   = Math.round(totalNeto * 0.16 * 100) / 100;
  const totalFin = Math.round((totalNeto + ivaAmt) * 100) / 100;

  document.getElementById("pres-tfoot").innerHTML = `
    <tr>
      <td colspan="3" class="pi-lbl" rowspan="3"
          style="vertical-align:top;font-size:6pt;color:#555;padding-top:2mm">
        Los precios indicados est&#225;n en (USD).
      </td>
      <td class="pi-lbl" style="font-size:8pt;border-top:0.8pt solid #000;background-color:#FFFF00">Sub-Total:</td>
      <td class="pi-val" style="font-size:8.5pt;border-top:0.8pt solid #000;background-color:#FFFF00">${fmt(totalNeto)}</td>
    </tr>
    <tr>
      <td class="pi-lbl" style="font-size:8pt">I.V.A. 16%:</td>
      <td class="pi-val" style="font-size:8.5pt">${fmt(ivaAmt)}</td>
    </tr>
    <tr>
      <td class="pi-lbl" style="font-size:9pt;font-weight:900;border-top:1pt solid #000">TOTAL:</td>
      <td class="pi-val" style="font-size:9.5pt;font-weight:900;border-top:1pt solid #000">${fmt(totalFin)}</td>
    </tr>`;

  /* Auto-imprimir al cargar — desactivar si se quiere revisión previa */
  setTimeout(() => window.print(), 150);
}

/* ── Bootstrap ───────────────────────────────────────────────────────────── */
window.addEventListener("DOMContentLoaded", renderPresupuesto);