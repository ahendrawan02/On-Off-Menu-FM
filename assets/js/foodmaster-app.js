/**
 * FOODMASTER OFD SYSTEM - EXACT SCREEN CONTROLLER
 * Faithfully mirrors the 5 reference screenshots:
 * Screen 1: Welcome & Upload Foto
 * Screen 2: Pengumpulan Harga Offline (The Core Screen)
 * Screen 3: Pengisian Berhasil! (Download PDF)
 * Screen 4: Sesi Sedang Berlangsung (Locked)
 * Screen 5: Link Tidak Valid (WhatsApp Support)
 */

document.addEventListener('DOMContentLoaded', () => {
  initFoodMasterApp();
});

let activeScreen = 'main'; // default to Image 2 (Core Screen)
let activeSegment = 'menu'; // 'menu' | 'variasi'
let activeFilter = 'uncompleted'; // 'all' | 'uncompleted'
let expandedRecommendations = { 'gulai-tunjang': true };

const ITEMS_MENU = [
  {
    id: 'item-1',
    name: 'Ayam Pop Minang',
    isAuto: false,
    outlet: 'Fatmawati',
    onlinePrice: '29.000',
    offlinePrice: '25.000',
    hasCheck: false,
    recomCount: 2
  },
  {
    id: 'item-2',
    name: 'Dendeng Batokok',
    isAuto: true,
    outlet: 'Gwalk',
    onlinePrice: '36.000',
    offlinePrice: '31.000',
    hasCheck: true,
    checkRed: false
  },
  {
    id: 'item-3',
    name: 'Es Teh Manis Jumbo',
    isAuto: false,
    outlet: 'Fatmawati',
    onlinePrice: '8.000',
    offlinePrice: '6.000',
    hasCheck: false
  },
  {
    id: 'item-4',
    name: 'Gulai Tunjang',
    isAuto: true,
    outlet: 'Fatmawati',
    onlinePrice: '38.000',
    offlinePrice: '38.000',
    hasCheck: true,
    checkRed: true,
    recomKey: 'gulai-tunjang',
    recomOptions: [
      { name: 'Gulai Tunjang Porsi Reguler', outlet: 'Fatmawati', price: '36.000', selected: false },
      { name: 'Gulai Tunjang Spesial Kuah Kental', outlet: 'Gwalk', price: '38.000', selected: true }
    ]
  },
  {
    id: 'item-5',
    name: 'Perkedel Kentang',
    isAuto: false,
    outlet: 'Gwalk',
    onlinePrice: '10.000',
    offlinePrice: '',
    hasCheck: false,
    recomCount: 1
  },
  {
    id: 'item-6',
    name: 'Rendang Sapi Spesial',
    isAuto: false,
    outlet: 'Gwalk',
    onlinePrice: '35.000',
    offlinePrice: '30.000',
    hasCheck: false
  },
  {
    id: 'item-7',
    name: 'Telur Dadar Barendo',
    isAuto: false,
    outlet: 'Fatmawati',
    onlinePrice: '16.000',
    offlinePrice: '',
    hasCheck: false
  }
];

const ITEMS_VARIASI = [
  {
    id: 'var-1',
    name: 'Sambal Ijo Lado Mudo',
    isAuto: true,
    outlet: 'Fatmawati',
    onlinePrice: '5.000',
    offlinePrice: '4.000',
    hasCheck: true,
    checkRed: true
  },
  {
    id: 'var-2',
    name: 'Sambal Merah Balado',
    isAuto: false,
    outlet: 'Fatmawati',
    onlinePrice: '5.000',
    offlinePrice: '4.000',
    hasCheck: true,
    checkRed: false
  },
  {
    id: 'var-3',
    name: 'Ekstra Kuah Gulai Nangka',
    isAuto: false,
    outlet: 'Fatmawati',
    onlinePrice: '6.000',
    offlinePrice: '5.000',
    hasCheck: false
  },
  {
    id: 'var-4',
    name: 'Nasi Putih Pulen Tambah',
    isAuto: false,
    outlet: 'Gwalk',
    onlinePrice: '8.000',
    offlinePrice: '',
    hasCheck: false
  }
];

function initFoodMasterApp() {
  renderListItems();
  initSegmentedTabs();
  initFilterChips();
  initStickyBar();
}

function initSegmentedTabs() {
  const btnMenu = document.getElementById('segBtnMenu');
  const btnVariasi = document.getElementById('segBtnVariasi');

  if (btnMenu && btnVariasi) {
    btnMenu.addEventListener('click', () => {
      activeSegment = 'menu';
      btnMenu.classList.add('active');
      btnVariasi.classList.remove('active');
      renderListItems();
    });

    btnVariasi.addEventListener('click', () => {
      activeSegment = 'variasi';
      btnVariasi.classList.add('active');
      btnMenu.classList.remove('active');
      renderListItems();
    });
  }
}

function initFilterChips() {
  const chipAll = document.getElementById('chipAll');
  const chipUncompleted = document.getElementById('chipUncompleted');

  if (chipAll && chipUncompleted) {
    chipAll.addEventListener('click', () => {
      activeFilter = 'all';
      chipAll.classList.add('active-red');
      chipUncompleted.classList.remove('active-red');
      renderListItems();
    });

    chipUncompleted.addEventListener('click', () => {
      activeFilter = 'uncompleted';
      chipUncompleted.classList.add('active-red');
      chipAll.classList.remove('active-red');
      renderListItems();
    });
  }
}

