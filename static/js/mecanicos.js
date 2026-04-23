
const COLORS = ['#6366f1','#10b981','#f59e0b','#3b82f6','#ef4444','#8b5cf6'];
const fmt  = v => parseFloat(v||0).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtN = v => parseInt(v||0).toLocaleString('es-VE');
const ini  = n => n.split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();


let chartMecanicosInstance = null;

// Configuración por defecto de Chart.js
Chart.defaults.font.family = "'Inter',sans-serif";
Chart.defaults.color = '#94a3b8';

async function loadMecanicos() {
  const data = await GET('/api/mecanicos/stats/resumen');
  if (!data) return;
  const mecs  = data.mecanicos || [];
  const trend = data.tendencia_global || [];
  renderKPIs(mecs);
  renderCards(mecs);
  renderTable(mecs);
  renderChartMec(mecs);
  renderChartTrend(trend, mecs);
}

function renderKPIs(mecs) {
  const T = mecs.reduce((a,m)=>({
    tot: a.tot+m.total, monto: a.monto+m.monto_total,
    comp: a.comp+m.completadas, proc: a.proc+m.en_proceso, canc: a.canc+m.canceladas
  }),{tot:0,monto:0,comp:0,proc:0,canc:0});
  const tasa = T.tot ? Math.round(T.comp/T.tot*100) : 0;
  const kpis = [
    {icon:'bi-people-fill',      c:'#6366f1',bg:'#eef2ff', val:mecs.length,       lbl:'Mecánicos activos'},
    {icon:'bi-file-earmark-text',c:'#3b82f6',bg:'#dbeafe', val:fmtN(T.tot),        lbl:'Total órdenes'},
    {icon:'bi-cash-coin',        c:'#10b981',bg:'#d1fae5', val:'$ '+fmt(T.monto),  lbl:'Monto total generado'},
    {icon:'bi-check2-all',       c:'#10b981',bg:'#d1fae5', val:fmtN(T.comp),       lbl:'Completadas'},
    {icon:'bi-patch-check-fill', c:'#6366f1',bg:'#eef2ff', val:tasa+'%',           lbl:'Tasa de completadas'},
    {icon:'bi-x-circle-fill',    c:'#ef4444',bg:'#fee2e2', val:fmtN(T.canc),       lbl:'Canceladas / Anuladas'},
  ];
  document.getElementById('kpiGrid').innerHTML = kpis.map(k=>`
    <div class="card kpi-dinamico">
      <div class="kpi-card">
        <div class="kpi-icon kpi-icon-dinamico" style="--bg-dinamico: ${k.bg}; --color-dinamico: ${k.c}"><i class="bi ${k.icon}"></i></div>
        <div><div class="kpi-val">${k.val}</div><div class="kpi-lbl">${k.lbl}</div></div>
      </div>
    </div>`).join('');
}

function renderCards(mecs) {
  document.getElementById('mecCards').innerHTML = mecs.map((m,i)=>{
    const col = COLORS[i % COLORS.length];
    const pct = m.total ? Math.round(m.completadas/m.total*100) : 0;
    const chips = [
      m.facturas ? `<span class="tipo-chip chip-factura">${m.facturas} Factura${m.facturas>1?'s':''}</span>` : '',
      m.notas    ? `<span class="tipo-chip chip-nota">${m.notas} Nota${m.notas>1?'s':''} de Entrega</span>` : '',
    ].filter(Boolean).join('');
    return `
    <div class="mec-card">
      <div class="mec-header">
        <div class="mec-avatar" style="background:${col}22;color:${col}">${ini(m.nombre)}</div>
        <div class="mec-info">
          <div class="mec-nombre" style="--color-dinamico: ${col}">${m.nombre}</div>
          <div class="mec-contacto">${[m.cedula,m.telefono].filter(Boolean).join(' · ')}</div>
          ${m.descripcion ? `<span class="mec-especialidad" style="--color-dinamico: ${col}">${m.descripcion}</span>` : ''}
        </div>
        <button class="btn btn-ghost btn-sm" onclick='editMec(${JSON.stringify(m)})'><i class="bi bi-pencil"></i></button>
        <button class="btn btn-ghost btn-sm" onclick="deleteMec(${m.id_mecanico})" style="margin-left:auto;color:var(--danger)">
          <i class="bi bi-trash"></i>
        </button>
        </div>

      <div class="mec-estadisticas">
        <div class="stat-pill"><span class="val" style="color:var(--text)">${m.total}</span><span class="lbl">Total</span></div>
        <div class="stat-pill"><span class="val" style="color:#10b981">${m.completadas}</span><span class="lbl">Complet.</span></div>
        <div class="stat-pill"><span class="val" style="color:#ef4444">${m.canceladas}</span><span class="lbl">Cancel.</span></div>
      </div>

      <div class="mec-montos">
        <div>
          <div class="mec-monto-etiqueta">Monto total generado</div>
          <div class="mec-monto-valor" style="--color-dinamico: ${col}">$ ${fmt(m.monto_total)}</div>
        </div>
        <div class="met-texto-derecha">
          <div class="mec-monto-etiqueta">Promedio / orden</div>
          <div class="mec-promedio-valor">$ ${fmt(m.monto_prom)}</div>
        </div>
      </div>

      <div class="mec-tasa-info">
        <span>Tasa completadas</span><span class="mec-tasa-valor" style="--color-dinamico: ${col}">${pct}%</span>
      </div>
      <div class="prog-bar"><div class="prog-fill" style="width:${pct}%;background:${col}"></div></div>

      ${chips ? `<div class="mec-chips">${chips}</div>` : ''}
    </div>`;
  }).join('');
}

