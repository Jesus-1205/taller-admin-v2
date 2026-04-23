/* ordenes.js */

/* ══════════════════════════════════════════════
  LISTA DE ÓRDENES  (/ordenes)
══════════════════════════════════════════════ */
/**
 * Navegación segura con confirmación del usuario.
 * @param {string|null} url - La ruta de destino. Si es null, usa el historial.
 */
function volverConConfirmacion(url = null) {
    const mensaje = "¿Estás seguro de que deseas salir? Los cambios no guardados se perderán.";
    if (confirm(mensaje)) {
        if (url) {
            window.location.href = url;
        } else {
            window.history.back();
        }
    }
}

let ordenesData = { items: [], total: 0, page: 1, limit: 25, total_pages: 1 };
let ordenesPage = 1;

async function loadOrdenes(page = 1) {
  const params = new URLSearchParams({ page, limit: 25 });
  const s = document.getElementById('fSearch')?.value?.trim();
  const t = document.getElementById('fTipo')?.value;
  const d = document.getElementById('fDesde')?.value;
  const h = document.getElementById('fHasta')?.value;
  if (s) params.set('search', s);
  if (t) params.set('tipo_documento', t);
  if (d) params.set('fecha_desde', d);
  if (h) params.set('fecha_hasta', h);

  ordenesData = await GET('/api/ordenes/?' + params) || { items: [], total: 0, page: 1, limit: 25, total_pages: 1, has_next: false, has_prev: false };
  ordenesPage = page;
  renderOrdenesGrid();
  ordenesPagination();
}

// Convierte "YYYY-MM-DD" → "DD/MM/YYYY" para mostrar en UI
function fmtFecha(iso) {
  if (!iso) return '—';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  return `${p[2]}/${p[1]}/${p[0]}`;
}

// Hace crecer automáticamente un textarea según su contenido
function autoGrowTA(el) {
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}

