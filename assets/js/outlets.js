/**
 * DESIGN ON OFF MENU - OUTLETS MANAGEMENT JAVASCRIPT
 * Displays branch cards, operational hours, active/off menu metrics per branch,
 * and allows switching the active branch workspace.
 */

document.addEventListener('DOMContentLoaded', () => {
  renderOutletsPage();
});

function renderOutletsPage() {
  const container = document.getElementById('outletsGridContainer');
  if (!container) return;

  const outlets = window.mockStore.getOutlets();
  const currentOutlet = window.mockStore.getCurrentOutlet();
  const menus = window.mockStore.getMenus();

  container.innerHTML = outlets.map(outlet => {
    const isCurrent = outlet.id === currentOutlet.id;
    // Calculate demo menu metrics
    const onCount = isCurrent ? menus.filter(m => m.status === 'ON').length : Math.floor(menus.length * 0.8);
    const offCount = isCurrent ? menus.filter(m => m.status === 'OFF').length : menus.length - onCount;

    return `
      <div class="col-12 col-md-6 col-xl-6 mb-4">
        <div class="card border-0 shadow-sm rounded-4 h-100 ${isCurrent ? 'border-primary border-2 shadow' : ''}">
          <div class="card-body p-4 d-flex flex-column">
            
            <div class="d-flex align-items-start justify-content-between mb-3">
              <div>
                <div class="d-flex align-items-center gap-2 mb-1">
                  <h4 class="fw-bold mb-0 text-dark">${outlet.name}</h4>
                  ${isCurrent ? '<span class="badge bg-primary rounded-pill px-3">Sedang Dikelola</span>' : ''}
                </div>
                <div class="text-muted small"><i class="bi bi-geo-alt me-1"></i>${outlet.city}</div>
              </div>

              <span class="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-3 py-2">
                <span class="status-indicator-dot online me-1"></span>${outlet.status}
              </span>
            </div>

            <p class="text-secondary small mb-3">
              <i class="bi bi-building me-1"></i>${outlet.address}<br>
              <i class="bi bi-telephone me-1"></i>${outlet.phone} &bull; <i class="bi bi-clock me-1"></i>${outlet.operatingHours}
            </p>

            <div class="p-3 bg-light rounded-3 mb-4">
              <div class="row text-center g-2">
                <div class="col-6 border-end">
                  <div class="fs-4 fw-bold text-success">${onCount}</div>
                  <div class="small text-muted fw-semibold">Menu Tersedia</div>
                </div>
                <div class="col-6">
                  <div class="fs-4 fw-bold text-danger">${offCount}</div>
                  <div class="small text-muted fw-semibold">Menu Habis (OFF)</div>
                </div>
              </div>
            </div>

            <div class="mt-auto d-flex align-items-center justify-content-between pt-2">
              <div class="small text-muted">
                PIC: <strong class="text-dark">${outlet.manager}</strong>
              </div>
              <div>
                ${isCurrent ? `
                  <a href="menu-management.html" class="btn btn-primary rounded-pill px-4 fw-semibold">
                    <i class="bi bi-sliders me-1"></i>Kelola Menu Cabang
                  </a>
                ` : `
                  <button type="button" class="btn btn-outline-primary rounded-pill px-4 fw-semibold" 
                    onclick="selectAndSwitchOutlet('${outlet.id}')">
                    Pilih Cabang Ini
                  </button>
                `}
              </div>
            </div>

          </div>
        </div>
      </div>
    `;
  }).join('');
}

function selectAndSwitchOutlet(outletId) {
  window.mockStore.setCurrentOutlet(outletId);
  const outlet = window.mockStore.getCurrentOutlet();
  window.showToast('Cabang Dipilih', `Berhasil berpindah ke ${outlet.name}. Mengarahkan ke menu...`, 'success');
  setTimeout(() => {
    window.location.href = 'menu-management.html';
  }, 600);
}

window.selectAndSwitchOutlet = selectAndSwitchOutlet;
