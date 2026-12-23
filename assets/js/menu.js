/**
 * DESIGN ON OFF MENU - MENU MANAGEMENT JAVASCRIPT
 * Handles real-time search, category & channel filters, Grid/List view switching,
 * single & bulk ON/OFF toggling with auto-reset durations and reasons, and audit logging.
 */

document.addEventListener('DOMContentLoaded', () => {
  initMenuPage();
});

let currentView = 'grid'; // 'grid' | 'table'
let currentCategory = 'cat-all';
let currentStatusFilter = 'all'; // 'all' | 'ON' | 'OFF'
let currentChannelFilter = 'all'; // 'all' | 'dine_in' | 'gofood' | 'grabfood' | 'shopeefood'
let searchQuery = '';
let selectedMenuIds = new Set();
let pendingMenuToTurnOff = null;

function initMenuPage() {
  renderCategoryTabs();
  renderMenus();
  initViewSwitchers();
  initSearchAndFilters();
  initBulkActions();
  initTurnOffModal();
}

/**
 * 1. Category Tabs
 */
function renderCategoryTabs() {
  const container = document.getElementById('categoryTabsContainer');
  if (!container) return;

  const categories = window.mockStore.getCategories();
  const menus = window.mockStore.getMenus();

  container.innerHTML = categories.map(cat => {
    const count = cat.id === 'cat-all' 
      ? menus.length 
      : menus.filter(m => m.category === cat.id).length;
    const isActive = cat.id === currentCategory;

    return `
      <button type="button" class="btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline-secondary'} rounded-pill px-3 py-1 fw-medium" 
        onclick="setCategoryFilter('${cat.id}')">
        <i class="bi ${cat.icon} me-1"></i>${cat.name}
        <span class="badge ${isActive ? 'bg-white text-primary' : 'bg-light text-dark'} rounded-pill ms-1">${count}</span>
      </button>
    `;
  }).join('');
}

function setCategoryFilter(categoryId) {
  currentCategory = categoryId;
  renderCategoryTabs();
  renderMenus();
}

/**
 * 2. Search & Filters
 */
function initSearchAndFilters() {
  const searchInput = document.getElementById('menuSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.toLowerCase().trim();
      renderMenus();
    });
  }

  const statusFilterSelect = document.getElementById('statusFilterSelect');
  if (statusFilterSelect) {
    statusFilterSelect.addEventListener('change', (e) => {
      currentStatusFilter = e.target.value;
      renderMenus();
    });
  }

  const channelFilterSelect = document.getElementById('channelFilterSelect');
  if (channelFilterSelect) {
    channelFilterSelect.addEventListener('change', (e) => {
      currentChannelFilter = e.target.value;
      renderMenus();
    });
  }
}

/**
 * 3. View Switcher (Grid vs Table)
 */
function initViewSwitchers() {
  const btnGridView = document.getElementById('btnGridView');
  const btnTableView = document.getElementById('btnTableView');

  if (btnGridView && btnTableView) {
    btnGridView.addEventListener('click', () => {
      currentView = 'grid';
      btnGridView.classList.add('active');
      btnTableView.classList.remove('active');
      document.getElementById('menuGridContainer').classList.remove('d-none');
      document.getElementById('menuTableContainer').classList.add('d-none');
    });

    btnTableView.addEventListener('click', () => {
      currentView = 'table';
      btnTableView.classList.add('active');
      btnGridView.classList.remove('active');
      document.getElementById('menuGridContainer').classList.add('d-none');
      document.getElementById('menuTableContainer').classList.remove('d-none');
    });
  }
}

/**
 * 4. Filter Logic & Rendering
 */
