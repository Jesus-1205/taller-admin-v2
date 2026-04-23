/* clientes.js */

let clientesData = { items: [], total: 0, page: 1, limit: 25, total_pages: 1 };
let currentPage = 1;

async function loadClientes(page = 1, search = '') {
  const url = `/api/clientes/?page=${page}&limit=25${search ? '&search=' + encodeURIComponent(search) : ''}`;
  clientesData = await GET(url) || { items: [], total: 0, page: 1, limit: 25, total_pages: 1, has_next: false, has_prev: false };
  currentPage = page;
  renderGrid();
  renderPagination();
}

function renderGrid() {
  const grid = document.getElementById('grid');
  const clientes = clientesData.items || [];
  
  if (!clientes.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="bi bi-person-slash"></i><p>No se encontraron clientes</p></div>`;
    return;
  }
  
  grid.innerHTML = clientes.map(c => `
    <div class="item-card">
      <div class="item-card-header">
        <div>
          <div class="item-card-title">${c.razon_social}</div>
          <div class="item-card-sub"><i class="bi bi-credit-card2-front" style="margin-right:4px"></i>${c.rif_cedula}</div>
        </div>
        <span class="badge badge-primary" style="font-size:11px">${c.num_vehiculos} veh.</span>
      </div>
      <div class="item-card-meta">
        ${c.telefono ? `<span class="badge badge-gray"><i class="bi bi-telephone" style="margin-right:3px"></i>${c.telefono}</span>` : ''}
        ${c.direccion ? `<span class="badge badge-gray" title="${c.direccion}"><i class="bi bi-geo-alt" style="margin-right:3px"></i>${c.direccion.substring(0,25)}…</span>` : ''}
      </div>
      <div class="item-card-actions">
        <button class="btn btn-ghost btn-sm" onclick='editCliente(${JSON.stringify(c)})'>
          <i class="bi bi-pencil"></i> Editar
        </button>
        <button class="btn btn-ghost btn-sm" onclick="verVehiculos(${c.id_cliente}, '${c.razon_social.replace(/'/g,"\\'")}')">
          <i class="bi bi-car-front"></i> Vehículos
        </button>
        <button class="btn btn-ghost btn-sm" onclick="deleteCliente(${c.id_cliente})" style="margin-left:auto;color:var(--danger)">
          <i class="bi bi-trash"></i>
        </button>
      </div>  
    </div>`).join('');
}

function renderPagination() {
  const { page, total_pages, total, limit } = clientesData;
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
      <button class="pagination-btn" onclick="loadClientes(${page - 1})" ${page === 1 ? 'disabled' : ''}>
        <i class="bi bi-chevron-left"></i>
      </button>
      ${pages.map(p => p === '...' 
        ? '<span class="pagination-ellipsis">...</span>' 
        : `<button class="pagination-btn ${p === page ? 'active' : ''}" onclick="loadClientes(${p})">${p}</button>`
      ).join('')}
      <button class="pagination-btn" onclick="loadClientes(${page + 1})" ${page === total_pages ? 'disabled' : ''}>
        <i class="bi bi-chevron-right"></i>
      </button>
      <span class="pagination-info">${start}-${end} de ${total}</span>
    </div>
  `;
  
  const existingPagination = grid.parentElement?.querySelector('.pagination');
  if (existingPagination) existingPagination.remove();
  
  grid.insertAdjacentHTML('afterend', paginationHTML);
}