function renderTable(mecs) {
  document.getElementById('mecTable').innerHTML = mecs.map(m=>`
    <tr class="tabla-fila">
      <td>
        <div class="tabla-nombre">${m.nombre}</div>
        <div class="tabla-cedula">${m.cedula||'--'}</div>
      </td>
      <td class="texto-centro tabla-total">${m.total}</td>
      <td class="texto-centro"><span class="badge badge-success">${m.completadas}</span></td>
      <td class="texto-derecha tabla-monto">$ ${fmt(m.monto_total)}</td>
      <td class="texto-derecha tabla-promedio">$ ${fmt(m.monto_prom)}</td>
      <td class="texto-derecha">
        <button class="btn btn-ghost btn-sm" onclick='editMec(${JSON.stringify(m)})'><i class="bi bi-pencil"></i></button>
      </td>
    </tr>`).join('');
}

function renderChartMec(mecs) {
  const canvas = document.getElementById('chartMec');
  if (!canvas) return; 

  const labels = mecs.map(m => m.nombre.split(' ').slice(0, 2).join(' '));

  // --- PROTOCOLO DE LIMPIEZA ---
  if (chartMecanicosInstance) {
    chartMecanicosInstance.destroy();
  }

  chartMecanicosInstance = new Chart(canvas, {
    data: {
      labels,
      datasets: [
        { type: 'bar', label: 'Órdenes', data: mecs.map(m => m.total), 
          backgroundColor: COLORS.map(c => c + '99'), borderColor: COLORS, borderWidth: 2, borderRadius: 6, yAxisID: 'y' },
        { type: 'line', label: 'Monto ($)', data: mecs.map(m => m.monto_total), 
          borderColor: '#f59e0b', backgroundColor: '#f59e0b22', borderWidth: 2, 
          pointRadius: 5, pointBackgroundColor: '#f59e0b', tension: 0.35, fill: false, yAxisID: 'y2' }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#e2e8f0' }, ticks: { precision: 0 } },
        y2: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, 
              ticks: { callback: v => '$' + parseFloat(v).toLocaleString('es-VE') } }
      }
    }
  });
}

function renderChartTrend(trend, mecs) {
  if (!trend.length) return;
  const labels = trend.map(t=>{ const[y,m]=t.mes.split('-'); return m+'/'+y.slice(2); });
  const datasets = mecs.slice(0,5).map((m,i)=>({
    label: m.nombre.split(' ')[0],
    data: trend.map(t=>{ const p=(m.tendencia||[]).find(x=>x.mes===t.mes); return p?p.ordenes:0; }),
    borderColor:COLORS[i],backgroundColor:COLORS[i]+'22',
    borderWidth:2,pointRadius:4,tension:0.35,fill:false,
  }));
  new Chart(document.getElementById('chartTrend'),{
    type:'line',data:{labels,datasets},
    options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{position:'top'}},
      scales:{
        x:{grid:{color:'#e2e8f0'}},
        y:{beginAtZero:true,grid:{color:'#e2e8f0'},ticks:{precision:0}}
      }
    }
  });
}

function openForm() {
  document.getElementById('formTitle').textContent='Nuevo Mecánico';
  ['mecId','fNombre','fCedula','fTelefono','fDescripcion','fDireccion'].forEach(id=>document.getElementById(id).value='');
  openOverlay('mecModal');
}

function editMec(m) {
  document.getElementById('formTitle').textContent='Editar Mecánico';
  document.getElementById('mecId').value        = m.id_mecanico;
  document.getElementById('fNombre').value      = m.nombre      ||'';
  document.getElementById('fCedula').value      = m.cedula      ||'';
  document.getElementById('fTelefono').value    = m.telefono    ||'';
  document.getElementById('fDescripcion').value = m.descripcion ||'';
  document.getElementById('fDireccion').value   = m.direccion   ||'';
  openOverlay('mecModal');
}

function closeForm() { 
  closeOverlay('mecModal'); 
}

async function saveMec() {
  const nombre = document.getElementById('fNombre').value.trim().toUpperCase();
  if (!nombre){ toast('El nombre es obligatorio','warning'); return; }
  const payload = {
    nombre,
    cedula:      document.getElementById('fCedula').value.trim()      ||null,
    telefono:    document.getElementById('fTelefono').value.trim()    ||null,
    descripcion: document.getElementById('fDescripcion').value.trim() ||null,
    direccion:   document.getElementById('fDireccion').value.trim()   ||null,
  };
  const id  = document.getElementById('mecId').value;
  const res = id ? await PUT(`/api/mecanicos/${id}`,payload)
                 : await POST('/api/mecanicos/',payload);
  if (!res) return;
  toast(id?'Mecánico actualizado':'Mecánico creado','success');
  closeForm(); loadMecanicos();
}

async function deleteMec (id) {
  if (!confirm('¿Estás seguro de eliminar este mecánico?')) return;
  const response = await DEL(`/api/mecanicos/${id}`);
  if (response) {
    toast('Mecánico eliminado','success');
    loadMecanicos();
  }
}
// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', loadMecanicos);