function getFilteredMenus() {
  let list = window.mockStore.getMenus();

  if (currentCategory !== 'cat-all') {
    list = list.filter(m => m.category === currentCategory);
  }

  if (currentStatusFilter !== 'all') {
    list = list.filter(m => m.status === currentStatusFilter);
  }

  if (currentChannelFilter !== 'all') {
    list = list.filter(m => m.channels && m.channels[currentChannelFilter] === true);
  }

  if (searchQuery) {
    list = list.filter(m => 
      m.name.toLowerCase().includes(searchQuery) || 
      m.sku.toLowerCase().includes(searchQuery) ||
      (m.description && m.description.toLowerCase().includes(searchQuery))
    );
  }

  return list;
}

function renderMenus() {
  const menus = getFilteredMenus();
  renderCounters();
  renderGridView(menus);
  renderTableView(menus);
  updateBulkBar();
}

function renderCounters() {
  const allMenus = window.mockStore.getMenus();
  const onCount = allMenus.filter(m => m.status === 'ON').length;
  const offCount = allMenus.filter(m => m.status === 'OFF').length;

  const countTotalEl = document.getElementById('countTotalMenu');
  const countOnEl = document.getElementById('countOnMenu');
  const countOffEl = document.getElementById('countOffMenu');

  if (countTotalEl) countTotalEl.textContent = allMenus.length;
  if (countOnEl) countOnEl.textContent = onCount;
  if (countOffEl) countOffEl.textContent = offCount;
  if (window.updateSidebarCounters) window.updateSidebarCounters();
}

