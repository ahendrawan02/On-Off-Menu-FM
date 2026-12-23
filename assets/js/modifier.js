/**
 * DESIGN ON OFF MENU - MODIFIER & TOPPING MANAGEMENT JAVASCRIPT
 * Handles viewing modifier groups, toggling individual options, calculating impacted menus,
 * and previewing affected dishes.
 */

document.addEventListener('DOMContentLoaded', () => {
  initModifierPage();
});

let modifierSearchQuery = '';

function initModifierPage() {
  renderModifierGroups();
  initModifierSearch();
}

function initModifierSearch() {
  const searchInput = document.getElementById('modifierSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      modifierSearchQuery = e.target.value.toLowerCase().trim();
      renderModifierGroups();
    });
  }
}

function renderModifierGroups() {
  const container = document.getElementById('modifierGroupsContainer');
  if (!container) return;

  const groups = window.mockStore.getModifierGroups();

  container.innerHTML = groups.map(group => {
    const affectedMenus = window.mockStore.getAffectedMenusForGroup(group.id);
    let filteredOptions = group.options;

    if (modifierSearchQuery) {
      filteredOptions = group.options.filter(opt => 
        opt.name.toLowerCase().includes(modifierSearchQuery) ||
        group.name.toLowerCase().includes(modifierSearchQuery)
      );
    }

    if (filteredOptions.length === 0 && modifierSearchQuery) {
      return '';
    }

    const offOptionsCount = group.options.filter(o => o.status === 'OFF').length;

    return `
      <div class="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
        <div class="card-header bg-white border-bottom py-3 px-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div>
            <div class="d-flex align-items-center gap-2">
              <h5 class="fw-bold mb-0 text-dark">${group.name}</h5>
              <span class="badge bg-light text-secondary border rounded-pill">${group.category}</span>
              ${offOptionsCount > 0 
                ? `<span class="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill">${offOptionsCount} Varian Nonaktif</span>` 
                : `<span class="badge bg-success-subtle text-success border border-success-subtle rounded-pill">Semua Varian Aktif</span>`}
            </div>
            <p class="text-muted small mb-0 mt-1">${group.description}</p>
          </div>

          <div class="d-flex align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-outline-primary rounded-pill px-3" 
              onclick="showAffectedMenusModal('${group.id}', '${group.name}')">
              <i class="bi bi-link-45deg me-1"></i>${affectedMenus.length} Menu Terhubung
            </button>
          </div>
        </div>

        <div class="card-body p-0">
          <div class="table-responsive">
            <table class="table custom-table align-middle mb-0">
              <thead>
                <tr>
                  <th style="width: 35%;">Nama Opsi / Varian</th>
                  <th style="width: 20%;">Harga Tambahan</th>
                  <th style="width: 25%;">Status & Keterangan</th>
                  <th style="width: 20%;" class="text-end">Aksi On / Off</th>
                </tr>
              </thead>
              <tbody>
                ${filteredOptions.map(opt => {
                  const isOff = opt.status === 'OFF';
                  return `
                    <tr class="${isOff ? 'is-row-off' : ''}">
                      <td>
                        <div class="fw-semibold text-dark">${opt.name}</div>
                        ${isOff && opt.offReason ? `<div class="small text-danger"><i class="bi bi-exclamation-triangle me-1"></i>${opt.offReason}</div>` : ''}
                      </td>
                      <td class="fw-bold text-dark">
                        ${opt.price > 0 ? window.mockStore.formatRupiah(opt.price) : '<span class="text-muted fw-normal">Gratis (+Rp 0)</span>'}
                      </td>
                      <td>
                        ${isOff 
                          ? `<span class="badge-status badge-status-off"><span class="dot"></span>Nonaktif (OFF)</span>` 
                          : `<span class="badge-status badge-status-on"><span class="dot"></span>Aktif (ON)</span>`}
                      </td>
                      <td class="text-end">
                        <label class="status-switch">
                          <input type="checkbox" ${!isOff ? 'checked' : ''} 
                            onchange="handleModifierToggle('${group.id}', '${opt.id}', '${opt.name}', this.checked)">
                          <div class="switch-slider">
                            <span class="switch-text-on">ON</span>
                            <span class="switch-text-off">OFF</span>
                            <div class="switch-thumb"><i class="bi ${!isOff ? 'bi-check-lg' : 'bi-x'}"></i></div>
                          </div>
                        </label>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function handleModifierToggle(groupId, optionId, optionName, isTurningOn) {
  let reason = null;
  if (!isTurningOn) {
    reason = prompt(`Masukkan alasan penonaktifan opsi "${optionName}":`, 'Stok bahan baku modifier habis');
    if (reason === null) {
      // User cancelled
      renderModifierGroups();
      return;
    }
  }

  const result = window.mockStore.toggleModifierOption(groupId, optionId, isTurningOn ? 'ON' : 'OFF', reason);
  if (result) {
    const actionText = isTurningOn ? 'Diaktifkan (ON)' : 'Dinonaktifkan (OFF)';
    const toastType = isTurningOn ? 'success' : 'warning';
    
    window.showToast(
      `Modifier ${actionText}`,
      `Opsi "${optionName}" sekarang ${isTurningOn ? 'tersedia' : 'tidak tersedia'}. Mempengaruhi ${result.affectedCount} menu.`,
      toastType
    );
    renderModifierGroups();
  }
}

function showAffectedMenusModal(groupId, groupName) {
  const affected = window.mockStore.getAffectedMenusForGroup(groupId);
  const modalEl = document.getElementById('affectedMenusModal');
  if (!modalEl) return;

  document.getElementById('affectedGroupModalTitle').textContent = groupName;
  document.getElementById('affectedCountBadge').textContent = `${affected.length} Menu Terkait`;

  const listContainer = document.getElementById('affectedMenusList');
  if (affected.length === 0) {
    listContainer.innerHTML = `<div class="text-center py-4 text-muted">Belum ada menu yang menggunakan grup modifier ini.</div>`;
  } else {
    listContainer.innerHTML = affected.map(menu => `
      <div class="d-flex align-items-center justify-content-between p-2 rounded border mb-2 bg-white">
        <div class="d-flex align-items-center gap-3">
          <img src="${menu.image}" class="rounded" style="width: 44px; height: 44px; object-fit: cover;" alt="${menu.name}">
          <div>
            <div class="fw-semibold text-dark">${menu.name}</div>
            <small class="text-muted">${menu.sku} &bull; ${window.mockStore.formatRupiah(menu.price)}</small>
          </div>
        </div>
        <div>
          ${menu.status === 'ON' 
            ? `<span class="badge-status badge-status-on"><span class="dot"></span>ON</span>` 
            : `<span class="badge-status badge-status-off"><span class="dot"></span>OFF</span>`}
        </div>
      </div>
    `).join('');
  }

  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

window.handleModifierToggle = handleModifierToggle;
window.showAffectedMenusModal = showAffectedMenusModal;