function openModal(c = null) {
  document.getElementById('modalTitle').textContent = c ? 'Editar Cliente' : 'Nuevo Cliente';
  document.getElementById('fId').value = c?.id_cliente || '';

  // Split stored rif_cedula into prefix + number: e.g. "V12345678" → select V, input 12345678
  const rif = c?.rif_cedula || '';
  const prefixes = ['V','E','J','G','P'];
  const rifPref = prefixes.find(p => rif.toUpperCase().startsWith(p)) || 'V';
  const rifNum  = prefixes.some(p => rif.toUpperCase().startsWith(p)) ? rif.slice(1) : rif;
  document.getElementById('fRifTipo').value = rifPref;
  document.getElementById('fRif').value     = rifNum;

  document.getElementById('fNombre').value  = c?.razon_social || '';

  // Split stored phone into prefix (4 chars) + rest: e.g. "04241234567" → "0424" + "1234567"
  const tel = c?.telefono || '';
  document.getElementById('fTelPref').value = tel.length >= 4 ? tel.slice(0, 4) : tel;
  document.getElementById('fTel').value     = tel.length > 4  ? tel.slice(4)    : '';

  document.getElementById('fDir').value     = c?.direccion || '';
  openOverlay('modalOverlay');
}

function closeModal()                    { closeOverlay('modalOverlay'); }
function closeModalOutside(e)            { outsideClick(e, 'modalOverlay'); }

async function saveCliente() {
  const id  = document.getElementById('fId').value;
  const rifTipo = document.getElementById('fRifTipo').value;
  const rifNum  = document.getElementById('fRif').value.trim().replace(/\D/g, '');
  const telPref = document.getElementById('fTelPref').value.trim();
  const telNum  = document.getElementById('fTel').value.trim().replace(/\D/g, '');
  const nombreRaw = document.getElementById('fNombre').value.trim();

  if (!rifNum || !nombreRaw) { toast('RIF y nombre son obligatorios', 'warning'); return; }

  // Normalize name: uppercase + remove accents
  const nombre = nombreRaw.toUpperCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Concatenate phone only if both parts present
  let telefono = null;
  if (telPref && telNum) telefono = telPref + telNum;
  else if (telNum) telefono = telNum;

  const body = {
    rif_cedula:   rifTipo + rifNum,
    razon_social: nombre,
    telefono,
    direccion:    document.getElementById('fDir').value.trim() || null,
  };
  const res = id ? await PUT(`/api/clientes/${id}`, body) : await POST('/api/clientes/', body);
  if (res) { closeModal(); toast('Cliente guardado'); loadClientes(currentPage, document.getElementById('searchInput').value); };
}

async function deleteCliente(id) {
  if (!confirm2('¿Eliminar este cliente?')) return;
  const res = await DEL(`/api/clientes/${id}`);
  if (res) { toast('Cliente eliminado'); loadClientes(currentPage); }
}

function editCliente(c) { openModal(c); }

async function verVehiculos(id, nombre) {
  document.getElementById('vehModalTitle').textContent = `Vehículos de ${nombre}`;
  Mbody= document.getElementById('vehModalBody');
  Mbody.innerHTML = '<div style="text-align:center;padding:24px"><div class="loading-spinner"></div></div>';
  openOverlay('modalVehOverlay');
  const vehiculos = await GET(`/api/clientes/${id}/vehiculos`);
  if (!vehiculos?.length) {
    Mbody.innerHTML = `<div class="empty-state"><i class="bi bi-car-front"></i><p>Sin vehículos registrados</p></div>`;
    return;
  }
  Mbody.innerHTML = `
    <div class="items-grid">${vehiculos.map(v => `
      <div class="item-card" style="cursor:default">
        <div class="item-card-header">
          <div>
            <div class="placa-chip">${v.placa}</div>
            <div class="item-card-sub" style="margin-top:6px">${v.modelo} · ${v.anio || '—'}</div>
          </div>
          <span class="badge badge-gray">${v.color}</span>
        </div>
      </div>`).join('')}
    </div>`;
}

function closeVehModal()                 { closeOverlay('modalVehOverlay'); }
function closeVehModalOutside(e)         { outsideClick(e, 'modalVehOverlay'); }

// ── Init ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadClientes(1);
  const dSearch = debounce(v => loadClientes(1, v), 350);
  document.getElementById('searchInput').addEventListener('input', e => dSearch(e.target.value));
});

function clearFilters() {
  document.getElementById('searchInput').value = '';
  loadClientes(1);
}