function renderGridView(menus) {
  const container = document.getElementById('menuGridContainer');
  if (!container) return;

  if (menus.length === 0) {
    container.innerHTML = `
      <div class="col-12 py-5 text-center">
        <div class="text-muted mb-2"><i class="bi bi-search fs-1"></i></div>
        <h5 class="fw-bold text-dark">Tidak ada menu yang sesuai kriteria</h5>
        <p class="text-muted small">Coba ubah kata kunci pencarian atau sesuaikan filter kategori dan status.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = menus.map(menu => {
    const isChecked = selectedMenuIds.has(menu.id);
    const isOff = menu.status === 'OFF';
    
    // Status Badge
    let statusBadge = '';
    if (!isOff) {
      statusBadge = `<span class="badge-status badge-status-on"><span class="dot"></span>Tersedia (ON)</span>`;
    } else {
      statusBadge = `<span class="badge-status badge-status-off"><span class="dot"></span>Habis (OFF)</span>`;
    }

    return `
      <div class="col-12 col-md-6 col-xl-4 col-xxl-3 mb-4">
        <div class="menu-card ${isOff ? 'is-off' : ''}">
          <div class="menu-card-img-wrapper">
            <img src="${menu.image}" class="menu-card-img" alt="${menu.name}" loading="lazy">
            <div class="menu-card-overlay-badge">
              ${statusBadge}
            </div>
            <input type="checkbox" class="menu-card-select-checkbox item-select-check" 
              data-id="${menu.id}" ${isChecked ? 'checked' : ''} onchange="toggleItemSelect('${menu.id}', this.checked)">
          </div>

          <div class="menu-card-body">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <span class="menu-card-category">${getCategoryName(menu.category)}</span>
              <small class="text-muted fw-semibold">${menu.sku}</small>
            </div>
            <h5 class="menu-card-title">${menu.name}</h5>
            <p class="menu-card-desc">${menu.description || '-'}</p>

            ${isOff ? `
              <div class="menu-off-alert-box mb-3">
                <div class="fw-bold"><i class="bi bi-exclamation-octagon me-1"></i>${menu.offReason || 'Bahan baku habis'}</div>
                <div class="small mt-1 opacity-80"><i class="bi bi-clock-history me-1"></i>Durasi: ${menu.offDuration || 'Manual'}</div>
              </div>
            ` : ''}

            <!-- Saluran / Channels Active -->
            <div class="mt-auto pt-2">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <small class="text-muted fw-semibold">Status Saluran Pengantaran:</small>
              </div>
              <div class="d-flex gap-1 flex-wrap">
                <button type="button" class="channel-switch ${menu.channels.dine_in ? 'active' : 'inactive'}" 
                  onclick="toggleChannelDirect('${menu.id}', 'dine_in', ${!menu.channels.dine_in})" title="Klik untuk On/Off Dine-In">
                  <i class="bi bi-shop"></i> Dine-In
                </button>
                <button type="button" class="channel-switch ${menu.channels.gofood ? 'active' : 'inactive'}" 
                  onclick="toggleChannelDirect('${menu.id}', 'gofood', ${!menu.channels.gofood})" title="Klik untuk On/Off GoFood">
                  <i class="bi bi-bag"></i> GoFood
                </button>
                <button type="button" class="channel-switch ${menu.channels.grabfood ? 'active' : 'inactive'}" 
                  onclick="toggleChannelDirect('${menu.id}', 'grabfood', ${!menu.channels.grabfood})" title="Klik untuk On/Off GrabFood">
                  <i class="bi bi-bicycle"></i> GrabFood
                </button>
                <button type="button" class="channel-switch ${menu.channels.shopeefood ? 'active' : 'inactive'}" 
                  onclick="toggleChannelDirect('${menu.id}', 'shopeefood', ${!menu.channels.shopeefood})" title="Klik untuk On/Off ShopeeFood">
                  <i class="bi bi-truck"></i> ShopeeFood
                </button>
              </div>
            </div>
          </div>

          <div class="menu-card-footer">
            <span class="menu-card-price">${window.mockStore.formatRupiah(menu.price)}</span>
            
            <!-- Modern Switch Button -->
            <label class="status-switch" title="Ubah ketersediaan menu">
              <input type="checkbox" ${!isOff ? 'checked' : ''} onchange="handleMenuToggleSwitch('${menu.id}', this.checked)">
              <div class="switch-slider">
                <span class="switch-text-on">ON</span>
                <span class="switch-text-off">OFF</span>
                <div class="switch-thumb">
                  <i class="bi ${!isOff ? 'bi-check-lg' : 'bi-x'}"></i>
                </div>
              </div>
            </label>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderTableView(menus) {
  const tbody = document.getElementById('menuTableBody');
  if (!tbody) return;

  if (menus.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-5 text-muted">
          <i class="bi bi-inbox fs-2 d-block mb-2"></i>
          Tidak ada data menu yang cocok dengan filter
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = menus.map(menu => {
    const isChecked = selectedMenuIds.has(menu.id);
    const isOff = menu.status === 'OFF';

    return `
      <tr class="${isOff ? 'is-row-off' : ''}">
        <td style="width: 40px;" class="text-center">
          <input type="checkbox" class="form-check-input item-select-check" 
            data-id="${menu.id}" ${isChecked ? 'checked' : ''} onchange="toggleItemSelect('${menu.id}', this.checked)">
        </td>
        <td style="width: 60px;">
          <img src="${menu.image}" class="table-thumb" alt="${menu.name}">
        </td>
        <td>
          <div class="fw-bold text-dark">${menu.name}</div>
          <div class="small text-muted">${menu.sku} &bull; ${getCategoryName(menu.category)}</div>
          ${isOff ? `<div class="small text-danger mt-1"><i class="bi bi-info-circle me-1"></i>${menu.offReason}</div>` : ''}
        </td>
        <td class="fw-bold text-dark">
          ${window.mockStore.formatRupiah(menu.price)}
        </td>
        <td>
          <div class="d-flex gap-1">
            <span class="channel-pill dinein ${menu.channels.dine_in ? '' : 'off'}" title="Dine-in"><i class="bi bi-shop"></i></span>
            <span class="channel-pill gofood ${menu.channels.gofood ? '' : 'off'}" title="GoFood"><i class="bi bi-bag"></i></span>
            <span class="channel-pill grabfood ${menu.channels.grabfood ? '' : 'off'}" title="GrabFood"><i class="bi bi-bicycle"></i></span>
            <span class="channel-pill shopeefood ${menu.channels.shopeefood ? '' : 'off'}" title="ShopeeFood"><i class="bi bi-truck"></i></span>
          </div>
        </td>
        <td>
          ${isOff 
            ? `<span class="badge-status badge-status-off"><span class="dot"></span>OFF (${menu.offDuration || 'Manual'})</span>`
            : `<span class="badge-status badge-status-on"><span class="dot"></span>ON (Tersedia)</span>`}
        </td>
        <td class="text-end">
          <label class="status-switch me-2">
            <input type="checkbox" ${!isOff ? 'checked' : ''} onchange="handleMenuToggleSwitch('${menu.id}', this.checked)">
            <div class="switch-slider">
              <span class="switch-text-on">ON</span>
              <span class="switch-text-off">OFF</span>
              <div class="switch-thumb"><i class="bi ${!isOff ? 'bi-check-lg' : 'bi-x'}"></i></div>
            </div>
          </label>
        </td>
      </tr>
    `;
  }).join('');
}

function getCategoryName(catId) {
  const cat = window.mockStore.getCategories().find(c => c.id === catId);
  return cat ? cat.name : catId;
}

/**
 * 5. Menu Status Toggle & Turn-OFF Modal
 */
function handleMenuToggleSwitch(menuId, isTurningOn) {
  if (isTurningOn) {
    // Direct Turn ON
    const result = window.mockStore.toggleMenuStatus(menuId, 'ON');
    if (result) {
      window.showToast('Menu Diaktifkan (ON)', `"${result.menu.name}" sekarang berstatus TERSEDIA di semua saluran.`, 'success');
      renderMenus();
    }
  } else {
    // Open Turn-OFF Configuration Modal
    openTurnOffModal(menuId);
  }
}

function openTurnOffModal(menuId) {
  pendingMenuToTurnOff = window.mockStore.getMenuById(menuId);
  if (!pendingMenuToTurnOff) return;

  const modalEl = document.getElementById('turnOffModal');
  if (!modalEl) return;

  // Set modal fields
  document.getElementById('modalMenuTitle').textContent = pendingMenuToTurnOff.name;
  document.getElementById('modalMenuSku').textContent = pendingMenuToTurnOff.sku;
  document.getElementById('offReasonSelect').value = 'Bahan Baku Habis';
  document.getElementById('customOffReasonInput').value = '';
  document.getElementById('customOffReasonContainer').classList.add('d-none');
  
  // Set default duration radio
  const defaultRadio = document.querySelector('input[name="offDurationRadio"][value="Otomatis Reset Besok Pukul 06:00"]');
  if (defaultRadio) defaultRadio.checked = true;

  const modal = new bootstrap.Modal(modalEl);
  modal.show();
}

function initTurnOffModal() {
  const reasonSelect = document.getElementById('offReasonSelect');
  if (reasonSelect) {
    reasonSelect.addEventListener('change', (e) => {
      const customContainer = document.getElementById('customOffReasonContainer');
      if (e.target.value === 'Lainnya') {
        customContainer.classList.remove('d-none');
      } else {
        customContainer.classList.add('d-none');
      }
    });
  }

  const confirmBtn = document.getElementById('btnConfirmTurnOff');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      if (!pendingMenuToTurnOff) return;

      const reasonSelectVal = document.getElementById('offReasonSelect').value;
      const customReasonVal = document.getElementById('customOffReasonInput').value.trim();
      const finalReason = reasonSelectVal === 'Lainnya' && customReasonVal ? customReasonVal : reasonSelectVal;

      const durationRadio = document.querySelector('input[name="offDurationRadio"]:checked');
      const finalDuration = durationRadio ? durationRadio.value : 'Manual';

      const result = window.mockStore.toggleMenuStatus(pendingMenuToTurnOff.id, 'OFF', finalReason, finalDuration);
      
      const modalEl = document.getElementById('turnOffModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      if (result) {
        window.showToast('Menu Dinonaktifkan (OFF)', `"${result.menu.name}" berstatus HABIS (${finalDuration}).`, 'danger');
        renderMenus();
      }
    });
  }

  // Handle cancel (revert toggle switch without action)
  const modalEl = document.getElementById('turnOffModal');
  if (modalEl) {
    modalEl.addEventListener('hidden.bs.modal', () => {
      renderMenus(); // Re-render to ensure switches reflect state accurately
    });
  }
}

