/* vehiculos.js */

let vehiculosData = { items: [], total: 0, page: 1, limit: 25, total_pages: 1 };
let vehiculosPage = 1;

async function loadVehiculos(page = 1, search = '') {
  const url = `/api/vehiculos/?page=${page}&limit=25${search ? '&search=' + encodeURIComponent(search) : ''}`;
  vehiculosData = await GET(url) || { items: [], total: 0, page: 1, limit: 25, total_pages: 1, has_next: false, has_prev: false };
  vehiculosPage = page;
  renderGrid();
  vehiculosPagination();
}

let clienteVehTimer;
async function buscarClienteVehAC(val) {
  clearTimeout(clienteVehTimer);
  const ac = document.getElementById('clienteVehAC');
  if (val.length < 2) { ac.classList.remove('open'); document.getElementById('fCliente').value = ''; return; }
  clienteVehTimer = setTimeout(async () => {
    const results = await GET(`/api/clientes/buscar?q=${encodeURIComponent(val)}&limit=10`) || { items: [] };
    const clientes = results.items || [];
    if (!clientes.length) { ac.classList.remove('open'); return; }
ac.innerHTML = clientes.map(c => `
  <div class="autocomplete-item" onclick="selectClienteVeh(${c.id_cliente}, '${c.razon_social.replace(/'/g, "\\'")}')">
    <div class="ac-main">${c.razon_social}</div>
    <div class="ac-sub">${c.rif_cedula}${c.telefono ? ' · ' + c.telefono : ''}</div>
  </div>`).join('');
    ac.classList.add('open');
  }, 250);
}

function selectClienteVeh(id, nombre) {
  document.getElementById('fClienteText').value = nombre;
  document.getElementById('fCliente').value     = id;
  document.getElementById('clienteVehAC').classList.remove('open');
}

function renderGrid() {
  const grid = document.getElementById('grid');
  const vehiculos = vehiculosData.items || [];
  
  if (!vehiculos.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="bi bi-car-front-fill"></i><p>No se encontraron vehículos</p></div>`;
    return;
  }
  const colors = { 'BLANCO':'#f8fafc','NEGRO':'#0f172a','ROJO':'#fee2e2','AZUL':'#dbeafe','PLATA':'#f1f5f9','GRIS':'#e2e8f0','VERDE':'#dcfce7','AMARILLO':'#fef9c3' };
  grid.innerHTML = vehiculos.map(v => {
    const bg = colors[v.color?.toUpperCase()] || '#f1f5f9';
    const textDark = ['NEGRO'].includes(v.color?.toUpperCase());
    return `
    <div class="item-card">
      <div style="height:56px;border-radius:8px;background:${bg};display:flex;align-items:center;justify-content:center;margin-bottom:12px;border:1px solid var(--border)">
        <span class="placa-chip" style="${textDark ? 'background:#1e293b' : ''}">${v.placa}</span>
      </div>
      <div class="item-card-header" style="margin-bottom:0">
        <div>
          <div class="item-card-title">${v.modelo}</div>
          <div class="item-card-sub">${v.anio || '—'} · ${v.color}</div>
        </div>
      </div>
      <div class="item-card-meta" style="margin-top:10px">
        <span class="badge badge-gray"><i class="bi bi-person" style="margin-right:3px"></i>${v.cliente_nombre || '—'}</span>
      </div>
      <div class="item-card-actions">
        <button class="btn btn-ghost btn-sm" onclick='editVehiculo(${JSON.stringify(v)})'>
          <i class="bi bi-pencil"></i> Editar
        </button>
        <button class="btn btn-ghost btn-sm" onclick="deleteVehiculo('${v.placa}')" style="margin-left:auto;color:var(--danger)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </div>`;
  }).join('');
}

function vehiculosPagination() {
  const { page, total_pages, total, limit } = vehiculosData;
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
      <button class="pagination-btn" onclick="loadVehiculos(${page - 1})" ${page === 1 ? 'disabled' : ''}>
        <i class="bi bi-chevron-left"></i>
      </button>
      ${pages.map(p => p === '...' 
        ? '<span class="pagination-ellipsis">...</span>' 
        : `<button class="pagination-btn ${p === page ? 'active' : ''}" onclick="loadVehiculos(${p})">${p}</button>`
      ).join('')}
      <button class="pagination-btn" onclick="loadVehiculos(${page + 1})" ${page === total_pages ? 'disabled' : ''}>
        <i class="bi bi-chevron-right"></i>
      </button>
      <span class="pagination-info">${start}-${end} de ${total}</span>
    </div>
  `;
  
  const existingPagination = grid.parentElement?.querySelector('.pagination');
  if (existingPagination) existingPagination.remove();
  
  grid.insertAdjacentHTML('afterend', paginationHTML);
}

function openModal(v = null) {
  document.getElementById('modalTitle').textContent = v ? 'Editar Vehículo' : 'Nuevo Vehículo';
  document.getElementById('fPlacaOrig').value   = v?.placa || '';
  document.getElementById('fPlaca').value       = v?.placa || '';
  document.getElementById('fPlaca').readOnly    = !!v;
  document.getElementById('fClienteText').value = v?.cliente_nombre || '';
  document.getElementById('fCliente').value     = v?.id_cliente || '';
  document.getElementById('clienteVehAC').classList.remove('open');
  document.getElementById('fModelo').value      = v?.modelo || '';
  document.getElementById('fAnio').value        = v?.anio || '';
  document.getElementById('fColor').value       = v?.color || '';
  openOverlay('modalOverlay');
}

function closeModal()          { closeOverlay('modalOverlay'); }
function closeModalOutside(e)  { outsideClick(e, 'modalOverlay'); }

function editVehiculo(v) { openModal(v); }

async function saveVehiculo() {
  const orig = document.getElementById('fPlacaOrig').value;
  const placa = document.getElementById('fPlaca').value.trim().toUpperCase();
  const id_cliente = parseInt(document.getElementById('fCliente').value);
  const modelo = document.getElementById('fModelo').value.trim().toUpperCase();
  const anio = parseInt(document.getElementById('fAnio').value) || null;
  const color = document.getElementById('fColor').value.trim().toUpperCase();

  if (!placa || !id_cliente || !modelo || !color) { toast('Placa, propietario, modelo y color son obligatorios', 'warning'); return; }

  const res = orig
    ? await PUT(`/api/vehiculos/${orig}`, { id_cliente, modelo, anio, color })
    : await POST('/api/vehiculos/', { placa, id_cliente, modelo, anio, color });
  if (res) { closeModal(); toast('Vehículo guardado'); loadVehiculos(1, document.getElementById('searchInput').value); }
}

async function deleteVehiculo(placa) {
  if (!confirm2(`¿Eliminar el vehículo ${placa}?`)) return;
  const res = await DEL(`/api/vehiculos/${placa}`);
  if (res) { toast('Vehículo eliminado'); loadVehiculos(); }
}

function clearSearch() { document.getElementById('searchInput').value = ''; loadVehiculos(1); }

document.addEventListener('DOMContentLoaded', () => {
  loadVehiculos(1);
  const dSearch = debounce(v => loadVehiculos(1, v), 350);
  document.getElementById('searchInput').addEventListener('input', e => dSearch(e.target.value));
  document.addEventListener('click', e => {
    const wrap = document.getElementById('clienteVehAC')?.closest('.autocomplete-wrapper');
    if (wrap && !wrap.contains(e.target)) document.getElementById('clienteVehAC').classList.remove('open');
  });
});
