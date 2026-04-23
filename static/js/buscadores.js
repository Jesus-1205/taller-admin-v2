/* buscadores.js — Autocompletado para nueva_orden
   Sin catálogo: descripciones libres con sugerencias del historial */

// ── Placa autocomplete ─────────────────────────
let placaTimer;
async function onPlacaInput(val) {
  clearTimeout(placaTimer);
  const v = val.trim().toUpperCase();
  if (v.length < 2) { document.getElementById('placaAC').classList.remove('open'); return; }
  placaTimer = setTimeout(async () => {
    const results = await GET(`/api/vehiculos/buscar?q=${encodeURIComponent(v)}&limit=8`) || { items: [] };
    const vehiculos = results.items || [];
    const ac = document.getElementById('placaAC');
    if (!vehiculos.length) { ac.classList.remove('open'); return; }
    ac.innerHTML = vehiculos.map(r => `
      <div class="autocomplete-item" onclick="selectPlaca('${r.placa}')">
        <div class="ac-main">${r.placa} — ${r.modelo}</div>
        <div class="ac-sub">${r.cliente_nombre || '—'} · ${r.anio || ''} · ${r.color}</div>
      </div>`).join('');
    ac.classList.add('open');
  }, 250);
}

async function selectPlaca(placa) {
  document.getElementById('fPlaca').value = placa;
  document.getElementById('placaAC').classList.remove('open');
  await buscarPlaca();
}

async function buscarPlaca() {
  const placa = document.getElementById('fPlaca').value.trim().toUpperCase();
  if (!placa) return;
  document.getElementById('placaAC').classList.remove('open');
  const v = await GET(`/api/vehiculos/buscar/${placa}`);
  if (v) {
    mostrarVehiculoInfo(v);
  } else {
    document.getElementById('placaBusqueda').textContent = placa;
    document.getElementById('nvPlaca').value = placa;
    document.getElementById('vehiculoInfo').style.display = 'none';
    document.getElementById('clienteCard').style.display  = 'none';
    openOverlay('noVehModal');
  }
}

// Muestra en el panel los datos guardados en el snapshot de la orden
// (para edición: preserva al dueño original aunque el vehículo haya cambiado de dueño)
function mostrarVehiculoInfoSnapshot(s) {
  document.getElementById('vehiculoInfo').style.display = 'block';
  document.getElementById('vInfoMain').textContent = `${s.placa} — ${s.modelo} ${s.anio || ''} (${s.color})`;
  document.getElementById('vInfoSub').innerHTML =
    `Propietario al registrar: <b>${s.cliente_nombre || '—'}</b> · ${s.cliente_rif || ''}
     &nbsp;<button onclick="abrirCambioProp('${s.placa}')" style="background:none;border:none;cursor:pointer;color:#f59e0b;font-size:11px;padding:0 4px;vertical-align:middle" title="Cambiar propietario">
       <i class="bi bi-person-fill-gear"></i> cambiar
     </button>`;

  document.getElementById('clienteCard').style.display = 'block';
  document.getElementById('clienteInfo').innerHTML = `
    <dl style="margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px">
      <dt style="color:var(--text3);font-weight:500">Nombre</dt><dd style="font-weight:600">${s.cliente_nombre || '—'}</dd>
      <dt style="color:var(--text3);font-weight:500">RIF/Ced.</dt><dd>${s.cliente_rif || '—'}</dd>
      <dt style="color:var(--text3);font-weight:500">Modelo</dt><dd>${s.modelo}</dd>
      <dt style="color:var(--text3);font-weight:500">Año</dt><dd>${s.anio || '—'}</dd>
      <dt style="color:var(--text3);font-weight:500">Color</dt><dd>${s.color}</dd>
    </dl>`;
} 

function mostrarVehiculoInfo(v) {
  document.getElementById('vehiculoInfo').style.display = 'block';
  document.getElementById('vInfoMain').textContent = `${v.placa} — ${v.modelo} ${v.anio || ''} (${v.color})`;
  document.getElementById('vInfoSub').innerHTML =
    `Propietario: <b>${v.cliente_nombre || '—'}</b> · ${v.cliente_rif || ''}
     &nbsp;<button onclick="abrirCambioProp('${v.placa}')" style="background:none;border:none;cursor:pointer;color:#f59e0b;font-size:11px;padding:0 4px;vertical-align:middle" title="Cambiar propietario">
       <i class="bi bi-person-fill-gear"></i> cambiar
     </button>`;

  document.getElementById('clienteCard').style.display = 'block';
  document.getElementById('clienteInfo').innerHTML = `
    <dl class = "info-cliente-dl">
      <dt class="info-cliente-dt">Nombre</dt>
      <dd class="info-cliente-dd">${v.cliente_nombre || '—'}</dd>
      <dt class="info-cliente-dt">RIF/Ced.</dt>
      <dd>${v.cliente_rif || '—'}</dd>
      <dt class="info-cliente-dt">Modelo</dt>
      <dd>${v.modelo}</dd>
      <dt class="info-cliente-dt">Año</dt>
      <dd>${v.anio || '—'}</dd>
      <dt class="info-cliente-dt">Color</dt>
      <dd>${v.color}</dd>
    </dl>`;
}

