/**
 * REFERENCE APP LOGIC - FOODMASTER STYLE
 * Implements the exact UX flow from the uploaded references:
 * 1. Screen 1: Welcome & Photo Upload Screen
 * 2. Screen 2: Core Menu & Variasi On/Off List with Progress, Segmented Tabs, Channel Pills, Recommendations
 * 3. Screen 3: Success Completion Screen with PDF Audit Download
 * 4. Screen 4: Session Locked Screen
 * 5. Screen 5: Invalid Link / Support Screen
 */

document.addEventListener('DOMContentLoaded', () => {
  initReferenceApp();
});

let currentSegment = 'menu'; // 'menu' | 'variasi'
let currentChannel = 'all'; // 'all' | 'gofood' | 'grabfood' | 'shopeefood'
let currentFilter = 'all'; // 'all' | 'uncompleted' | 'completed'
let searchQuery = '';
let currentRestoFilter = 'all';

function initReferenceApp() {
  renderProgressHeader();
  renderChannelTabs();
  renderSegmentedTabs();
  renderFilterChips();
  renderList();
  initSearch();
  initBottomBar();
}

/**
 * 1. Progress Banner & Autosave indicator
 */
function renderProgressHeader() {
  const menus = window.mockStore.getMenus();
  const variasi = window.mockStore.getVariasi();
  const total = menus.length + variasi.length;
  
  const completedCount = menus.filter(m => m.status === 'ON').length + variasi.filter(v => v.status === 'ON').length;
  const remainingCount = total - completedCount;
  const percentage = Math.round((completedCount / total) * 100);

  const elCompleted = document.getElementById('progressCompletedCount');
  const elTotal = document.getElementById('progressTotalCount');
  const elRemaining = document.getElementById('progressRemainingCount');
  const elPercent = document.getElementById('progressPercentText');
  const elBar = document.getElementById('progressBarFill');

  if (elCompleted) elCompleted.textContent = completedCount;
  if (elTotal) elTotal.textContent = total;
  if (elRemaining) elRemaining.textContent = remainingCount;
  if (elPercent) elPercent.textContent = `${percentage}% selesai`;
  if (elBar) elBar.style.width = `${percentage}%`;
}

/**
 * 2. Channel Tabs (GoFood, GrabFood, ShopeeFood)
 */
function renderChannelTabs() {
  const container = document.getElementById('channelTabsContainer');
  if (!container) return;

  const menus = window.mockStore.getMenus();
  const gofoodCount = menus.filter(m => m.channels.gofood).length;
  const grabfoodCount = menus.filter(m => m.channels.grabfood).length;
  const shopeefoodCount = menus.filter(m => m.channels.shopeefood).length;

  container.innerHTML = `
    <button type="button" class="ref-channel-pill ${currentChannel === 'gofood' ? 'active-gofood' : ''}" onclick="selectChannel('gofood')">
      <span class="dot" style="background: var(--channel-gofood);"></span>
      <span>GoFood</span>
      <span class="count">${gofoodCount}</span>
    </button>
    <button type="button" class="ref-channel-pill ${currentChannel === 'grabfood' ? 'active-grabfood' : ''}" onclick="selectChannel('grabfood')">
      <span class="dot" style="background: var(--channel-grabfood);"></span>
      <span>GrabFood</span>
      <span class="count">${grabfoodCount}</span>
    </button>
    <button type="button" class="ref-channel-pill ${currentChannel === 'shopeefood' ? 'active-shopeefood' : ''}" onclick="selectChannel('shopeefood')">
      <span class="dot" style="background: var(--channel-shopeefood);"></span>
      <span>ShopeeFood</span>
      <span class="count">${shopeefoodCount}</span>
    </button>
  `;
}

function selectChannel(ch) {
  currentChannel = currentChannel === ch ? 'all' : ch;
  renderChannelTabs();
  renderList();
}

/**
 * 3. Segmented Control Switcher (Menu vs Variasi)
 */
function renderSegmentedTabs() {
  const btnMenu = document.getElementById('btnSegmentMenu');
  const btnVariasi = document.getElementById('btnSegmentVariasi');

  if (btnMenu && btnVariasi) {
    btnMenu.onclick = () => {
      currentSegment = 'menu';
      btnMenu.classList.add('active');
      btnVariasi.classList.remove('active');
      renderList();
    };

    btnVariasi.onclick = () => {
      currentSegment = 'variasi';
      btnVariasi.classList.add('active');
      btnMenu.classList.remove('active');
      renderList();
    };
  }
}

/**
 * 4. Filter Chips Row
 */
