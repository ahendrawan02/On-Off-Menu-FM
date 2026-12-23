/**
 * DESIGN ON OFF MENU - DASHBOARD OVERVIEW JAVASCRIPT
 * Aggregates high-level metrics, channel status summaries, urgent 86'd items,
 * and quick-action emergency controls.
 */

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

function initDashboard() {
  renderDashboardStats();
  renderChannelOverview();
  renderUrgentOffList();
  renderRecentAuditFeed();
}

function renderDashboardStats() {
  const menus = window.mockStore.getMenus();
  const groups = window.mockStore.getModifierGroups();
  const outlets = window.mockStore.getOutlets();

  const totalMenu = menus.length;
  const onMenu = menus.filter(m => m.status === 'ON').length;
  const offMenu = menus.filter(m => m.status === 'OFF').length;

  let totalModifiers = 0;
  let offModifiers = 0;
  groups.forEach(g => {
    totalModifiers += g.options.length;
    offModifiers += g.options.filter(o => o.status === 'OFF').length;
  });

  const availabilityRate = totalMenu > 0 ? Math.round((onMenu / totalMenu) * 100) : 100;

  // DOM Elements
  const elTotal = document.getElementById('statTotalMenu');
  const elOn = document.getElementById('statOnMenu');
  const elOff = document.getElementById('statOffMenu');
  const elModOff = document.getElementById('statModOff');
  const elRate = document.getElementById('statAvailabilityRate');
  const elProgress = document.getElementById('statAvailabilityProgress');

  if (elTotal) elTotal.textContent = totalMenu;
  if (elOn) elOn.textContent = onMenu;
  if (elOff) elOff.textContent = offMenu;
  if (elModOff) elModOff.textContent = offModifiers;
  if (elRate) elRate.textContent = `${availabilityRate}%`;
  if (elProgress) elProgress.style.width = `${availabilityRate}%`;
}

function renderChannelOverview() {
  const container = document.getElementById('dashboardChannelContainer');
  if (!container) return;

  const menus = window.mockStore.getMenus();

  const channelStats = [
    { id: 'dine_in', name: 'Dine-In', icon: 'bi-shop', colorClass: 'primary' },
    { id: 'gofood', name: 'GoFood', icon: 'bi-bag', colorClass: 'danger' },
    { id: 'grabfood', name: 'GrabFood', icon: 'bi-bicycle', colorClass: 'success' },
    { id: 'shopeefood', name: 'ShopeeFood', icon: 'bi-truck', colorClass: 'warning text-dark' }
  ];

  container.innerHTML = channelStats.map(ch => {
    const activeCount = menus.filter(m => m.channels && m.channels[ch.id] === true).length;
    const inactiveCount = menus.length - activeCount;

    return `
      <div class="col-6 col-md-3">
        <div class="border rounded-3 p-3 bg-white h-100">
          <div class="d-flex align-items-center justify-content-between mb-2">
            <span class="badge bg-${ch.colorClass} d-flex align-items-center gap-1">
              <i class="bi ${ch.icon}"></i> ${ch.name}
            </span>
            <small class="fw-bold ${inactiveCount > 0 ? 'text-danger' : 'text-success'}">
              ${inactiveCount > 0 ? `${inactiveCount} Nonaktif` : '100% Aktif'}
            </small>
          </div>
          <div class="fs-4 fw-bold text-dark">${activeCount} <span class="fs-6 fw-normal text-muted">/ ${menus.length}</span></div>
          <small class="text-muted">Menu Tersedia di Saluran Ini</small>
        </div>
      </div>
    `;
  }).join('');
}

function renderUrgentOffList() {
  const container = document.getElementById('urgentOffListContainer');
  if (!container) return;

  const offMenus = window.mockStore.getMenus().filter(m => m.status === 'OFF');

  if (offMenus.length === 0) {
    container.innerHTML = `
      <div class="p-4 text-center text-muted">
        <i class="bi bi-check-circle-fill text-success fs-1 mb-2 d-block"></i>
        <div class="fw-bold text-dark">Semua Menu Sedang Aktif!</div>
        <small>Tidak ada item yang berstatus habis (OFF) saat ini.</small>
      </div>
    `;
    return;
  }

  container.innerHTML = offMenus.map(menu => `
    <div class="d-flex align-items-center justify-content-between p-3 border-bottom">
      <div class="d-flex align-items-center gap-3">
        <img src="${menu.image}" class="rounded-3" style="width: 48px; height: 48px; object-fit: cover;" alt="${menu.name}">
        <div>
          <div class="fw-bold text-dark">${menu.name}</div>
          <div class="small text-danger"><i class="bi bi-exclamation-triangle me-1"></i>${menu.offReason || 'Bahan baku habis'}</div>
          <small class="text-muted"><i class="bi bi-clock-history me-1"></i>${menu.offDuration || 'Manual'}</small>
        </div>
      </div>
      <div>
        <button type="button" class="btn btn-sm btn-outline-success rounded-pill px-3 fw-medium" 
          onclick="quickTurnOnMenu('${menu.id}')">
          <i class="bi bi-power me-1"></i>Nyalakan
        </button>
      </div>
    </div>
  `).join('');
}

function quickTurnOnMenu(menuId) {
  const result = window.mockStore.toggleMenuStatus(menuId, 'ON');
  if (result) {
    window.showToast('Menu Diaktifkan', `"${result.menu.name}" sekarang kembali tersedia (ON).`, 'success');
    renderDashboardStats();
    renderChannelOverview();
    renderUrgentOffList();
    renderRecentAuditFeed();
  }
}

function renderRecentAuditFeed() {
  const container = document.getElementById('recentAuditFeedContainer');
  if (!container) return;

  const logs = window.mockStore.getAuditLogs().slice(0, 5);

  if (logs.length === 0) {
    container.innerHTML = `<div class="p-4 text-center text-muted">Belum ada riwayat aktivitas.</div>`;
    return;
  }

  container.innerHTML = logs.map(log => `
    <div class="d-flex align-items-start gap-3 p-3 border-bottom">
      <div class="rounded-circle p-2 ${log.action.includes('ON') ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}">
        <i class="bi ${log.action.includes('ON') ? 'bi-arrow-up-circle' : 'bi-arrow-down-circle'} fs-5"></i>
      </div>
      <div class="flex-grow-1">
        <div class="d-flex align-items-center justify-content-between">
          <span class="fw-bold text-dark fs-6">${log.itemName}</span>
          <small class="text-muted font-monospace">${log.timestamp.split(' ')[1]}</small>
        </div>
        <div class="small text-muted">
          Oleh <span class="fw-medium text-dark">${log.user}</span> (${log.role}) &bull; 
          <span class="fw-medium ${log.action.includes('ON') ? 'text-success' : 'text-danger'}">${log.action}</span>
        </div>
        ${log.reason ? `<div class="small text-muted mt-1 fst-italic">"${log.reason}"</div>` : ''}
      </div>
    </div>
  `).join('');
}

window.quickTurnOnMenu = quickTurnOnMenu;