function closeNoVehModal() { closeOverlay('noVehModal'); }

// ── Cliente autocomplete (dentro del modal sin-veh) ─
let clienteACTimer;
async function buscarClienteAC(val) {
  clearTimeout(clienteACTimer);
  if (val.length < 2) { document.getElementById('clienteAC').classList.remove('open'); return; }
  clienteACTimer = setTimeout(async () => {
    const results = await GET(`/api/clientes/buscar?q=${encodeURIComponent(val)}&limit=8`) || { items: [] };
    const clientes = results.items || [];
    const ac = document.getElementById('clienteAC');
    if (!clientes.length) { ac.classList.remove('open'); return; }
    ac.innerHTML = clientes.map(c => `
      <div class="autocomplete-item" onclick="selectCliente(${c.id_cliente}, '${c.razon_social.replace(/'/g,"\\'")}')">
        <div class="ac-main">${c.razon_social}</div>
        <div class="ac-sub">${c.rif_cedula} · ${c.telefono || ''}</div>
      </div>`).join('');
    ac.classList.add('open');
  }, 250);
}

function selectCliente(id, nombre) {
  document.getElementById('nvCliente').value    = nombre;
  document.getElementById('nvClienteId').value  = id;
  document.getElementById('clienteAC').classList.remove('open');
}

async function crearVehiculo() {
  const placa      = document.getElementById('nvPlaca').value.trim().toUpperCase();
  const id_cliente = parseInt(document.getElementById('nvClienteId').value);
  const modelo     = document.getElementById('nvModelo').value.trim().toUpperCase();
  const anio       = parseInt(document.getElementById('nvAnio').value) || null;
  const color      = document.getElementById('nvColor').value.trim().toUpperCase() || 'POR DEFINIR';

  if (!placa) {toast('El campo "Placa" es obligatorio', 'warning'); return;}
  else if (!id_cliente) {toast('El campo "Propietario"es obligatorio', 'warning'); return;}
  else if (!modelo) {toast('El campo "Modelo" es obligatorio', 'warning'); return;}  
  const res = await POST('/api/vehiculos/', { placa, id_cliente, modelo, anio, color });
  if (res) {
    closeNoVehModal();
    toast('Vehículo creado');
    const v = await GET(`/api/vehiculos/buscar/${placa}`);
    if (v) mostrarVehiculoInfo(v);
  }
}

// ── Crear cliente rápido ───────────────────────
function openCrearCliente()  { openOverlay('crearClienteModal'); }
function closeCrearCliente() { closeOverlay('crearClienteModal'); }

async function guardarClienteRapido() {
  const rifTipo = document.getElementById('ccRifTipo').value;
  const rifNum  = document.getElementById('ccRif').value.trim().replace(/\D/g, '');
  const nombreRaw = document.getElementById('ccNombre').value.trim();
  const telPref = document.getElementById('ccTelPref').value.trim();
  const telNum  = document.getElementById('ccTel').value.trim().replace(/\D/g, '');

  if (!rifNum) {
    toast('Ingresa el número de RIF o cédula', 'warning'); return;
  }
  if (!nombreRaw) {
    toast('El nombre o razón social es obligatorio', 'warning'); return;
  }
  if (!telPref) {
    toast('Ingrese el prefijo del número de teléfono', 'warning'); return;
  }
  if (!telNum) { 
    toast('Ingrese el número de teléfono', 'warning'); return;
  }

  const nombre = nombreRaw.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let telefono = telPref + telNum

  const body = {
    rif_cedula:   rifTipo + rifNum,
    razon_social: nombre,
    telefono,
    direccion:    document.getElementById('ccDir').value.trim() || null,
  };

  const res = await POST('/api/clientes/', body);
  if (res) {
    closeCrearCliente();
    toast('Cliente creado ✓');
    selectCliente(res.id_cliente, res.razon_social);
    document.getElementById('nvCliente').value = res.razon_social;
  }
  else return res
}