function renderFilterChips() {
  const container = document.getElementById('filterChipsContainer');
  if (!container) return;

  const menus = window.mockStore.getMenus();
  const variasi = window.mockStore.getVariasi();
  const items = currentSegment === 'menu' ? menus : variasi;
  const uncompleted = items.filter(i => i.status === 'OFF').length;

  container.innerHTML = `
    <div class="dropdown">
      <button class="ref-chip dropdown-toggle" type="button" data-bs-toggle="dropdown">
        <i class="bi bi-shop me-1"></i>${currentRestoFilter === 'all' ? 'Semua Resto' : currentRestoFilter}
      </button>
      <ul class="dropdown-menu shadow border-0 py-2 small">
        <li><button class="dropdown-item ${currentRestoFilter === 'all' ? 'active' : ''}" onclick="filterResto('all')">Semua Resto</button></li>
        <li><button class="dropdown-item ${currentRestoFilter === 'Fatmawati' ? 'active' : ''}" onclick="filterResto('Fatmawati')">Fatmawati (Jakarta)</button></li>
        <li><button class="dropdown-item ${currentRestoFilter === 'Gwalk' ? 'active' : ''}" onclick="filterResto('Gwalk')">Gwalk (Surabaya)</button></li>
      </ul>
    </div>

    <button class="ref-chip ${currentFilter === 'all' ? 'active-red' : ''}" onclick="setFilter('all')">
      Semua (${items.length})
    </button>

    <button class="ref-chip ${currentFilter === 'uncompleted' ? 'active-red' : ''}" onclick="setFilter('uncompleted')">
      <span class="status-indicator-dot offline me-1"></span>Belum Selesai / Habis (${uncompleted})
    </button>

    <button class="ref-chip ${currentFilter === 'completed' ? 'active-red' : ''}" onclick="setFilter('completed')">
      <span class="status-indicator-dot online me-1"></span>Tersedia / Selesai (${items.length - uncompleted})
    </button>
  `;
}

function filterResto(resto) {
  currentRestoFilter = resto;
  renderFilterChips();
  renderList();
}

function setFilter(filter) {
  currentFilter = filter;
  renderFilterChips();
  renderList();
}

/**
 * 5. Search
 */
function initSearch() {
  const input = document.getElementById('searchInput');
  if (input) {
    input.addEventListener('input', (e) => {
      searchQuery = e.target.value.toLowerCase().trim();
      renderList();
    });
  }
}

/**
 * 6. Main List Rendering (Matching Image 2)
 */