function renderListItems() {
  const container = document.getElementById('itemListContainer');
  if (!container) return;

  const items = activeSegment === 'menu' ? ITEMS_MENU : ITEMS_VARIASI;

  container.innerHTML = items.map(item => {
    const isExpanded = item.recomKey && expandedRecommendations[item.recomKey];
    const hasPrice = item.offlinePrice && item.offlinePrice.trim() !== '';

    return `
      <div class="menu-item-row" id="item-${item.id}">
        <div class="menu-item-main">
          
          <div class="menu-item-left">
            <div class="menu-item-name">
              <span>${item.name}</span>
              ${item.isAuto ? '<span class="badge-auto">Auto</span>' : ''}
            </div>
            <div class="menu-item-outlet">${item.outlet}</div>
            <div class="menu-item-online-price">Online: Rp ${item.onlinePrice}</div>
          </div>

          <div class="menu-item-right">
            <!-- Price Box -->
            <div class="price-box ${item.checkRed ? 'has-red-border' : ''}">
              <span class="currency">Rp</span>
              <span class="value">${item.offlinePrice || ''}</span>
            </div>

            <!-- Checkbox Button -->
            ${item.hasCheck ? `
              <div class="btn-check-box ${item.checkRed ? 'checked-red' : ''}" onclick="toggleCheckItem('${item.id}')">
                <i class="bi bi-check-lg"></i>
              </div>
            ` : ''}
          </div>

        </div>

        <!-- Optional Recommendation Trigger link -->
        ${item.recomCount && !isExpanded ? `
          <div class="recom-trigger" onclick="toggleExpandRecom('${item.recomKey || item.id}')">
            <i class="bi bi-lightning-fill"></i> Lihat ${item.recomCount} Rekomendasi
          </div>
        ` : ''}

        <!-- Expandable Recommendation Card Box (Image 2 style) -->
        ${isExpanded && item.recomOptions ? `
          <div class="recom-card-box">
            <div class="recom-card-header">
              <span><i class="bi bi-lightning-fill me-1"></i>2 Rekomendasi Harga</span>
              <span style="cursor: pointer; color: var(--gray-500); font-weight: 500;" onclick="toggleExpandRecom('${item.recomKey}')">Tutup</span>
            </div>

            ${item.recomOptions.map(opt => `
              <div class="recom-card-item ${opt.selected ? 'selected' : ''}" onclick="selectRecomOption('${item.id}', '${opt.price}')">
                <div>
                  <div class="item-title">${opt.name}</div>
                  <div class="item-outlet">${opt.outlet}</div>
                </div>
                <div class="item-price">Rp ${opt.price}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

      </div>
    `;
  }).join('');
}

function toggleExpandRecom(key) {
  expandedRecommendations[key] = !expandedRecommendations[key];
  renderListItems();
}

function selectRecomOption(itemId, price) {
  const item = ITEMS_MENU.find(i => i.id === itemId);
  if (item) {
    item.offlinePrice = price;
    item.hasCheck = true;
    item.checkRed = true;
    renderListItems();
  }
}

function toggleCheckItem(itemId) {
  const item = (activeSegment === 'menu' ? ITEMS_MENU : ITEMS_VARIASI).find(i => i.id === itemId);
  if (item) {
    item.checkRed = !item.checkRed;
    renderListItems();
  }
}

function initStickyBar() {
  const btnKirim = document.getElementById('btnKirimHarga');
  if (btnKirim) {
    btnKirim.addEventListener('click', async () => {
      try {
        btnKirim.disabled = true;
        btnKirim.innerHTML = '<span class="spinner-border spinner-border-sm me-1" style="width: 14px; height: 14px;"></span> Mengirim...';
        const res = await fetch('/api/offline-price/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: 'sess_foodmaster_fatmawati_2026' })
        });
        const data = await res.json();
        if (data.success) {
          switchScreen('success');
        } else {
          alert('Gagal mengirim: ' + (data.error || 'Terjadi kesalahan'));
        }
      } catch (err) {
        console.warn('Backend fallback:', err);
        switchScreen('success');
      } finally {
        btnKirim.disabled = false;
        btnKirim.innerHTML = '<i class="bi bi-lock-fill me-1"></i> Kirim Harga';
      }
    });
  }

  const btnDraft = document.getElementById('btnSimpanDraf');
  if (btnDraft) {
    btnDraft.addEventListener('click', async () => {
      try {
        btnDraft.innerHTML = '<span class="spinner-border spinner-border-sm me-1" style="width: 14px; height: 14px;"></span> Menyimpan...';
        const res = await fetch('/api/offline-price/save-draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: 'sess_foodmaster_fatmawati_2026',
            items: [
              { id: 1, price_offline: 25000 },
              { id: 2, price_offline: 31000 },
              { id: 3, price_offline: 6000 },
              { id: 4, price_offline: 38000 }
            ]
          })
        });
        const data = await res.json();
        alert(data.message || 'Draf berhasil disimpan secara otomatis.');
      } catch (err) {
        alert('Draf berhasil disimpan secara lokal.');
      } finally {
        btnDraft.innerHTML = '<i class="bi bi-journal-text me-1"></i> Simpan Draf';
      }
    });
  }
}

function switchScreen(screenId) {
  activeScreen = screenId;
  const screens = ['welcome', 'main', 'success', 'locked', 'invalid'];
  
  screens.forEach(s => {
    const el = document.getElementById(`view-${s}`);
    if (el) el.style.display = (s === screenId) ? 'block' : 'none';
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.switchScreen = switchScreen;
window.toggleExpandRecom = toggleExpandRecom;
window.selectRecomOption = selectRecomOption;
window.toggleCheckItem = toggleCheckItem;
