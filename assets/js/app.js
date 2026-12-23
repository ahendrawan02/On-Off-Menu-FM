/**
 * DESIGN ON OFF MENU - APPLICATION CORE JAVASCRIPT
 * Handles sidebar toggling, outlet switching, global toasts, and helper utilities.
 */

document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  initOutletSelector();
  initToastContainer();
  initGlobalShortcuts();
  updateSidebarCounters();
  renderDateDisplay();
});

function renderDateDisplay() {
  const el = document.getElementById('currentDateDisplay');
  if (el) {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    el.textContent = now.toLocaleDateString('id-ID', options);
  }
}

function updateSidebarCounters() {
  const offMenuElements = document.querySelectorAll('#sidebarOffMenuCount');
  if (offMenuElements.length > 0) {
    const menus = window.mockStore.getMenus();
    const offCount = menus.filter(m => m.status === 'OFF').length;
    offMenuElements.forEach(el => {
      el.textContent = `${offCount} OFF`;
      if (offCount === 0) {
        el.className = 'badge bg-success rounded-pill';
        el.textContent = 'ALL ON';
      } else {
        el.className = 'badge bg-danger rounded-pill';
      }
    });
  }
}

/**
 * 1. Sidebar Toggling & Responsive Navigation
 */
function initSidebar() {
  const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
  const appSidebar = document.querySelector('.app-sidebar');
  
  if (sidebarToggleBtn && appSidebar) {
    sidebarToggleBtn.addEventListener('click', () => {
      appSidebar.classList.toggle('show');
      
      let backdrop = document.querySelector('.sidebar-backdrop');
      if (appSidebar.classList.contains('show')) {
        if (!backdrop) {
          backdrop = document.createElement('div');
          backdrop.className = 'sidebar-backdrop';
          document.body.appendChild(backdrop);
          backdrop.addEventListener('click', () => {
            appSidebar.classList.remove('show');
            backdrop.remove();
          });
        }
      } else if (backdrop) {
        backdrop.remove();
      }
    });
  }
}

/**
 * 2. Outlet Selector in Topbar
 */
function initOutletSelector() {
  const currentOutlet = window.mockStore.getCurrentOutlet();
  const outletLabelElements = document.querySelectorAll('.current-outlet-name');
  
  outletLabelElements.forEach(el => {
    if (el) el.textContent = currentOutlet.name;
  });

  // Populate Outlet Dropdown in Topbar if exists
  const outletDropdownMenu = document.getElementById('outletDropdownMenu');
  if (outletDropdownMenu) {
    const outlets = window.mockStore.getOutlets();
    outletDropdownMenu.innerHTML = outlets.map(outlet => `
      <li>
        <button class="dropdown-item d-flex align-items-center justify-content-between py-2 ${outlet.id === currentOutlet.id ? 'active' : ''}" 
          onclick="switchOutlet('${outlet.id}')">
          <div>
            <div class="fw-semibold">${outlet.name}</div>
            <small class="text-muted d-block">${outlet.city} &bull; ${outlet.status}</small>
          </div>
          ${outlet.id === currentOutlet.id ? '<i class="bi bi-check2 text-primary fs-5"></i>' : ''}
        </button>
      </li>
    `).join('') + `
      <li><hr class="dropdown-divider"></li>
      <li>
        <a class="dropdown-item text-primary fw-medium" href="outlets.html">
          <i class="bi bi-gear me-2"></i>Kelola Semua Outlet
        </a>
      </li>
    `;
  }
}

function switchOutlet(outletId) {
  window.mockStore.setCurrentOutlet(outletId);
  const outlet = window.mockStore.getCurrentOutlet();
  showToast('Cabang Berhasil Diganti', `Anda sekarang mengelola: ${outlet.name}`, 'info');
  setTimeout(() => {
    window.location.reload();
  }, 400);
}

/**
 * 3. Global Toast Notifications
 */
let toastContainer;

function initToastContainer() {
  toastContainer = document.querySelector('.custom-toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'custom-toast-container';
    document.body.appendChild(toastContainer);
  }
}

function showToast(title, message, type = 'success') {
  if (!toastContainer) initToastContainer();

  const toast = document.createElement('div');
  toast.className = `custom-toast toast-${type}`;
  
  let icon = 'bi-check-circle-fill text-success';
  if (type === 'danger') icon = 'bi-x-circle-fill text-danger';
  if (type === 'warning') icon = 'bi-exclamation-triangle-fill text-warning';
  if (type === 'info') icon = 'bi-info-circle-fill text-primary';

  toast.innerHTML = `
    <i class="bi ${icon} fs-4"></i>
    <div class="flex-grow-1">
      <div class="fw-bold text-dark" style="font-size: 0.9rem;">${title}</div>
      <div class="text-muted" style="font-size: 0.8rem; line-height: 1.35;">${message}</div>
    </div>
    <button type="button" class="btn-close ms-2" style="font-size: 0.65rem;" onclick="this.parentElement.remove()"></button>
  `;

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/**
 * 4. Global Shortcuts & Reset Button
 */
function initGlobalShortcuts() {
  const resetBtn = document.getElementById('resetMockDataBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (confirm('Kembalikan semua data simulasi (Menu, Modifier, Audit Log) ke kondisi awal (default)?')) {
        window.mockStore.resetToDefaults();
        showToast('Data Direset', 'Semua status menu telah kembali ke data default.', 'info');
        setTimeout(() => window.location.reload(), 600);
      }
    });
  }
}

window.showToast = showToast;
window.switchOutlet = switchOutlet;
window.updateSidebarCounters = updateSidebarCounters;