/**
 * 6. Channel Specific Toggle
 */
function toggleChannelDirect(menuId, channelKey, isEnabled) {
  const result = window.mockStore.toggleMenuChannel(menuId, channelKey, isEnabled);
  if (result) {
    const channelMeta = window.CHANNELS.find(c => c.id === channelKey);
    const channelName = channelMeta ? channelMeta.name : channelKey;
    const statusText = isEnabled ? 'DIAKTIFKAN' : 'DINONAKTIFKAN';
    const toastType = isEnabled ? 'success' : 'warning';

    window.showToast(
      `Saluran ${channelName} Diubah`,
      `Menu "${result.menu.name}" ${statusText} pada pengantaran ${channelName}.`,
      toastType
    );
    renderMenus();
  }
}

/**
 * 7. Bulk Actions
 */
function initBulkActions() {
  const selectAllCheckbox = document.getElementById('selectAllMenuCheckbox');
  if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener('change', (e) => {
      const filtered = getFilteredMenus();
      if (e.target.checked) {
        filtered.forEach(m => selectedMenuIds.add(m.id));
      } else {
        selectedMenuIds.clear();
      }
      renderMenus();
    });
  }

  const btnBulkTurnOn = document.getElementById('btnBulkTurnOn');
  if (btnBulkTurnOn) {
    btnBulkTurnOn.addEventListener('click', () => {
      if (selectedMenuIds.size === 0) return;
      const count = window.mockStore.bulkToggleMenu(Array.from(selectedMenuIds), 'ON');
      window.showToast('Aksi Massal Berhasil', `${count} menu berhasil diaktifkan kembali.`, 'success');
      selectedMenuIds.clear();
      renderMenus();
    });
  }

  const btnBulkTurnOff = document.getElementById('btnBulkTurnOff');
  if (btnBulkTurnOff) {
    btnBulkTurnOff.addEventListener('click', () => {
      if (selectedMenuIds.size === 0) return;
      const count = window.mockStore.bulkToggleMenu(
        Array.from(selectedMenuIds), 
        'OFF', 
        'Penonaktifan Massal oleh Staff', 
        'Otomatis Reset Besok Pukul 06:00'
      );
      window.showToast('Aksi Massal Berhasil', `${count} menu berhasil dinonaktifkan sementara.`, 'danger');
      selectedMenuIds.clear();
      renderMenus();
    });
  }

  const btnClearSelection = document.getElementById('btnClearSelection');
  if (btnClearSelection) {
    btnClearSelection.addEventListener('click', () => {
      selectedMenuIds.clear();
      renderMenus();
    });
  }
}

function toggleItemSelect(menuId, isChecked) {
  if (isChecked) {
    selectedMenuIds.add(menuId);
  } else {
    selectedMenuIds.delete(menuId);
  }
  updateBulkBar();
}

function updateBulkBar() {
  const bulkBar = document.getElementById('bulkActionBar');
  const countBadge = document.getElementById('bulkSelectedCount');
  
  if (bulkBar && countBadge) {
    countBadge.textContent = selectedMenuIds.size;
    if (selectedMenuIds.size > 0) {
      bulkBar.classList.add('show');
    } else {
      bulkBar.classList.remove('show');
    }
  }

  // Update master select-all state
  const selectAllCheckbox = document.getElementById('selectAllMenuCheckbox');
  if (selectAllCheckbox) {
    const filtered = getFilteredMenus();
    selectAllCheckbox.checked = filtered.length > 0 && filtered.every(m => selectedMenuIds.has(m.id));
  }
}

window.setCategoryFilter = setCategoryFilter;
window.handleMenuToggleSwitch = handleMenuToggleSwitch;
window.toggleChannelDirect = toggleChannelDirect;
window.toggleItemSelect = toggleItemSelect;