function renderOrdenesGrid() {
  const grid = document.getElementById('grid');
  if (!grid) return;
  const data = ordenesData.items || [];
  
  if (!data.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="bi bi-file-earmark-x"></i><p>No se encontraron órdenes</p></div>`;
    return;
  }
  
  grid.innerHTML = data.map(o => `
    <div class="item-card" onclick="verOrden(${o.id_orden})">
      <div class="item-card-header">
        <div>
          <div class="item-card-title">${o.tipo_documento} #${o.numero_impreso}</div>
          <div class="item-card-sub">
            ${o.numero_orden_taller ? `<span style="font-size:10px;color:var(--text3)">OT: ${o.numero_orden_taller}</span>` : ''}
            ${o.express ? '<span class="badge badge-warning" style="font-size:9px">EXPRESS</span>' : ''}
          </div>
          <div class="item-card-sub">${fmtFecha(o.fecha)}</div>
        </div>
        ${estalusChip(o.estatus)}
      </div>
      <div class="item-card-meta">
        ${o.placa_vehiculo ? `<span class="placa-chip" style="font-size:11px">${o.placa_vehiculo}</span>` : ''}
        <span class="badge badge-gray"><i class="bi bi-person" style="margin-right:3px"></i>${o.cliente_nombre || '—'}</span>
        <span class="badge badge-gray"><i class="bi bi-tools" style="margin-right:3px"></i>${(o.mecanicos_nombres && o.mecanicos_nombres.length) ? o.mecanicos_nombres.join(', ') : (o.mecanico_responsable || '—')}</span>
      </div>
      <div style="margin-top:12px;font-size:18px;font-weight:700;color:var(--primary)">${money(o.total_orden)}</div>
      <div class="item-card-actions" onclick="event.stopPropagation()">
        <a class="btn btn-ghost btn-sm" href="/ordenes/nueva?edit=${o.id_orden}">
          <i class="bi bi-pencil"></i> Editar
        </a>
        <button class="btn btn-ghost btn-sm" onclick="deleteOrden(${o.id_orden})" style="margin-left:auto;color:var(--danger)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </div>`).join('');
}

function ordenesPagination() {
  const { page, total_pages, total, limit } = ordenesData;
  const grid = document.getElementById('grid');
  
  if (total_pages <= 1 || !grid) return '';
  
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  
  let pages = [];
  for (let i = 1; i <= total_pages; i++) {
    if (i === 1 || i === total_pages || (i >= page - 1 && i <= page + 1)) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }
  
  const paginationHTML = `
    <div class="pagination">
      <button class="pagination-btn" onclick="loadOrdenes(${page - 1})" ${page === 1 ? 'disabled' : ''}>
        <i class="bi bi-chevron-left"></i>
      </button>
      ${pages.map(p => p === '...' 
        ? '<span class="pagination-ellipsis">...</span>' 
        : `<button class="pagination-btn ${p === page ? 'active' : ''}" onclick="loadOrdenes(${p})">${p}</button>`
      ).join('')}
      <button class="pagination-btn" onclick="loadOrdenes(${page + 1})" ${page === total_pages ? 'disabled' : ''}>
        <i class="bi bi-chevron-right"></i>
      </button>
      <span class="pagination-info">${start}-${end} de ${total}</span>
    </div>
  `;
  
  const existingPagination = grid.parentElement?.querySelector('.pagination');
  if (existingPagination) existingPagination.remove();
  
  grid.insertAdjacentHTML('afterend', paginationHTML);
}

// Helper para etiqueta legible de tipo_item
function fmtTipoItem(tipo) {
  if (tipo === 'mano_de_obra') return '<span class="badge badge-gray">Mano de obra</span>';
  if (tipo === 'repuesto')     return '<span class="badge badge-gray">Repuesto</span>';
  if (tipo === 'terceros')     return '<span class="badge badge-gray">Terceros</span>';
  return '<span style="color:var(--text3);font-size:11px">—</span>';
}

async function verOrden(id) {
  const o = await GET(`/api/ordenes/${id}`);
  if (!o) return;

  document.getElementById('detTitle').innerHTML =
    `<span class="det-title-wrap"><span><i class="bi bi-file-earmark-text det-title-icon"></i>${o.tipo_documento} #${o.numero_impreso}</span>${estalusChip(o.estatus)}</span>`;

let totalRepuestos = 0;
let totalManoObra = 0;

o.detalles.forEach(d => {
  const subtotal = d.cantidad * d.precio_unitario;

  if (d.tipo_item === 'repuesto') {
    totalRepuestos += subtotal;
  }

  if (d.tipo_item === 'mano_de_obra') {
    totalManoObra += subtotal;
  }
});
  const _vehInfo = [o.veh_modelo, o.veh_anio, o.veh_color].filter(Boolean).join(' · ');

  document.getElementById('detBody').innerHTML = `
    <div class="det-grid">
      <div><span class="det-label">Fecha:</span> <b>${fmtFecha(o.fecha)}</b></div>
      <div><span class="det-label">Cliente:</span> <b>${o.cliente_nombre || '—'}</b></div>
      <div>
        <span class="det-label">Placa:</span>
        ${o.placa_vehiculo ? `<span class="placa-chip" style="font-size:11px">${o.placa_vehiculo}</span>` : '—'}
        ${_vehInfo ? `<div style="font-size:11px;color:var(--text2);font-weight:500;margin-top:4px">${_vehInfo}</div>` : ''}
      </div>
      <div><span class="det-label">Mecánico:</span> ${(o.mecanicos_nombres && o.mecanicos_nombres.length) ? o.mecanicos_nombres.join(', ') : o.mecanico_responsable}</div>
      <div><span class="det-label">N° Orden Taller:</span> <b>${o.express ? '<span class="badge badge-warning">EXPRESS</span>' : (o.numero_orden_taller || '—')}</b></div>
      ${o.kilometraje ? `<div><span class="det-label">Kilometraje:</span> <b>${o.kilometraje}</b></div>` : ''}
    </div>
    <div class="divider"></div>
    <table class="det-table">
      <thead><tr>
        <th>Descripción</th>
        <th class="th-center">Cant.</th>
        <th class="th-right">P. Unit.</th>
        <th class="th-right">Subtotal</th>
        <th>Tipo</th>
        <th>Sumin.</th>
      </tr></thead>
      <tbody>${o.detalles.map(d => `
        <tr>
          <td>${d.descripcion}</td>
          <td class="td-center">${d.cantidad}</td>
          <td class="td-right">${money(d.precio_unitario)}</td>
          <td class="td-right">${money(d.cantidad * d.precio_unitario)}</td>
          <td>${fmtTipoItem(d.tipo_item)}</td>
          <td><span class="badge badge-gray">${d.suministrado_por || 'taller'}</span></td>
        </tr>`).join('')}
      </tbody>
    </table>
<div class="det-totals">
  <div class="det-totals-row">Repuestos: <b>${money(totalRepuestos)}</b></div>
  <div class="det-totals-row">Mano de obra: <b>${money(totalManoObra)}</b></div>
  <div class="det-total-final">Total: ${money(o.total_orden)}</div>
</div>

<div class="det-obs">
  <div class="det-obs-title"><i class="bi bi-chat-left-text" style="margin-right:5px"></i>Observaciones</div>
  ${o.observaciones
    ? `<div class="det-obs-text">${o.observaciones}</div>`
    : `<div class="det-obs-empty">Sin observaciones registradas.</div>`}
</div>`;

const _btnDup =
  `<a class="btn btn-secondary" href="/ordenes/nueva?duplicar=${o.id_orden}" title="Crear nueva orden con los mismos datos"><i class="bi bi-copy"></i> Duplicar</a>`

  document.getElementById('detFooter').innerHTML = `
    <button class="btn btn-ghost" onclick="closeDetModal()">Cerrar</button>
    <button class="btn btn-ghost" onclick="window.open('/api/ordenes/${o.id_orden}/imprimir','_blank')" title="Imprimir sobre papel pre-impreso">
      <i class="bi bi-printer"></i> Imprimir
    </button>
    ${_btnDup}
    <a class="btn btn-primary" href="/ordenes/nueva?edit=${o.id_orden}"><i class="bi bi-pencil"></i> Editar</a>`;

  openOverlay('detModal');
}

function closeDetModal()         { closeOverlay('detModal'); }
function closeDetModalOutside(e) { outsideClick(e, 'detModal'); }

// ── Cambiar propietario de vehículo (desde Nueva Orden / Editar) ────────────
let _nuevoPropId   = null;
let _cambPropPlaca = null;
let _buscarPropTimer = null;

function abrirCambioProp(placa) {
  _cambPropPlaca = placa;
  _nuevoPropId   = null;
  const panel = document.getElementById('cambioPropPanel');
  if (panel) {
    panel.style.display = 'block';
    limpiarNuevoProp();
    document.getElementById('cambPropInput').focus();
  }
}

function cerrarCambioProp() {
  const panel = document.getElementById('cambioPropPanel');
  if (panel) panel.style.display = 'none';
  limpiarNuevoProp();
}

async function buscarNuevoPropietario(val) {
  clearTimeout(_buscarPropTimer);
  const ac = document.getElementById('nuevoPropAC');
  if (!ac) return;
  if (val.length < 2) { ac.style.display = 'none'; return; }
  _buscarPropTimer = setTimeout(async () => {
    const results = await GET(`/api/clientes/buscar?q=${encodeURIComponent(val)}&limit=8`) || { items: [] };
    const clientes = results.items || [];
    if (!clientes.length) { ac.style.display = 'none'; return; }
    ac.innerHTML = clientes.map(c => `
      <div onclick="seleccionarNuevoProp(${c.id_cliente}, '${(c.razon_social||'').replace(/'/g,"\'")}', '${(c.rif_cedula||'').replace(/'/g,"\'")}') "
        style="padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--border);font-size:13px"
        onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background=''">
        <div style="font-weight:600">${c.razon_social}</div>
        <div style="color:var(--text3);font-size:11px">${c.rif_cedula || ''} · ${c.telefono || ''}</div>
      </div>`).join('');
    ac.style.display = 'block';
  }, 250);
}

function seleccionarNuevoProp(id, nombre, rif) {
  _nuevoPropId = id;
  document.getElementById('nuevoPropAC').style.display = 'none';
  if (document.getElementById('cambPropInput'))
    document.getElementById('cambPropInput').value = '';
  document.getElementById('nuevoPropNombre').textContent = nombre;
  document.getElementById('nuevoPropRif').textContent    = rif;
  document.getElementById('nuevoPropSeleccionado').style.display = 'flex';
  const btn = document.getElementById('btnConfirmarProp');
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
}

function limpiarNuevoProp() {
  _nuevoPropId = null;
  const sel = document.getElementById('nuevoPropSeleccionado');
  if (sel) sel.style.display = 'none';
  if (document.getElementById('nuevoPropNombre')) document.getElementById('nuevoPropNombre').textContent = '';
  if (document.getElementById('nuevoPropRif'))    document.getElementById('nuevoPropRif').textContent    = '';
  const btn = document.getElementById('btnConfirmarProp');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
}

async function confirmarCambioPropietario() {
  if (!_nuevoPropId || !_cambPropPlaca) return;
  const res = await PUT(`/api/vehiculos/${_cambPropPlaca}/propietario`, { id_cliente: _nuevoPropId });
  if (res) {
    toast('Propietario actualizado. Las órdenes anteriores conservan al dueño original.');
    cerrarCambioProp();
    // Refrescar el pill del vehículo con el nuevo dueño
    const v = await GET(`/api/vehiculos/buscar/${_cambPropPlaca}`);
    if (v) mostrarVehiculoInfo(v);
    _cambPropPlaca = null;
  }
}

async function deleteOrden(id) {
  if (!confirm2('¿Eliminar esta orden?')) return;
  const res = await DEL(`/api/ordenes/${id}`);
  if (res) { toast('Orden eliminada'); loadOrdenes(ordenesPage); }
}

function clearFilters() {
  ['fSearch','fTipo','fDesde','fHasta'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  loadOrdenes(1);
}

function checkHash() {
  const id = parseInt(window.location.hash.replace('#',''));
  if (id) verOrden(id);
}

if (document.getElementById('grid') && !document.getElementById('itemsBody')) {
  document.addEventListener('DOMContentLoaded', () => {
    loadOrdenes(1);
    checkHash();
    const d = debounce(() => loadOrdenes(1), 350);
    document.getElementById('fSearch')?.addEventListener('input', d);
  });
}


/* ══════════════════════════════════════════════
   NUEVA / EDITAR ORDEN  (/ordenes/nueva)
══════════════════════════════════════════════ */

let rowCount = 0;

async function initNuevaOrden() {
  // Fecha por defecto = hoy
  document.getElementById('fFecha').value = new Date().toISOString().substring(0, 10);

  // Apply tipo lock on load
  onTipoChange();

  // Modo edición: primero await cargarMecanicos() para que los checkboxes
  // existan en el DOM antes de que loadOrdenForEdit intente marcarlos.
  const params = new URLSearchParams(window.location.search);
  if (params.has('edit')) {
    const editId = parseInt(params.get('edit'));
    if (!isNaN(editId) && editId > 0) {
      await cargarMecanicos();
      await loadOrdenForEdit(editId);
    } else {
      cargarMecanicos();
    }
  } else if (params.has('duplicar')) {
    const dupId = parseInt(params.get('duplicar'));
    if (!isNaN(dupId) && dupId > 0) {
      await cargarMecanicos();
      await loadOrdenForDuplicate(dupId);
    } else {
      cargarMecanicos();
    }
  } else {
    cargarMecanicos();
  }

  // Cerrar autocompletes al hacer clic fuera
  document.addEventListener('click', e => {
    document.querySelectorAll('.autocomplete-list').forEach(ac => {
      if (!ac.closest('.autocomplete-wrapper')?.contains(e.target)) ac.classList.remove('open');
    });
  });
}

// Lock estatus y mostrar campos según tipo de documento
function onTipoChange() {
  const tipo    = document.getElementById('fTipo')?.value;
  const sel     = document.getElementById('fEstatus');
  const locked  = tipo === 'Factura' || tipo === 'Nota de Entrega';

  // Lock estatus a Procesado para Factura y Nota de Entrega
  if (locked) {
    sel.value             = 'Procesado';
  } 

  // Kilometraje solo aplica a Factura y Nota de Entrega
  const kmGroup = document.getElementById('kilometrajeGroup');
  if (kmGroup) kmGroup.style.display = locked ? '' : 'none';

  // Refrescar indicador de páginas al cambiar tipo
  recalcTotal();

  // Express SOLO aplica a Presupuesto
  const expressRow = document.getElementById('expressRow');
  const chkExpress = document.getElementById('fExpress');
  if (expressRow) {
    if (tipo === 'Presupuesto') {
      expressRow.style.display = '';
    } else {
      expressRow.style.display = 'none';
      // Si cambia de tipo, desmarcar Express y habilitar N° Impreso
      if (chkExpress) chkExpress.checked = false;
      onExpressChange();
    }
  }
}

// Sugerir el próximo número correlativo desde el backend
async function sugerirNumero() {
  const tipo = document.getElementById('fTipo')?.value;
  if (!tipo) return;
  try {
    const r = await fetch('/api/ordenes/next-numero?tipo_documento=' + encodeURIComponent(tipo));
    if (!r.ok) { toast('No se pudo obtener el número sugerido', 'warning'); return; }
    const data = await r.json();
    if (data && data.numero_formateado) {
      document.getElementById('fNumero').value = data.numero_formateado;
      toast('Número sugerido: ' + data.numero_formateado, 'success');
    }
  } catch(e) { toast('No se pudo obtener el número sugerido', 'warning'); }
}

// Toggle estado del campo N° Orden Taller y N° Impreso cuando Express cambia
function onExpressChange() {
  const chk      = document.getElementById('fExpress');
  const numOrden = document.getElementById('fNumOrden');
  if (chk?.checked) {
    // Express: solo bloquea N° Orden Taller (el N° Impreso sigue siendo editable)
    if (numOrden) { numOrden.disabled = true;  numOrden.value = ''; numOrden.placeholder = 'No aplica (Express)'; }
  } else {
    if (numOrden) { numOrden.disabled = false; numOrden.placeholder = '7100'; }
  }
}

// Cargar mecánicos disponibles y renderizar como checkboxes (no bloqueante)
async function cargarMecanicos() {
  const container = document.getElementById('mecanicosCheckboxes');
  if (!container) return;

  // Timeout de seguridad: si el API no responde en 5s, mostrar entrada manual
  const timer = setTimeout(() => {
    if (container.innerHTML.includes('Cargando')) {
      container.innerHTML = `
        <span style="color:var(--text3);font-size:11px;margin-bottom:4px;display:block">Sin conexión al API — ingresa manualmente:</span>
        <input id="mecManual" class="form-control" placeholder="Nombre del mecánico (opcional)"
               style="font-size:12px" oninput="document.getElementById('fMecanico').value=this.value||'POR ASIGNAR'">`;
    }
  }, 5000);

  try {
    const r = await fetch('/api/mecanicos/');
    clearTimeout(timer);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const lista = await r.json();
    if (!lista || !lista.length) {
      container.innerHTML = '<span style="color:var(--text3);font-size:12px">Sin mecánicos registrados</span>';
      return;
    }
    container.innerHTML = lista.map(m => `
      <label style="display:flex;align-items:center;gap:5px;cursor:pointer;padding:3px 8px;border-radius:6px;border:1px solid var(--border);background:var(--surface2);font-size:12px">
        <input type="checkbox" class="mec-check" value="${m.id_mecanico}" onchange="syncLegacyMecanico()">
        ${m.nombre}
      </label>`).join('');
  } catch(e) {
    clearTimeout(timer);
    container.innerHTML = `
      <span style="color:var(--text3);font-size:11px;margin-bottom:4px;display:block">Error (${e.message}) — ingresa manualmente:</span>
      <input id="mecManual" class="form-control" placeholder="Nombre del mecánico (opcional)"
             style="font-size:12px" oninput="document.getElementById('fMecanico').value=this.value||'POR ASIGNAR'">`;
  }
}

// Sincroniza el campo legacy fMecanico con el primer mecánico seleccionado
function syncLegacyMecanico() {
  const checked = [...document.querySelectorAll('.mec-check:checked')];
  const label   = checked.length ? checked[0].closest('label')?.textContent?.trim() : 'POR ASIGNAR';
  document.getElementById('fMecanico').value = label || 'POR ASIGNAR';
}

function getSelectedMecanicoIds() {
  return [...document.querySelectorAll('.mec-check:checked')].map(el => parseInt(el.value));
}

async function loadOrdenForEdit(id) {
  document.getElementById('editBadge').style.display = 'inline-flex';
  document.getElementById('editId').textContent      = id;
  document.getElementById('ordenId').value           = id;

  const o = await GET(`/api/ordenes/${id}`);
  if (!o) return;

  document.getElementById('fTipo').value     = o.tipo_documento;
  document.getElementById('fNumero').value   = o.numero_impreso;
  document.getElementById('fFecha').value    = o.fecha;
  document.getElementById('fPlaca').value    = o.placa_vehiculo || '';
  document.getElementById('fEstatus').value  = o.estatus || 'Pendiente';
  document.getElementById('fMecanico').value = o.mecanico_responsable || 'POR ASIGNAR';
  // Nuevos campos
  if (document.getElementById('fNumOrden'))
    document.getElementById('fNumOrden').value = o.numero_orden_taller || '';
  if (document.getElementById('fExpress')) {
    document.getElementById('fExpress').checked = !!o.express;
    onExpressChange();
  }
  if (document.getElementById('fKilometraje'))
    document.getElementById('fKilometraje').value = (o.kilometraje || '').replace(/\s*km$/i, '');
  if (document.getElementById('fObservaciones'))
    document.getElementById('fObservaciones').value = o.observaciones || '';
  // Marcar mecánicos seleccionados
  if (o.mecanico_ids && o.mecanico_ids.length) {
    o.mecanico_ids.forEach(id => {
      const chk = document.querySelector(`.mec-check[value="${id}"]`);
      if (chk) chk.checked = true;
    });
  }
  onTipoChange(); // lock estatus si Factura o Nota de Entrega

  if (o.placa_vehiculo) {
    // Si la orden tiene snapshot guardado, usarlo para mostrar los datos
    // del dueño en el momento en que se creó (no el dueño actual)
    if (o.cli_nombre) {
      mostrarVehiculoInfoSnapshot({
        placa:          o.placa_vehiculo,
        modelo:         o.veh_modelo || '',
        anio:           o.veh_anio   || '',
        color:          o.veh_color  || '',
        cliente_nombre: o.cli_nombre || '',
        cliente_rif:    o.cli_rif    || '',
      });
    } else {
      // Sin snapshot (orden antigua pre-migración): buscar en vivo
      const v = await GET(`/api/vehiculos/buscar/${o.placa_vehiculo}`);
      if (v) mostrarVehiculoInfo(v);
    }
  }

  for (const d of o.detalles) addItemRow(d);
}

// Pre-llena el formulario como nueva orden a partir de un presupuesto existente.
// NO copia: ordenId, número impreso, fecha (queda hoy), estatus (queda Pendiente).
async function loadOrdenForDuplicate(id) {
  const o = await GET(`/api/ordenes/${id}`);
  if (!o) return;

  // Tipo: sugiere el siguiente documento natural
  // Presupuesto -> Nota de Entrega (lo más común según la administ.)
  document.getElementById('fTipo').value = 'Nota de Entrega';
  onTipoChange();

  // Número: sugerir el correlativo correcto automáticamente
  await sugerirNumero();

  // Fecha: hoy
  document.getElementById('fFecha').value = new Date().toISOString().slice(0, 10);

  // Placa y vehículo
  if (o.placa_vehiculo) {
    document.getElementById('fPlaca').value = o.placa_vehiculo;
    const v = await GET(`/api/vehiculos/buscar/${o.placa_vehiculo}`);
    if (v) mostrarVehiculoInfo(v);
  }

  // Mecánicos
  if (o.mecanico_ids && o.mecanico_ids.length) {
    o.mecanico_ids.forEach(mid => {
      const chk = document.querySelector(`.mec-check[value="${mid}"]`);
      if (chk) chk.checked = true;
    });
  }

  // N° Orden Taller y Km
  if (document.getElementById('fNumOrden'))
    document.getElementById('fNumOrden').value = o.numero_orden_taller || '';
  if (document.getElementById('fKilometraje'))
    document.getElementById('fKilometraje').value = (o.kilometraje || '').replace(/\s*km$/i, '');
  if (document.getElementById('fObservaciones'))
    document.getElementById('fObservaciones').value = o.observaciones || '';

  // Ítems: copiar todos tal cual
  for (const d of o.detalles) addItemRow(d);

  // Badge visual para avisar que es duplicado
  const badge = document.getElementById('editBadge');
  if (badge) {
    badge.style.display = 'inline-flex';
    badge.style.background = 'var(--info, #3b82f6)';
    badge.style.color = '#fff';
    badge.textContent = `Duplicado de Presupuesto #${o.numero_impreso}`;
  }
}

function addItemRow(existing = null) {
  const idx   = rowCount++;
  const tbody = document.getElementById('itemsBody');
  document.getElementById('emptyItems').style.display = 'none';

  const tr  = document.createElement('tr');
  tr.id     = `row_${idx}`;
  // Escapar comillas en la descripción existente para el atributo value
  const descEsc = (existing?.descripcion || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // Normalizar suministrado_por (compatibilidad con valores legados 'Taller'/'Cliente')
  const rawSumin   = (existing?.suministrado_por || 'taller').toLowerCase();
  const esCliente  = rawSumin === 'cliente';

  // tipo_item existente (null / 'mano_de_obra' / 'repuesto' / 'terceros')
  const tipoExist = existing?.tipo_item || null;

  // Radio buttons: checked según tipo_item existente
  const moChecked  = tipoExist === 'mano_de_obra' ? 'checked' : '';
  const repChecked = tipoExist === 'repuesto'      ? 'checked' : '';
  const terChecked = tipoExist === 'terceros'      ? 'checked' : '';

  // Checkbox: se oculta solo para Mano de obra; visible para repuesto, terceros y sin selección
  const chkHide    = tipoExist === 'mano_de_obra' ? 'style="display:none"' : '';
  const chkChecked = esCliente ? 'checked' : '';

  // Precio: readonly si suministrado por cliente
  const precioVal      = existing?.precio_unitario ?? 0;
  const precioReadonly = esCliente ? 'readonly' : '';
  const precioBg       = esCliente ? 'style="background:var(--surface2);color:var(--text3)"' : '';

  tr.innerHTML = `
    <td>
      <div class="autocomplete-wrapper">
        <textarea id="iDesc_${idx}" class="form-control" placeholder="Descripción del servicio o repuesto…"
               autocomplete="off" rows="1"
               style="resize:none;overflow:hidden;line-height:1.4;padding-top:7px;padding-bottom:7px;min-height:36px"
               oninput="autoGrowTA(this);buscarDescripcionAC(${idx}, this.value)"
               >${descEsc}</textarea>
        <div class="autocomplete-list" id="itemAC_${idx}"></div>
      </div>
    </td>
    <td>
      <input id="iCant_${idx}" class="form-control" type="number" step="0.01" min="0.01"
             value="${existing?.cantidad || 1}" oninput="recalcRow(${idx})">
    </td>
    <td>
      <input id="iPrecio_${idx}" class="form-control" type="number" step="0.01" min="0"
             value="${precioVal}" ${precioReadonly} ${precioBg} oninput="recalcRow(${idx})">
    </td>
    <td>
      <input id="iSub_${idx}" class="form-control" readonly
             style="background:var(--surface2);font-weight:600" value="0.00">
    </td>
    <td style="padding:5px 6px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
        <label class="pill-option">
          <input type="radio" name="tipo_item_row_${idx}" value="mano_de_obra" ${moChecked}
                 onchange="onItemControlChange(${idx})">
          M. Obra
        </label>
        <label class="pill-option">
          <input type="radio" name="tipo_item_row_${idx}" value="repuesto" ${repChecked}
                 onchange="onItemControlChange(${idx})">
          Repuesto
        </label>
        <label class="pill-option">
          <input type="radio" name="tipo_item_row_${idx}" value="terceros" ${terChecked}
                 onchange="onItemControlChange(${idx})">
          Terceros
        </label>
        <label id="iClienteChkLabel_${idx}" class="pill-option warning-pill" ${chkHide}>
          <input type="checkbox" id="iClienteChk_${idx}" ${chkChecked}
                 onchange="onItemControlChange(${idx})">
          Cli. sum.
        </label>
      </div>
    </td>
    <td>
      <button class="btn btn-ghost btn-icon" onclick="removeRow(${idx})" style="color:var(--danger)">
        <i class="bi bi-x-lg"></i>
      </button>
    </td>`;

  tbody.appendChild(tr);
  // Ajustar altura del textarea si ya tiene texto (edición de orden existente)
  const ta = document.getElementById(`iDesc_${idx}`);
  if (ta) autoGrowTA(ta);
  recalcRow(idx);
}

/**
 * Maneja los cambios de radio tipo_item y checkbox "suministrado por cliente".
 * Lógica:
 *  - mano_de_obra  → ocultar checkbox, precio editable, suministrado_por = 'taller'
 *  - repuesto / terceros → mostrar checkbox
 *    - checkbox ON  → precio = 0, readonly, suministrado_por = 'cliente'
 *    - checkbox OFF → precio editable, suministrado_por = 'taller'
 *  - sin selección → mostrar checkbox (estado intermedio permitido)
 */
function onItemControlChange(idx) {
  const tipoRadio  = document.querySelector(`input[name="tipo_item_row_${idx}"]:checked`);
  const tipoVal    = tipoRadio ? tipoRadio.value : null;
  const chkLabel   = document.getElementById(`iClienteChkLabel_${idx}`);
  const chkEl      = document.getElementById(`iClienteChk_${idx}`);
  const precioEl   = document.getElementById(`iPrecio_${idx}`);

  if (!precioEl) return;

  if (tipoVal === 'mano_de_obra') {
    // Mano de obra: ocultar y desmarcar el checkbox; precio editable
    if (chkLabel) chkLabel.style.display = 'none';
    if (chkEl)    { chkEl.checked = false; }
    precioEl.readOnly = false;
    precioEl.style.background = '';
    precioEl.style.color = '';
  } else {
    // Repuesto, Terceros o sin selección: mostrar checkbox
    if (chkLabel) chkLabel.style.display = '';

    const esCliente = chkEl && chkEl.checked;
    if (esCliente) {
      precioEl.value    = '0';
      precioEl.readOnly = true;
      precioEl.style.background = 'var(--surface2)';
      precioEl.style.color = 'var(--text3)';
    } else {
      precioEl.readOnly = false;
      precioEl.style.background = '';
      precioEl.style.color = '';
    }
  }

  recalcRow(idx);
}

function recalcRow(idx) {
  const cant  = parseFloat(document.getElementById(`iCant_${idx}`)?.value)   || 0;
  const price = parseFloat(document.getElementById(`iPrecio_${idx}`)?.value) || 0;
  const subEl = document.getElementById(`iSub_${idx}`);
  if (subEl) subEl.value = money(cant * price);
  recalcTotal();
}

function recalcTotal() {
  let total = 0, count = 0;
  document.querySelectorAll('[id^="row_"]').forEach(tr => {
    const idx   = tr.id.replace('row_', '');
    const cant  = parseFloat(document.getElementById(`iCant_${idx}`)?.value)   || 0;
    const price = parseFloat(document.getElementById(`iPrecio_${idx}`)?.value) || 0;
    total += cant * price;
    count++;
  });
  document.getElementById('rSubtotal').textContent = money(total);
  document.getElementById('rTotal').textContent    = money(total);
  document.getElementById('rItems').textContent    = count;

  // Indicador de páginas de impresión
  const tipoEl  = document.getElementById('fTipo');
  const tipo    = tipoEl ? tipoEl.value : '';
  const pagRow  = document.getElementById('rPaginasRow');
  const pagSpan = document.getElementById('rPaginas');
  if (pagRow && pagSpan && (tipo === 'Factura' || tipo === 'Nota de Entrega')) {
    const MAX_ROWS = tipo === 'Factura' ? 10 : 12;
    const paginas  = Math.max(1, Math.ceil(count / MAX_ROWS));
    pagSpan.textContent = `${paginas} hoja${paginas > 1 ? 's' : ''} (${paginas * 2} copias)`;
    pagRow.style.display = '';
  } else if (pagRow) {
    pagRow.style.display = 'none';
  }
}

function removeRow(idx) {
  document.getElementById(`row_${idx}`)?.remove();
  recalcTotal();
  if (!document.querySelectorAll('[id^="row_"]').length) {
    document.getElementById('emptyItems').style.display = 'block';
  }
}

function _setBtnGuardar(loading) {
  const btn = document.getElementById('save-btn');
  if (!btn) return;
  btn.disabled = loading;
  btn.innerText = loading ? 'Guardando...' : 'Guardar';
}

async function saveOrden() {
  _setBtnGuardar(true);

  const rows = [];
  let filasSinTipo = 0;

  document.querySelectorAll('[id^="row_"]').forEach(tr => {
    const idx  = tr.id.replace('row_', '');
    const desc = (document.getElementById(`iDesc_${idx}`)?.value?.trim() || '').toUpperCase();
    if (!desc) return;   // fila sin descripción → se omite

    // Leer tipo_item — obligatorio: M. Obra, Repuesto o Terceros
    const tipoRadio = document.querySelector(`input[name="tipo_item_row_${idx}"]:checked`);
    const tipoItem  = tipoRadio ? tipoRadio.value : null;

    if (!tipoItem) {
      // Resaltar visualmente la celda de tipo
      const celdaTipo = tr.querySelector('td:nth-child(5)');
      if (celdaTipo) {
        celdaTipo.style.outline = '2px solid var(--danger)';
        celdaTipo.style.borderRadius = '6px';
        setTimeout(() => { celdaTipo.style.outline = ''; celdaTipo.style.borderRadius = ''; }, 3000);
      }
      filasSinTipo++;
      return;
    }

    // Leer checkbox suministrado por cliente (opcional; no aplica para mano_de_obra)
    const chkEl     = document.getElementById(`iClienteChk_${idx}`);
    const esCliente = chkEl && chkEl.checked && tipoItem !== 'mano_de_obra';

    // Si el cliente suministra, forzar precio = 0 en el payload
    const precioUnit = esCliente
      ? 0
      : (parseFloat(document.getElementById(`iPrecio_${idx}`)?.value) || 0);

    rows.push({
      descripcion:      desc,
      cantidad:         parseFloat(document.getElementById(`iCant_${idx}`)?.value) || 1,
      precio_unitario:  precioUnit,
      suministrado_por: esCliente ? 'cliente' : 'taller',
      tipo_item:        tipoItem,   // 'mano_de_obra' | 'repuesto' | 'terceros'
    });
  });

  if (filasSinTipo > 0) {
    toast(`${filasSinTipo} ítem${filasSinTipo > 1 ? 's' : ''} sin tipo — selecciona M. Obra, Repuesto o Terceros`, 'warning');
    _setBtnGuardar(false);
    return;
  }

  if (!rows.length) {
    toast('Agrega al menos un ítem con descripción', 'warning');
    _setBtnGuardar(false);
    return;
  }

  const esExpress = document.getElementById('fExpress')?.checked || false;
  const body = {
    tipo_documento:       document.getElementById('fTipo').value,
    numero_impreso:       document.getElementById('fNumero').value.trim(),
    numero_orden_taller:  esExpress ? null : (document.getElementById('fNumOrden')?.value?.trim() || null),
    fecha:                document.getElementById('fFecha').value,
    placa_vehiculo:       document.getElementById('fPlaca').value.trim().toUpperCase() || null,
    estatus:              document.getElementById('fEstatus').value,
    mecanico_responsable: document.getElementById('fMecanico').value,
    express:              esExpress ? 1 : 0,
    kilometraje:          (() => {
      const raw = (document.getElementById('fKilometraje')?.value || '').replace(/[.,\s]/g, '').trim();
      if (!raw) return null;
      const n = raw.replace(/[^\d]/g, '');  // solo dígitos
      return n ? n + ' km' : null;
    })(),
    mecanico_ids:         getSelectedMecanicoIds(),
    detalles:             rows,
    observaciones:        (document.getElementById('fObservaciones')?.value?.trim() || null),
  };

  if (!body.numero_impreso || !body.fecha) {
    toast('N° Impreso y fecha son obligatorios', 'warning');
    _setBtnGuardar(false);
    return;
  }

  // Si se escribió una placa, DEBE haber sido validada (vehiculoInfo visible)
  // Esto aplica para cualquier tipo de documento, no sólo Factura/Nota de Entrega
  if (body.placa_vehiculo) {
    const infoEl = document.getElementById('vehiculoInfo');
    if (!infoEl || infoEl.style.display === 'none') {
      toast('La placa ingresada no fue validada. Usa el botón 🔍 o selecciona del autocompletado antes de guardar', 'warning');
      document.getElementById('fPlaca').focus();
      _setBtnGuardar(false);
      return;
    }
  }

  // Factura y Nota de Entrega requieren vehículo obligatoriamente
  const tiposConVehiculo = ['Factura', 'Nota de Entrega'];
  if (tiposConVehiculo.includes(body.tipo_documento)) {
    if (!body.placa_vehiculo) {
      toast('Para Factura o Nota de Entrega debes buscar y seleccionar un vehículo válido', 'warning');
      _setBtnGuardar(false);
      return;
    }
  }

  const id = document.getElementById('ordenId').value;

  if (id) {
    // Edición: una sola orden
    const res = await PUT(`/api/ordenes/${id}`, body);
    if (res) {
      toast('Orden guardada');
      setTimeout(() => location.href = '/ordenes', 900);
    } else {
      _setBtnGuardar(false);
    }
  } else {
    // Creación: puede generar varias órdenes si hay demasiados ítems
    const res = await POST('/api/ordenes/', body);
    if (res && res.ordenes) {
      const n = res.ordenes.length;
      if (n === 1) {
        toast('Orden guardada');
      } else {
        const nums = res.ordenes.map(o => o.numero_impreso).join(', ');
        toast(`${n} órdenes creadas: ${nums}`, 'success');
      }
      setTimeout(() => location.href = '/ordenes', 1200);
    } else {
      _setBtnGuardar(false);
    }
  }
}