function renderList() {
  const container = document.getElementById('menuListContainer');
  if (!container) return;

  renderProgressHeader();
  renderFilterChips();

  let items = currentSegment === 'menu' ? window.mockStore.getMenus() : window.mockStore.getVariasi();

  // Filter Resto
  if (currentRestoFilter !== 'all') {
    items = items.filter(i => i.outlet === currentRestoFilter);
  }

  // Filter Status
  if (currentFilter === 'uncompleted') {
    items = items.filter(i => i.status === 'OFF');
  } else if (currentFilter === 'completed') {
    items = items.filter(i => i.status === 'ON');
  }

  // Filter Channel (if on menu segment)
  if (currentSegment === 'menu' && currentChannel !== 'all') {
    items = items.filter(i => i.channels && i.channels[currentChannel] === true);
  }

  // Search
  if (searchQuery) {
    items = items.filter(i => 
      i.name.toLowerCase().includes(searchQuery) || 
      (i.groupName && i.groupName.toLowerCase().includes(searchQuery))
    );
  }

  if (items.length === 0) {
    container.innerHTML = `
      <div class="text-center py-5 text-muted">
        <i class="bi bi-search fs-2 mb-2 d-block"></i>
        <div class="fw-bold">Tidak ada item yang sesuai</div>
        <small class="text-secondary">Coba ubah kata kunci atau sesuaikan filter.</small>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(item => {
    const isOff = item.status === 'OFF';
    const isMenu = currentSegment === 'menu';

    return `
      <div class="ref-menu-row ${isOff ? 'is-off' : ''}" id="row-${item.id}">
        <div class="ref-menu-main">
          
          <div class="ref-menu-info">
            <div class="ref-menu-title">
              <span>${item.name}</span>
              ${item.isAuto ? '<span class="ref-badge-auto">Auto</span>' : ''}
            </div>
            
            <div class="ref-menu-outlet">
              <i class="bi bi-geo-alt me-1"></i>${item.outlet} &bull; ${item.category || item.groupName}
            </div>
            
            <div class="ref-menu-meta">
              Online: ${window.mockStore.formatRupiah(item.onlinePrice)}
              ${isMenu ? `&bull; <span class="d-inline-flex gap-1 ms-1 align-items-center">
                <span class="status-indicator-dot ${item.channels.gofood ? 'online' : 'offline'}" title="GoFood"></span>
                <span class="status-indicator-dot ${item.channels.grabfood ? 'online' : 'offline'}" title="GrabFood"></span>
                <span class="status-indicator-dot ${item.channels.shopeefood ? 'online' : 'offline'}" title="ShopeeFood"></span>
              </span>` : ''}
            </div>
          </div>

          <div class="ref-menu-actions">
            <!-- Price Display (Styled like reference) -->
            <div class="ref-price-badge ${isOff ? 'highlight' : ''}">
              ${window.mockStore.formatRupiah(item.offlinePrice)}
            </div>

            <!-- Action Button (Toggle / Checkmark) -->
            <button type="button" class="ref-action-toggle-btn ${isOff ? 'btn-checked-red' : 'btn-on'}" 
              onclick="toggleItemStatus('${item.id}', '${item.status}')" title="${isOff ? 'Menu Dinonaktifkan (Klik untuk aktifkan)' : 'Menu Aktif (Klik untuk matikan)'}">
              <i class="bi ${isOff ? 'bi-x-lg' : 'bi-check-lg'}"></i>
            </button>
          </div>

        </div>

        <!-- If OFF or has Recommendation (Image 2 style) -->
        ${isOff ? `
          <div class="ref-alert-recom-box">
            <div class="d-flex align-items-center justify-content-between">
              <div>
                <i class="bi bi-lightning-charge-fill text-warning me-1"></i>
                <strong>Status: Dinonaktifkan (OFF)</strong>
              </div>
              <small class="text-danger fw-semibold">Tidak Tersedia</small>
            </div>
            <div class="small mt-1 text-muted">
              Alasan: <em>"${item.offReason || 'Bahan baku habis'}"</em>
            </div>
          </div>
        ` : ''}

        ${item.hasRecommendation && item.recommendations ? `
          <div class="ref-alert-recom-box">
            <div class="d-flex align-items-center justify-content-between mb-1">
              <div>
                <i class="bi bi-lightning-charge-fill text-warning me-1"></i>
                <strong>2 Rekomendasi Harga</strong>
              </div>
              <span class="small text-muted" role="button" onclick="this.parentElement.parentElement.remove()">Tutup</span>
            </div>
            ${item.recommendations.map(rec => `
              <div class="ref-alert-recom-item">
                <div>
                  <div class="fw-semibold text-dark">${rec.name}</div>
                  <small class="text-muted">${rec.outlet}</small>
                </div>
                <div class="fw-bold ${rec.selected ? 'text-danger' : 'text-dark'}">
                  ${window.mockStore.formatRupiah(rec.price)}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

      </div>
    `;
  }).join('');
}

function toggleItemStatus(id, currentStatus) {
  const newStatus = currentStatus === 'ON' ? 'OFF' : 'ON';
  let reason = null;

  if (newStatus === 'OFF') {
    reason = prompt('Masukkan alasan penonaktifan menu:', 'Stok habis terjual');
    if (reason === null) return; // cancelled
  }

  if (currentSegment === 'menu') {
    window.mockStore.toggleMenu(id, newStatus, reason);
  } else {
    window.mockStore.toggleVariasi(id, newStatus, reason);
  }

  showToast(
    newStatus === 'ON' ? 'Status Diaktifkan' : 'Status Dinonaktifkan',
    newStatus === 'ON' ? 'Menu kembali tersedia di seluruh saluran.' : 'Menu berhasil dimatikan (OFF).',
    newStatus === 'ON' ? 'success' : 'danger'
  );

  renderList();
}

/**
 * 7. Bottom Bar Actions & Navigation to Screens
 */
function initBottomBar() {
  const btnSubmit = document.getElementById('btnSubmitAll');
  if (btnSubmit) {
    btnSubmit.addEventListener('click', () => {
      showScreen('success');
    });
  }

  const btnDraft = document.getElementById('btnSaveDraft');
  if (btnDraft) {
    btnDraft.addEventListener('click', () => {
      showToast('Draf Tersimpan', 'Perubahan status offline telah tersimpan otomatis.', 'info');
    });
  }
}

/**
 * Multi-Screen Navigation (Simulating all 5 uploaded images)
 */
function showScreen(screenName) {
  const screens = ['welcome', 'main', 'success', 'locked', 'invalid'];
  screens.forEach(s => {
    const el = document.getElementById(`screen-${s}`);
    if (el) el.classList.add('d-none');
  });

  const target = document.getElementById(`screen-${screenName}`);
  if (target) {
    target.classList.remove('d-none');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Update header text based on screen
  const headerTitle = document.getElementById('refHeaderTitleText');
  if (headerTitle) {
    if (screenName === 'main') headerTitle.textContent = 'Pengumpulan Harga Offline';
    if (screenName === 'welcome') headerTitle.textContent = 'Pengumpulan Harga Offline';
    if (screenName === 'success') headerTitle.textContent = 'Pengumpulan Harga Offline';
    if (screenName === 'locked') headerTitle.textContent = 'Pengumpulan Harga Offline';
    if (screenName === 'invalid') headerTitle.textContent = 'Pengumpulan Harga Offline';
  }
}

function showToast(title, message, type = 'success') {
  let container = document.querySelector('.custom-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'custom-toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `alert alert-${type === 'danger' ? 'danger' : (type === 'info' ? 'primary' : 'success')} shadow-sm border-0 rounded-3 py-2 px-3 small d-flex align-items-center justify-content-between mb-2`;
  toast.innerHTML = `
    <div>
      <strong>${title}</strong><br>${message}
    </div>
    <button type="button" class="btn-close ms-2" onclick="this.parentElement.remove()"></button>
  `;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

window.selectChannel = selectChannel;
window.filterResto = filterResto;
window.setFilter = setFilter;
window.toggleItemStatus = toggleItemStatus;
window.showScreen = showScreen;
window.showToast = showToast;