// ── Descripción autocomplete por fila ──────────
// Busca SOLO en el historial de órdenes anteriores. NO crea ítems.
let descTimers = {};
async function buscarDescripcionAC(idx, val) {
  clearTimeout(descTimers[idx]);
  const ac = document.getElementById(`itemAC_${idx}`);
  if (!ac) return;
  // Si la selección se acaba de hacer programáticamente, ignorar
  const inp = document.getElementById(`iDesc_${idx}`);
  if (inp && inp._skipSearch) return;
  const v = val.trim();
  // Cerrar dropdown y salir si texto muy corto
  if (v.length < 2) { ac.classList.remove('open'); return; }

  descTimers[idx] = setTimeout(async () => {
    const sugerencias = await GET(`/api/ordenes/sugerencias?q=${encodeURIComponent(v)}&limit=10`) || [];
    // Si no hay sugerencias, simplemente cerrar - nunca ofrecer "Crear ítem"
    if (!sugerencias.length) { ac.classList.remove('open'); return; }
ac.innerHTML = sugerencias.map(desc => {
  const safeDec = desc.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  return `<div class="autocomplete-item" 
            onmousedown="event.preventDefault(); selectDescripcion(${idx}, '${safeDec.replace(/'/g, "\\'")}')">
            <div class="ac-main">${desc.substring(0, 80)}</div>
          </div>`;
}).join('');
    ac.classList.add('open');
  }, 220);
}

function selectDescripcionData(idx, el) {
  selectDescripcion(idx, el.getAttribute('data-desc'));
}

function selectDescripcion(idx, desc) {
  const inp = document.getElementById(`iDesc_${idx}`);
  const ac = document.getElementById(`itemAC_${idx}`);
  
  if (inp) {
    // ACTIVAMOS la bandera para que el buscador ignore este cambio específico
    inp._skipSearch = true; 
    
    // ASIGNAMOS el valor
    inp.value = desc;
    
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    
    // Limpiamos la bandera inmediatamente en el siguiente ciclo de ejecución
    setTimeout(() => { inp._skipSearch = false; }, 50);
    
    inp.focus();
  }

  if (ac) {
    ac.classList.remove('open');
  }
}
// ── Cambiar propietario del vehículo ─────────────────────────────────────────
let _cpPlacaActual = null;

function openCambiarPropietario() {
  const placa = document.getElementById('fPlaca')?.value?.trim();
  if (!placa) return;
  _cpPlacaActual = placa;
  document.getElementById('cpPlacaLabel').textContent = placa;
  document.getElementById('cpCliente').value = '';
  document.getElementById('cpClienteId').value = '';
  document.getElementById('cpClienteAC').classList.remove('open');
  openOverlay('cambiarPropModal');
}

function closeCambiarPropietario() { closeOverlay('cambiarPropModal'); }

// Autocomplete para el modal de cambiar propietario
let _cpACTimer;
async function buscarClienteAC_cp(val) {
  clearTimeout(_cpACTimer);
  const ac = document.getElementById('cpClienteAC');
  if (val.length < 2) { ac.classList.remove('open'); return; }
  _cpACTimer = setTimeout(async () => {
    const results = await GET(`/api/clientes/buscar?q=${encodeURIComponent(val)}&limit=8`) || { items: [] };
    const clientes = results.items || [];
    if (!clientes.length) { ac.classList.remove('open'); return; }
    ac.innerHTML = clientes.map(c => `
      <div class="autocomplete-item" onclick="selectClienteCP(${c.id_cliente}, '${c.razon_social.replace(/'/g,"\'")}')">
        <div class="ac-main">${c.razon_social}</div>
        <div class="ac-sub">${c.rif_cedula} · ${c.telefono || ''}</div>
      </div>`).join('');
    ac.classList.add('open');
  }, 250);
}

function selectClienteCP(id, nombre) {
  document.getElementById('cpClienteId').value = id;
  document.getElementById('cpCliente').value   = nombre;
  document.getElementById('cpClienteAC').classList.remove('open');
}

// Abre el modal de crear cliente y al guardar vuelve al modal de cambiar propietario
function openCrearClienteCP() {
  closeCambiarPropietario();
  openCrearCliente();
  // Después de crear, el flujo normal de selectClienteCreado debe volver aquí
  window._cpCrearClienteMode = true;
}

async function confirmarCambiarPropietario() {
  const clienteId = parseInt(document.getElementById('cpClienteId').value);
  if (!clienteId || !_cpPlacaActual) {
    toast('Selecciona un propietario de la lista', 'warning');
    return;
  }

  // Actualizar el propietario del vehículo en la BD
  const res = await PUT(`/api/vehiculos/${_cpPlacaActual}/propietario`, { id_cliente: clienteId });
  if (!res) return;

  closeCambiarPropietario();
  toast('Propietario actualizado');

  // Recargar los datos del vehículo en el formulario con el nuevo dueño
  const v = await GET(`/api/vehiculos/buscar/${_cpPlacaActual}`);
  if (v) mostrarVehiculoInfo(v);
}
