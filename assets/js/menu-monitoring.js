function escapeAttr(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeJsAttr(str) {
  if (!str) return '';
  return escapeAttr(
    String(str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
  );
}

// ==========================================
// IN-APP SYSTEM NOTIFICATION ENGINE (FOODMASTER TOASTS)
// ==========================================

function showToast(message, type = 'success', title = null) {
  const container = document.getElementById('systemToastContainer');
  if (!container) return;

  const defaultTitles = {
    success: 'Berhasil',
    error: 'Terjadi Kesalahan',
    warning: 'Peringatan',
    info: 'Informasi'
  };

  const icons = {
    success: 'bi-check-circle-fill',
    error: 'bi-x-circle-fill',
    warning: 'bi-exclamation-triangle-fill',
    info: 'bi-info-circle-fill'
  };

  const toastTitle = title || defaultTitles[type] || 'Notifikasi';
  const iconClass = icons[type] || 'bi-info-circle-fill';

  const toastEl = document.createElement('div');
  toastEl.className = 'system-toast-card';
  toastEl.innerHTML = `
        <div class="system-toast-icon-wrap ${type}">
          <i class="bi ${iconClass}"></i>
        </div>
        <div class="system-toast-content">
          <div class="system-toast-title">${toastTitle}</div>
          <div class="system-toast-message">${message}</div>
        </div>
        <button type="button" class="system-toast-close" aria-label="Close">
          <i class="bi bi-x"></i>
        </button>
      `;

  container.appendChild(toastEl);

  // Animate in
  requestAnimationFrame(() => {
    toastEl.classList.add('show');
  });

  let isDismissed = false;
  const dismiss = () => {
    if (isDismissed) return;
    isDismissed = true;
    toastEl.classList.remove('show');
    toastEl.classList.add('hide');
    setTimeout(() => {
      if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    }, 300);
  };

  toastEl.querySelector('.system-toast-close').addEventListener('click', dismiss);

  // Auto dismiss after 3.8s
  setTimeout(dismiss, 3800);
}

// Override native browser window.alert to always use in-app Toast!
window.alert = function (msg) {
  showToast(msg, 'info');
};

let currentConfirmCallback = null;
let bsSystemConfirmModal = null;

function showConfirmModal(message, onConfirm, title = 'Konfirmasi Tindakan', confirmBtnText = 'Ya, Lanjutkan', isDanger = true) {
  if (!bsSystemConfirmModal) {
    const el = document.getElementById('modalSystemConfirm');
    if (el) bsSystemConfirmModal = new bootstrap.Modal(el);
  }
  document.getElementById('confirmModalTitle').innerText = title;
  document.getElementById('confirmModalMessage').innerText = message;

  const btn = document.getElementById('btnConfirmAction');
  btn.innerText = confirmBtnText;
  btn.className = `btn btn-sm ${isDanger ? 'btn-danger' : 'btn-primary'} fw-bold px-3 py-2 flex-grow-1`;

  currentConfirmCallback = onConfirm;
  if (bsSystemConfirmModal) bsSystemConfirmModal.show();
}

document.addEventListener('DOMContentLoaded', () => {
  const btnConfirm = document.getElementById('btnConfirmAction');
  if (btnConfirm) {
    btnConfirm.addEventListener('click', () => {
      if (bsSystemConfirmModal) bsSystemConfirmModal.hide();
      if (typeof currentConfirmCallback === 'function') {
        const cb = currentConfirmCallback;
        currentConfirmCallback = null;
        cb();
      }
    });
  }

  const initialTabParam = new URLSearchParams(window.location.search).get('tab');
  if (initialTabParam === 'modifier' || initialTabParam === 'discrepancy') {
    switchMainTab(initialTabParam);
  }
});

const urlTabParam = new URLSearchParams(window.location.search).get('tab');
let activeTab = (urlTabParam === 'modifier' || urlTabParam === 'discrepancy') ? urlTabParam : 'menu'; // 'menu' | 'modifier' | 'discrepancy'
const storedOutletId = localStorage.getItem('foodmaster_selected_outlet_id');
const urlOutletParam = new URLSearchParams(window.location.search).get('outlet_id');
let selectedOutletId = urlOutletParam !== null ? parseInt(urlOutletParam) : ((storedOutletId !== null && storedOutletId !== '') ? parseInt(storedOutletId) : 2);
const urlStatusParam = new URLSearchParams(window.location.search).get('status');
let activeStatusFilter = urlStatusParam ? urlStatusParam.toUpperCase() : 'ALL';
let activePlatformFilter = 'all';
const urlSearchParam = new URLSearchParams(window.location.search).get('search');
let searchQuery = urlSearchParam !== null ? urlSearchParam : '';
let expandedMap = { 1: false, 4: true }; // Gulai Tunjang open by default (like Image 2)
let expandedModGroupMap = { 1: true, 22: true, 28: true, 31: true }; // First modifier groups open by default
let expandedModOptionMap = {}; // Per-channel modifier option control map
let expandedManualGroupMap = {}; // Collapsed dropdown by default for manual groups
let isSystemGroupExpanded = false; // Collapsed dropdown by default for system multi-listing groups
let expandedDiscrepancyMap = { 105: true }; // Kalasan open by default to show candidate note
let activeMenuListTab = 'unified'; // unified view: no tabs
let activeModifierListTab = localStorage.getItem('foodmaster_modifier_list_tab') || 'kelompok';
let menuSectionSistemCollapsed = false;
let menuSectionManualCollapsed = false;
let menuSectionUngroupedCollapsed = false;
let manualModifierGroups = JSON.parse(localStorage.getItem('foodmaster_manual_modifier_groups_v1') || '[]');
let systemModifierExcludedOptionIds = [];
try { localStorage.removeItem('foodmaster_sys_mod_excluded_ids'); } catch (e) { }
let systemModifierGroupManualAdditions = JSON.parse(localStorage.getItem('foodmaster_sys_mod_manual_additions') || '{}');
let expandedManualModGroupMap = {};
let isSystemModGroupExpanded = false;
let selectedModifierOptionIds = [];
let loadedOutlets = [];

let menuList = [];
let allOutletsMenuList = [];
let modifierList = [];
let allOutletsModifierList = [];
let lastOverviewData = null;
let pendingOffCallback = null;

let bsBulkModal = null;
let bsDiscrepancyModal = null;
let bsCreateGroupModal = null;
let bsManageGroupModal = null;
let bsAllGroupsModal = null;

// Discrepancy State
let discrepancyList = [];
let discrepancySummary = null;
let activeDiscrepancyTypeFilter = 'ALL';
let activeDiscrepancyPlatformFilter = 'all';
let discrepancySearchQuery = '';
let currentDetailItemId = null;
let reviewedDiscrepancies = {};

// Grouping & Candidate State
let groupingMode = false;
let selectedMenuIds = [];
let currentManagingGroupId = null;

// DB-backed group state (populated by fetchGroups())
let menuGroups = [];
let variationGroups = [];
let systemExcludedMenuIds = JSON.parse(localStorage.getItem('foodmaster_sys_menu_excluded_ids') || '[]');
let systemGroupManualAdditions = JSON.parse(localStorage.getItem('foodmaster_sys_menu_manual_additions') || '{}');

function reconcileManualGroupsWithMenuList() {
  // Removed: group state now managed by DB API via fetchGroups()
}


let movingSourceMenuName = null;

// Load Candidate Decisions from localStorage (Local State Prototype)
let candidateResolutions = {};
try {
  const storedRes = localStorage.getItem('foodmaster_candidate_resolutions');
  if (storedRes) candidateResolutions = JSON.parse(storedRes);
} catch (e) { }

// Fallback Mock Data for Offline / Static Prototype (Synced with PDF Dummy Data)
const fallbackDiscrepancies = {
  "1": {
    "summary": {
      "total_discrepancies": 13,
      "one_platform_count": 8,
      "two_platforms_count": 5,
      "name_mismatch_count": 5
    },
    "items": [
      {
        "id": 121,
        "name": "Sambal Matah Air Mata",
        "menu_code": "SBK-21",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Shopee3",
        "platform_count": 2,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "Sambal Matah Air Mata", "price": 8000, "status": "ON", "reason": null },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Sambikerep tidak menggunakan GrabFood" },
          "shopeefood": { "available": true, "name": "Sambal Matah Air Mata", "price": 8000, "status": "PARTIAL", "reason": "Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)" }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood 3",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terdaftar aktif di GoFood 1, 2 dan ShopeeFood 1, 2, 4, namun terlewat/lupa diinput di ShopeeFood 3."
          }
        ]
      },
      {
        "id": 122,
        "name": "Kerupuk Kaleng Angin",
        "menu_code": "SBK-22",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Go1 & Shopee3",
        "platform_count": 2,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "Kerupuk Kaleng Angin", "price": 3000, "status": "PARTIAL", "reason": "Terlewat di GoFood 1 (Aktif di GoFood 2)" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Sambikerep tidak menggunakan GrabFood" },
          "shopeefood": { "available": true, "name": "Kerupuk Kaleng Angin", "price": 3000, "status": "PARTIAL", "reason": "Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)" }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood 1",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terlewat/lupa diinput pada 2 aplikator OFD: GoFood 1 dan ShopeeFood 3."
          }
        ]
      },
      {
        "id": 123,
        "name": "Lalapan Daun Seadanya",
        "menu_code": "SBK-23",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Go1 & Shopee3",
        "platform_count": 2,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "Lalapan Daun Seadanya", "price": 8000, "status": "PARTIAL", "reason": "Terlewat di GoFood 1 (Aktif di GoFood 2)" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Sambikerep tidak menggunakan GrabFood" },
          "shopeefood": { "available": true, "name": "Lalapan Daun Seadanya", "price": 8000, "status": "PARTIAL", "reason": "Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)" }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood 1",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terlewat/lupa diinput pada GoFood 1 dan ShopeeFood 3."
          }
        ]
      },
      {
        "id": 124,
        "name": "Telur Ceplok Setengah Sadar",
        "menu_code": "SBK-24",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Go1 & Shopee3",
        "platform_count": 2,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "Telur Ceplok Setengah Sadar", "price": 10000, "status": "PARTIAL", "reason": "Terlewat di GoFood 1 (Aktif di GoFood 2)" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Sambikerep tidak menggunakan GrabFood" },
          "shopeefood": { "available": true, "name": "Telur Ceplok Setengah Sadar", "price": 10000, "status": "PARTIAL", "reason": "Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)" }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood 1",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terlewat/lupa diinput pada GoFood 1 dan ShopeeFood 3."
          }
        ]
      },
      {
        "id": 125,
        "name": "Krupuk Udang Tanpa Udang",
        "menu_code": "SBK-25",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Go1, Shopee3, 4",
        "platform_count": 2,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "Krupuk Udang Tanpa Udang", "price": 5000, "status": "PARTIAL", "reason": "Terlewat di GoFood 1 (Aktif di GoFood 2)" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Sambikerep tidak menggunakan GrabFood" },
          "shopeefood": { "available": true, "name": "Krupuk Udang Tanpa Udang", "price": 5000, "status": "PARTIAL", "reason": "Terlewat di ShopeeFood 3 & 4 (Aktif di ShopeeFood 1, 2)" }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood 3 & 4",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terlewat/lupa diinput pada 3 aplikator: GoFood 1, ShopeeFood 3, dan ShopeeFood 4."
          }
        ]
      },
      {
        "id": 126,
        "name": "[BUNDLE] Paket Lele Panggang + Es Teh",
        "menu_code": "SBK-B01",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle GoFood 2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "[BUNDLE] Paket Lele Panggang + Es Teh", "price": 25000, "status": "ON", "reason": null },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" },
          "shopeefood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" }
        },
        "candidates": null
      },
      {
        "id": 127,
        "name": "[BUNDLE] Paket Bakso Kosong + Jus Emosi",
        "menu_code": "SBK-B02",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle GoFood 2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "[BUNDLE] Paket Bakso Kosong + Jus Emosi", "price": 30000, "status": "ON", "reason": null },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" },
          "shopeefood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" }
        },
        "candidates": null
      },
      {
        "id": 128,
        "name": "[BUNDLE] Paket Ayam Bakar Arang Komplit",
        "menu_code": "SBK-B03",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle GoFood 2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": true, "name": "[BUNDLE] Paket Ayam Bakar Arang Komplit", "price": 35000, "status": "ON", "reason": null },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" },
          "shopeefood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GoFood 2" }
        },
        "candidates": null
      },
      {
        "id": 129,
        "name": "[BUNDLE] Paket Sate Tanpa Daging Berdua",
        "menu_code": "SBK-B04",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Sate Tanpa Daging Berdua", "price": 45000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 130,
        "name": "[BUNDLE] Paket Roti Bakar + Es Campur",
        "menu_code": "SBK-B05",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Roti Bakar + Es Campur", "price": 30000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 131,
        "name": "[BUNDLE] Paket Mie Kuah Kering + Telur",
        "menu_code": "SBK-B06",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Mie Kuah Kering + Telur", "price": 22000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 132,
        "name": "[BUNDLE] Paket Nasi Uduk Tanpa Uduk Hemat",
        "menu_code": "SBK-B07",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Nasi Uduk Tanpa Uduk Hemat", "price": 20000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 133,
        "name": "[BUNDLE] Paket Sultan Sambikerep Kenyang",
        "menu_code": "SBK-B08",
        "outlet_id": 1,
        "outlet_name": "Sambikerep",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Sultan Sambikerep Kenyang", "price": 48000, "status": "ON", "reason": null }
        },
        "candidates": null
      }
    ]
  },
  "2": {
    "summary": {
      "total_discrepancies": 12,
      "one_platform_count": 10,
      "two_platforms_count": 2,
      "name_mismatch_count": 2
    },
    "items": [
      {
        "id": 219,
        "name": "Kerupuk Kaleng Angin",
        "menu_code": "GWK-19",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Shopee1",
        "platform_count": 3,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Gwalk tidak menggunakan GoFood" },
          "grabfood": { "available": true, "name": "Kerupuk Kaleng Angin", "price": 2500, "status": "ON", "reason": null },
          "shopeefood": { "available": true, "name": "Kerupuk Kaleng Angin", "price": 2500, "status": "PARTIAL", "reason": "Lupa Input di ShopeeFood 1 (Aktif di ShopeeFood 2 & 3)" }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood 1",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terdaftar di GrabFood, ShopeeFood 2, dan ShopeeFood 3 (Rp 2.500), namun terlewat/lupa diinput pada ShopeeFood 1."
          }
        ]
      },
      {
        "id": 220,
        "name": "Lalapan Daun Seadanya",
        "menu_code": "GWK-20",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Lupa Input Shopee1",
        "platform_count": 3,
        "last_sync": "3 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Gwalk tidak menggunakan GoFood" },
          "grabfood": { "available": true, "name": "Lalapan Daun Seadanya", "price": 7500, "status": "ON", "reason": null },
          "shopeefood": { "available": true, "name": "Lalapan Daun Seadanya", "price": 7500, "status": "PARTIAL", "reason": "Lupa Input di ShopeeFood 1 (Aktif di ShopeeFood 2 & 3)" }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood 1",
            "candidate_name": "Belum Diinput (NOT_FOUND)",
            "candidate_price": 0,
            "similarity_score": 0,
            "note": "Menu terdaftar di GrabFood, ShopeeFood 2, dan ShopeeFood 3 (Rp 7.500), namun terlewat/lupa diinput pada ShopeeFood 1."
          }
        ]
      },
      {
        "id": 221,
        "name": "[BUNDLE] Paket Geprek + Es Teh Bimbang",
        "menu_code": "GWK-B01",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle GrabFood",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GrabFood" },
          "grabfood": { "available": true, "name": "[BUNDLE] Paket Geprek + Es Teh Bimbang", "price": 32000, "status": "ON", "reason": null },
          "shopeefood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GrabFood" }
        },
        "candidates": null
      },
      {
        "id": 222,
        "name": "[BUNDLE] Paket Bebek + Kol Krispi",
        "menu_code": "GWK-B02",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle GrabFood",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GrabFood" },
          "grabfood": { "available": true, "name": "[BUNDLE] Paket Bebek + Kol Krispi", "price": 40000, "status": "ON", "reason": null },
          "shopeefood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif GrabFood" }
        },
        "candidates": null
      },
      {
        "id": 223,
        "name": "[BUNDLE] Paket Terong Galau Komplit",
        "menu_code": "GWK-B03",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Terong Galau Komplit", "price": 22000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 224,
        "name": "[BUNDLE] Paket Lele Terbang Berdua",
        "menu_code": "GWK-B04",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Lele Terbang Berdua", "price": 42000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 225,
        "name": "[BUNDLE] Paket Hemat Akhir Bulan Gwalk",
        "menu_code": "GWK-B05",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee2",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 2" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Hemat Akhir Bulan Gwalk", "price": 25000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 226,
        "name": "[BUNDLE] Paket Ceker Drakor + Jeruk",
        "menu_code": "GWK-B06",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee3",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Ceker Drakor + Jeruk", "price": 25000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 227,
        "name": "[BUNDLE] Paket Nasgor Tanpa Nasi + Kopi",
        "menu_code": "GWK-B07",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee3",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Nasgor Tanpa Nasi + Kopi", "price": 38000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 228,
        "name": "[BUNDLE] Paket Tahu Tempe Ramean",
        "menu_code": "GWK-B08",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee3",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Tahu Tempe Ramean", "price": 18000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 229,
        "name": "[BUNDLE] Paket Usus Melingkar + Teh",
        "menu_code": "GWK-B09",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee3",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Usus Melingkar + Teh", "price": 19000, "status": "ON", "reason": null }
        },
        "candidates": null
      },
      {
        "id": 230,
        "name": "[BUNDLE] Paket Sultan Gwalk Kenyang",
        "menu_code": "GWK-B10",
        "outlet_id": 2,
        "outlet_name": "Gwalk",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Bundle Shopee3",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "grabfood": { "available": false, "name": null, "price": null, "status": "NOT_FOUND", "reason": "Bundle eksklusif ShopeeFood 3" },
          "shopeefood": { "available": true, "name": "[BUNDLE] Paket Sultan Gwalk Kenyang", "price": 50000, "status": "ON", "reason": null }
        },
        "candidates": null
      }
    ]
  },
  "3": {
    "summary": {
      "total_discrepancies": 12,
      "one_platform_count": 2,
      "two_platforms_count": 7,
      "name_mismatch_count": 6
    },
    "items": [
      {
        "id": 302,
        "name": "Ayam Geprek Original",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Ayam Geprek Original",
            "price": 25000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog GrabFood"
          },
          "shopeefood": {
            "available": true,
            "name": "Ayam Geprek",
            "price": 25000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood",
            "candidate_name": "Ayam Geprek",
            "candidate_price": 25000,
            "similarity_score": 88,
            "note": "Platform ShopeeFood mencantumkan nama 'Ayam Geprek', sedangkan produk acuan terdaftar sebagai 'Ayam Geprek Original'."
          }
        ]
      },
      {
        "id": 303,
        "name": "Rice Bowl Beef Teriyaki",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Beef Teriyaki",
            "price": 30000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Rice Bowl Beef Teriyaki",
            "price": 30000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood",
            "candidate_name": "Beef Teriyaki",
            "candidate_price": 30000,
            "similarity_score": 88,
            "note": "Platform GoFood mencantumkan nama 'Beef Teriyaki', sedangkan produk acuan terdaftar sebagai 'Rice Bowl Beef Teriyaki'."
          }
        ]
      },
      {
        "id": 304,
        "name": "Es Teh Manis",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "NAME_MISMATCH",
        "discrepancy_label": "Nama Berbeda",
        "platform_count": 3,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Es Teh",
            "price": 6000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Es Teh Manis",
            "price": 6000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": true,
            "name": "Es Teh Manis",
            "price": 6000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood",
            "candidate_name": "Es Teh",
            "candidate_price": 6000,
            "similarity_score": 88,
            "note": "Platform GoFood mencantumkan nama 'Es Teh', sedangkan produk acuan terdaftar sebagai 'Es Teh Manis'."
          }
        ]
      },
      {
        "id": 306,
        "name": "Nasi Putih",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "NAME_MISMATCH",
        "discrepancy_label": "Nama Berbeda",
        "platform_count": 3,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Nasi Putih",
            "price": 5000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Nasi Putih",
            "price": 6000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": true,
            "name": "Nasi Pulen",
            "price": 6000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood",
            "candidate_name": "Nasi Pulen",
            "candidate_price": 6000,
            "similarity_score": 88,
            "note": "Platform ShopeeFood mencantumkan nama 'Nasi Pulen', sedangkan produk acuan terdaftar sebagai 'Nasi Putih'."
          }
        ]
      },
      {
        "id": 307,
        "name": "Kentang Goreng",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "French Fries",
            "price": 18000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Kentang Goreng",
            "price": 18000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": [
          {
            "platform": "gofood",
            "platform_name": "GoFood",
            "candidate_name": "French Fries",
            "candidate_price": 18000,
            "similarity_score": 88,
            "note": "Platform GoFood mencantumkan nama 'French Fries', sedangkan produk acuan terdaftar sebagai 'Kentang Goreng'."
          }
        ]
      },
      {
        "id": 308,
        "name": "Pangsit Goreng",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Pangsit Goreng",
            "price": 16000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog GrabFood"
          },
          "shopeefood": {
            "available": true,
            "name": "Pangsit Goreng",
            "price": 16000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": null
      },
      {
        "id": 309,
        "name": "Teh Tarik",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Teh Tarik",
            "price": 12000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Teh Tarik",
            "price": 12000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": null
      },
      {
        "id": 310,
        "name": "Nasi Kebuli",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "NAME_MISMATCH",
        "discrepancy_label": "Nama Berbeda",
        "platform_count": 3,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Nasi Kebuli",
            "price": 35000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Nasi Kebuli",
            "price": 35000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": true,
            "name": "Nasi Kebuli Spesial",
            "price": 38000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": [
          {
            "platform": "shopeefood",
            "platform_name": "ShopeeFood",
            "candidate_name": "Nasi Kebuli Spesial",
            "candidate_price": 38000,
            "similarity_score": 88,
            "note": "Platform ShopeeFood mencantumkan nama 'Nasi Kebuli Spesial', sedangkan produk acuan terdaftar sebagai 'Nasi Kebuli'."
          }
        ]
      },
      {
        "id": 311,
        "name": "Ayam Bakar Madu",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Ayam Bakar Madu",
            "price": 30000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": true,
            "name": "Ayam Bakar Madu",
            "price": 32000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": null
      },
      {
        "id": 312,
        "name": "Sop Iga",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Hanya di 1 Platform",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Sop Iga",
            "price": 40000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog GrabFood"
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": null
      },
      {
        "id": 314,
        "name": "Sambal Matah",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "TWO_PLATFORMS",
        "discrepancy_label": "Hanya di 2 Platform",
        "platform_count": 2,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": true,
            "name": "Sambal Matah",
            "price": 6000,
            "status": "ON",
            "reason": null
          },
          "grabfood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog GrabFood"
          },
          "shopeefood": {
            "available": true,
            "name": "Sambal Matah",
            "price": 6000,
            "status": "ON",
            "reason": null
          }
        },
        "candidates": null
      },
      {
        "id": 315,
        "name": "Chicken Katsu",
        "outlet_id": 3,
        "outlet_name": "Northwest",
        "discrepancy_type": "ONE_PLATFORM",
        "discrepancy_label": "Hanya di 1 Platform",
        "platform_count": 1,
        "last_sync": "5 menit lalu",
        "platforms": {
          "gofood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog GoFood"
          },
          "grabfood": {
            "available": true,
            "name": "Chicken Katsu",
            "price": 30000,
            "status": "ON",
            "reason": null
          },
          "shopeefood": {
            "available": false,
            "name": null,
            "price": null,
            "status": "NOT_FOUND",
            "reason": "Menu tidak terdaftar di katalog ShopeeFood"
          }
        },
        "candidates": null
      }
    ]
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  bsBulkModal = new bootstrap.Modal(document.getElementById('bulkModal'));
  bsDiscrepancyModal = new bootstrap.Modal(document.getElementById('modalDiscrepancyDetail'));
  bsCreateGroupModal = new bootstrap.Modal(document.getElementById('modalCreateGroup'));
  bsManageGroupModal = new bootstrap.Modal(document.getElementById('modalManageGroup'));
  bsAllGroupsModal = new bootstrap.Modal(document.getElementById('modalAllGroupsList'));

  const manageModalEl = document.getElementById('modalManageGroup');
  if (manageModalEl) {
    manageModalEl.addEventListener('hidden.bs.modal', () => {
      resetDissolveActionBox();
    });
  }

  updateActiveGroupsBadge();
  updateSelectionToolbar();
  updateOutletSelectorDisplay();
  if (activeStatusFilter === 'OFF') {
    document.getElementById('statPillOff')?.classList.add('active');
  } else if (activeStatusFilter === 'ON') {
    document.getElementById('statPillOn')?.classList.add('active');
  }
  updateOutletDisplay(selectedOutletId);
  await loadOutlets();
  fetchData();
  fetchDiscrepancyData();
});

function getOutletDisplayName(outletIdOrItem) {
  // Accept either an outlet_id number/string, or a menu item object
  let outletId, fallback;
  if (outletIdOrItem && typeof outletIdOrItem === 'object') {
    outletId = outletIdOrItem.outlet_id;
    fallback = outletIdOrItem.full_outlet_name || outletIdOrItem.outlet_name;
  } else {
    outletId = outletIdOrItem;
    fallback = null;
  }
  if (loadedOutlets.length) {
    const o = loadedOutlets.find(x => parseInt(x.id) === parseInt(outletId));
    if (o) return o.outlet_name || o.name;
  }
  return fallback || null;
}

function getPlatformSortOrder(code) {
  const c = (code || '').toLowerCase();
  if (c.startsWith('go')) return 1;
  if (c.startsWith('grab')) return 2;
  if (c.startsWith('shopee')) return 3;
  return 4;
}

function comparePlatformListings(a, b) {
  const ordA = getPlatformSortOrder(a.platform);
  const ordB = getPlatformSortOrder(b.platform);
  if (ordA !== ordB) return ordA - ordB;
  const platCmp = (a.platform || '').localeCompare(b.platform || '', 'id', { numeric: true, sensitivity: 'base' });
  if (platCmp !== 0) return platCmp;
  const nameA = (a.custom_name || a.name || '').trim();
  const nameB = (b.custom_name || b.name || '').trim();
  return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' });
}

function getItemPrimaryPlatformOrder(item) {
  const listings = item && item.listings ? item.listings : [];
  if (!listings.length) return 4;
  return Math.min(...listings.map(l => getPlatformSortOrder(l.platform)));
}

function compareItemsByPlatformThenAlpha(a, b) {
  const ordA = getItemPrimaryPlatformOrder(a);
  const ordB = getItemPrimaryPlatformOrder(b);
  if (ordA !== ordB) return ordA - ordB;
  return (a.name || '').trim().localeCompare((b.name || '').trim(), 'id', { sensitivity: 'base' });
}

function sortModifierGroupsListings(groups) {
  (groups || []).forEach(g => {
    (g.options || []).forEach(opt => {
      if (Array.isArray(opt.listings)) {
        opt.listings.sort(comparePlatformListings);
      }
    });
  });
  return groups;
}

function enrichOutletNames(items) {
  const sorted = (items || []).map(it => ({
    ...it,
    listings: Array.isArray(it.listings) ? [...it.listings].sort(comparePlatformListings) : it.listings
  }));
  sorted.sort(compareItemsByPlatformThenAlpha);
  return sorted;
}

async function fetchData() {
  try {
    const ts = Date.now();
    const trimmedQuery = (searchQuery || '').trim();
    const url = `/api/menus?outlet_id=${selectedOutletId}&status=${activeStatusFilter === 'ALL' ? '' : activeStatusFilter}&platform=${activePlatformFilter}&search=${encodeURIComponent(trimmedQuery)}&_t=${ts}`;
    const modUrl = `/api/modifiers?outlet_id=${selectedOutletId}&platform=${activePlatformFilter}&search=${encodeURIComponent(trimmedQuery)}&_t=${ts}`;
    const [resMenu, resMod, resOverview] = await Promise.all([
      fetch(url, { cache: 'no-store' }).then(r => r.json()),
      fetch(modUrl, { cache: 'no-store' }).then(r => r.json()),
      fetch(`/api/overview?outlet_id=${selectedOutletId}&_t=${ts}`, { cache: 'no-store' }).then(r => r.json())
    ]);

    menuList = enrichOutletNames(resMenu.menus || []);
    modifierList = sortModifierGroupsListings(resMod.groups || []);
    lastOverviewData = resOverview;

    await fetchGroups();

    // Background fetch of all outlets menus & modifiers for modal & quick buttons
    const isUnfilteredAllOutlets = selectedOutletId === 0 && activeStatusFilter === 'ALL' && activePlatformFilter === 'all' && !trimmedQuery;
    if (isUnfilteredAllOutlets) {
      allOutletsMenuList = menuList;
    } else if (selectedOutletId > 0 && activeStatusFilter === 'ALL' && activePlatformFilter === 'all' && !trimmedQuery && allOutletsMenuList.length > 0) {
      allOutletsMenuList = [
        ...allOutletsMenuList.filter(m => m.outlet_id !== selectedOutletId),
        ...menuList
      ];
    } else if (allOutletsMenuList.length === 0) {
      fetch(`/api/menus?outlet_id=0&_t=${ts}`, { cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          if (d && d.menus) {
            allOutletsMenuList = enrichOutletNames(d.menus);
            if (activeTab !== 'modifier') renderQuickOutletButtons();
          }
        })
        .catch(() => { });
    }

    if (allOutletsModifierList.length === 0 || selectedOutletId === 0) {
      if (selectedOutletId === 0) {
        allOutletsModifierList = modifierList;
      } else {
        fetch(`/api/modifiers?outlet_id=0&_t=${ts}`, { cache: 'no-store' })
          .then(r => r.json())
          .then(d => {
            if (d && d.groups) {
              allOutletsModifierList = sortModifierGroupsListings(d.groups);
              if (activeTab === 'modifier') renderQuickOutletButtons();
            }
          })
          .catch(() => { });
      }
    }

    // If no group is open yet, open the first one by default
    if (modifierList.length > 0 && Object.keys(expandedModGroupMap).length === 0) {
      expandedModGroupMap[modifierList[0].id] = true;
    }

    renderHeader(resOverview);
    renderContent();

    const searchInput = document.getElementById('menuSearchInput');
    if (searchInput && document.activeElement !== searchInput && searchQuery && searchInput.value !== searchQuery) {
      searchInput.value = searchQuery;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const openGroupId = urlParams.get('openGroupId');
    if (openGroupId) {
      openGroupDetailModal(parseInt(openGroupId));
    }
  } catch (err) {
    console.error('Fetch error:', err);
  }
}

async function fetchGroups() {
  try {
    const ts = Date.now();
    const [menuRes, varRes] = await Promise.all([
      fetch(`/api/groups?outlet_id=${selectedOutletId}&domain=menu&_t=${ts}`, { cache: 'no-store' }).then(r => r.json()),
      fetch(`/api/groups?outlet_id=${selectedOutletId}&domain=variation&_t=${ts}`, { cache: 'no-store' }).then(r => r.json())
    ]);
    menuGroups = (menuRes.groups || []).map(transformApiGroupToLocal);
    variationGroups = (varRes.groups || []).map(transformApiGroupToLocal);
  } catch (e) {
    console.error('Error fetching groups:', e);
  }
}

function transformApiGroupToLocal(apiGroup) {
  const members = (apiGroup.members || []).flatMap(mem => {
    const item = mem.item || mem || {};
    const listings = item.listings || [];
    if (listings.length === 0) {
      return [{
        menu_id: mem.item_id,
        outlet_id: item.outlet_id || apiGroup.outlet_id,
        outlet_name: item.outlet_name || apiGroup.outlet_name || '',
        platform: '',
        platform_name: '',
        original_name: item.name || '',
        price: item.price_online || item.price || 0,
        status: item.aggregate_status || item.status || 'OFF',
        is_missing: false,
        membership_type: mem.membership_type || 'manual'
      }];
    }
    return listings.map(l => ({
      menu_id: mem.item_id,
      outlet_id: item.outlet_id || apiGroup.outlet_id,
      outlet_name: item.outlet_name || apiGroup.outlet_name || '',
      platform: l.platform || '',
      platform_name: l.platform_name || getPlatformDisplayName(l.platform),
      original_name: l.custom_name || item.name || '',
      price: l.price || item.price_online || item.price || 0,
      status: l.status || 'OFF',
      is_missing: false,
      membership_type: mem.membership_type || 'manual'
    }));
  });
  return {
    id: apiGroup.id,
    outlet_id: apiGroup.outlet_id,
    outlet_name: apiGroup.outlet_name || '',
    name: apiGroup.name,
    group_type: apiGroup.group_type || 'manual',
    group_status: apiGroup.group_status || 'all_on',
    created_at: apiGroup.created_at || '',
    members
  };
}

function getPlatformDisplayName(code) {
  if (!code || code === 'all') return 'Semua Aplikator';
  if (code.startsWith('gofood-')) return 'GoFood ' + code.replace('gofood-', '');
  if (code.startsWith('grabfood-')) return 'GrabFood ' + code.replace('grabfood-', '');
  if (code.startsWith('shopeefood-')) return 'ShopeeFood ' + code.replace('shopeefood-', '');
  if (code === 'gofood') return 'GoFood';
  if (code === 'grabfood') return 'GrabFood';
  if (code === 'shopeefood') return 'ShopeeFood';
  return code;
}

function getPlatformFamilyName(code) {
  if (!code) return 'OFD';
  const c = code.toLowerCase();
  if (c.startsWith('go')) return 'Go';
  if (c.startsWith('grab')) return 'Grab';
  if (c.startsWith('shopee')) return 'Shopee';
  return code;
}

function getPlatformLogoHtml(platform) {
  const p = (platform || '').toLowerCase();
  if (p.startsWith('go')) return `<span class="ofd-logo-badge" title="GoFood"><img src="assets/images/logo-gofood.webp" alt="GoFood"></span>`;
  if (p.startsWith('grab')) return `<span class="ofd-logo-badge" title="GrabFood"><img src="assets/images/logo-grabfood.jpg" alt="GrabFood"></span>`;
  if (p.startsWith('shopee')) return `<span class="ofd-logo-badge" title="ShopeeFood"><img src="assets/images/logo-shopeefood.webp" alt="ShopeeFood"></span>`;
  return `<span class="ofd-logo-badge ofd-logo-other" title="OFD"><i class="bi bi-shop"></i></span>`;
}

function getPlatformOfdBrand(code) {
  if (!code) return 'OFD';
  const c = code.toLowerCase();
  if (c.startsWith('go')) return 'GoFood';
  if (c.startsWith('grab')) return 'GrabFood';
  if (c.startsWith('shopee')) return 'ShopeeFood';
  return code;
}

function getPlatformOfdUrl(platCode) {
  const p = (platCode || '').toLowerCase();
  if (p.startsWith('grab')) return 'https://food.grab.com/id/id/';
  if (p.startsWith('shopee')) return 'https://shopee.co.id/m/shopeefood';
  if (p.startsWith('go')) return 'https://gofood.co.id/';
  return 'https://food.grab.com/';
}

function openExternalOfd(platCode, event) {
  if (event) event.stopPropagation();
  const url = getPlatformOfdUrl(platCode);
  const name = getPlatformDisplayName(platCode);
  showToast(`Membuka portal resmi ${name}...`, 'info');
  window.open(url, '_blank');
}

function renderPlatformPills(overview, menus) {
  const pillsContainer = document.getElementById('platformPillsWrap');
  if (!pillsContainer) return;

  const listingMap = new Map();
  let grandTotalListings = 0;

  if (activeTab === 'modifier') {
    const allOpts = getFlattenedModifierOptions(modifierList);

    allOpts.forEach(opt => {
      (opt.listings || []).forEach(l => {
        if (!listingMap.has(l.platform)) {
          let brandColor = 'var(--primary-red)';
          if (l.platform.startsWith('grab')) brandColor = 'var(--green-main)';
          else if (l.platform.startsWith('shopee')) brandColor = 'var(--orange-main)';

          listingMap.set(l.platform, {
            code: l.platform,
            name: l.platform_name || getPlatformDisplayName(l.platform),
            color: l.platform_color || brandColor,
            total: 0,
            onCount: 0
          });
        }
        const entry = listingMap.get(l.platform);
        entry.total++;
        if (l.status === 'ON') {
          entry.onCount++;
        }
      });
    });

    grandTotalListings = Array.from(listingMap.values()).reduce((sum, item) => sum + item.total, 0);
  } else {
    if (overview && overview.platforms && overview.platforms.length > 0) {
      overview.platforms.forEach(p => {
        let brandColor = 'var(--primary-red)';
        if (p.code.startsWith('grab')) brandColor = 'var(--green-main)';
        else if (p.code.startsWith('shopee')) brandColor = 'var(--orange-main)';

        listingMap.set(p.code, {
          code: p.code,
          name: p.name || getPlatformDisplayName(p.code),
          color: p.color || brandColor,
          total: p.total_listings || 0,
          onCount: p.on_listings || 0
        });
      });
    } else {
      (menus || []).forEach(m => {
        (m.listings || []).forEach(l => {
          if (!listingMap.has(l.platform)) {
            let brandColor = 'var(--primary-red)';
            if (l.platform.startsWith('grab')) brandColor = 'var(--green-main)';
            else if (l.platform.startsWith('shopee')) brandColor = 'var(--orange-main)';

            listingMap.set(l.platform, {
              code: l.platform,
              name: l.platform_name || getPlatformDisplayName(l.platform),
              color: l.platform_color || brandColor,
              total: 0,
              onCount: 0
            });
          }
          const entry = listingMap.get(l.platform);
          entry.total++;
          if (l.status === 'ON') {
            entry.onCount++;
          }
        });
      });
    }

    grandTotalListings = Array.from(listingMap.values()).reduce((sum, item) => sum + item.total, 0);
  }

  if (activePlatformFilter !== 'all' && !listingMap.has(activePlatformFilter)) {
    activePlatformFilter = 'all';
  }

  let html = `
        <div class="platform-chip ${activePlatformFilter === 'all' ? 'active-all' : ''}" id="pillAll" onclick="setPlatformFilter('all', this)">
          <span>Semua Aplikator</span>
          <span class="chip-badge" id="countPillAll">${grandTotalListings}</span>
        </div>
      `;

  const sortedListings = Array.from(listingMap.values()).sort((a, b) => {
    const order = (code) => {
      if (code.startsWith('gofood')) return 1;
      if (code.startsWith('grabfood')) return 2;
      if (code.startsWith('shopeefood')) return 3;
      return 4;
    };
    const ordA = order(a.code);
    const ordB = order(b.code);
    if (ordA !== ordB) return ordA - ordB;
    return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' });
  });

  sortedListings.forEach(l => {
    let activeClass = '';
    if (activePlatformFilter === l.code) {
      if (l.code.startsWith('gofood')) activeClass = 'active-gofood';
      else if (l.code.startsWith('grabfood')) activeClass = 'active-grabfood';
      else if (l.code.startsWith('shopeefood')) activeClass = 'active-shopeefood';
      else activeClass = 'active-all';
    }

    const offCount = l.total - l.onCount;
    const badgeTitle = `${l.onCount} ON · ${offCount} OFF · ${l.total} Total`;
    html += `
          <div class="platform-chip ${activeClass}" id="pill-${l.code}" onclick="setPlatformFilter('${l.code}', this)" title="${l.name}: ${badgeTitle}">
            <span class="chip-dot" style="background-color: ${l.color};"></span>
            <span>${l.name}</span>
            <span class="chip-badge" id="countPill-${l.code}" title="${badgeTitle}"><span style="color:var(--green-main)">${l.onCount}</span>/<span style="color:var(--gray-600,#64748b)">${l.total}</span></span>
            <button type="button" class="chip-external-btn" onclick="openExternalOfd('${l.code}', event)" title="Buka aplikasi/portal ${l.name}">
              <i class="bi bi-box-arrow-up-right"></i>
            </button>
          </div>
        `;
  });

  pillsContainer.innerHTML = html;
}

function getOptionEffectiveStatus(opt) {
  if (!opt) return 'ON';
  if (activePlatformFilter && activePlatformFilter !== 'all') {
    if (opt.platform_status) return opt.platform_status;
    const l = (opt.listings || []).find(x => x.platform === activePlatformFilter);
    if (l && l.status) return l.status;
  }
  return opt.aggregate_status || opt.status || 'ON';
}

function updateKpiCards(overview) {
  const curOverview = overview || lastOverviewData;
  const elTitleAll = document.getElementById('kpiTitleAll');
  const elTitleActive = document.getElementById('kpiTitleActive');
  const elTitleOff = document.getElementById('kpiTitleOff');
  const elIconAll = document.getElementById('kpiIconAll');
  const elTotal = document.getElementById('labelTotal');
  const elActive = document.getElementById('labelActive');
  const elOff = document.getElementById('labelOff');
  const elPercent = document.getElementById('labelPercent');
  const elProgress = document.getElementById('progressBarFill');

  if (activeTab === 'modifier') {
    if (elTitleAll) elTitleAll.innerText = 'Semua Variasi';
    if (elTitleActive) elTitleActive.innerText = 'Variasi ON';
    if (elTitleOff) elTitleOff.innerText = 'Variasi OFF';
    if (elIconAll) elIconAll.innerHTML = '<i class="bi bi-sliders"></i>';

    let totalMod = 0;
    let onMod = 0;
    let offMod = 0;
    const isSpecPlat = activePlatformFilter && activePlatformFilter !== 'all';

    (modifierList || []).forEach(group => {
      (group.options || []).forEach(opt => {
        const listings = opt.listings || [];
        if (listings.length > 0) {
          listings.forEach(l => {
            if (isSpecPlat && l.platform !== activePlatformFilter) return;
            totalMod++;
            if (l.status === 'ON') onMod++;
            else offMod++;
          });
        } else {
          totalMod++;
          const st = getOptionEffectiveStatus(opt);
          if (st === 'ON') onMod++;
          else offMod++;
        }
      });
    });

    if (elTotal) elTotal.innerText = totalMod;
    if (elActive) elActive.innerText = onMod;
    if (elOff) elOff.innerText = offMod;

    const pct = totalMod > 0 ? Math.round((onMod / totalMod) * 100) : 0;
    if (elProgress) elProgress.style.width = `${pct}%`;
    if (elPercent) elPercent.innerText = `${pct}% variasi aktif`;
  } else {
    // Menu tab
    if (elTitleAll) elTitleAll.innerText = 'Semua Menu';
    if (elTitleActive) elTitleActive.innerText = 'Menu ON';
    if (elTitleOff) elTitleOff.innerText = 'Menu OFF';
    if (elIconAll) elIconAll.innerHTML = '<i class="bi bi-grid-fill"></i>';

    const s = curOverview ? curOverview.stats : null;
    let total = s ? (s.total_menus || 0) : 0;
    let onCount = s ? (s.on_count || 0) : 0;
    let offCount = s ? ((s.off_count || 0) + (s.partial_count || 0)) : 0;

    if (activePlatformFilter && activePlatformFilter !== 'all' && curOverview) {
      const platData = (curOverview.platforms || []).find(p => p.code === activePlatformFilter);
      if (platData) {
        total = platData.total_listings;
        onCount = platData.on_listings;
        offCount = platData.off_listings;
      }
    } else if (curOverview && curOverview.platforms && curOverview.platforms.length > 0) {
      total = curOverview.platforms.reduce((sum, p) => sum + (Number(p.total_listings) || 0), 0);
      onCount = curOverview.platforms.reduce((sum, p) => sum + (Number(p.on_listings) || 0), 0);
      offCount = curOverview.platforms.reduce((sum, p) => sum + (Number(p.off_listings) || 0), 0);
    }

    if (elTotal) elTotal.innerText = total;
    if (elActive) elActive.innerText = onCount;
    if (elOff) elOff.innerText = offCount;

    const pct = total > 0 ? Math.round((onCount / total) * 100) : 0;
    if (elProgress) elProgress.style.width = `${pct}%`;
    if (elPercent) elPercent.innerText = `${pct}% menu aktif`;
  }
}

function renderHeader(overview) {
  if (overview) {
    lastOverviewData = overview;
  }
  const curOverview = overview || lastOverviewData;
  if (!curOverview || !curOverview.stats) return;

  updateKpiCards(curOverview);

  // Update header outlet title and badge
  if (typeof updateOutletDisplay === 'function') {
    updateOutletDisplay(selectedOutletId);
  }
  updateOutletSelectorDisplay();

  if (curOverview && curOverview.outlets) {
    lastOverviewOutlets = curOverview.outlets;
  }
  renderQuickOutletButtons(curOverview ? curOverview.outlets : null);
  if (outletDropdownOpen) renderOutletDropdownList(document.getElementById('outletSearchInput')?.value || '');

  // Render Dynamic Platform Filter Buttons
  renderPlatformPills(curOverview, menuList);

  // Render All Outlets Breakdown if in 'Semua Outlet'
  const breakdownWrap = document.getElementById('allOutletsBreakdownWrap');
  const breakdownList = document.getElementById('allOutletsBreakdownList');
  if (breakdownWrap && breakdownList) {
    if (selectedOutletId === 0 && overview.outlets && overview.outlets.length > 0) {
      const validOutlets = overview.outlets.filter(o => o.total_menus > 0);
      breakdownList.innerHTML = validOutlets.map(o => {
        const info = outletInfoMap[o.id] || { title: o.name, theme: 'Resto', themeBg: '#F1F5F9', themeColor: '#334155' };
        return `
              <div class="outlet-breakdown-card" onclick="selectOutletFromBreakdown(${o.id})" title="Beralih ke ${info.title}">
                <div class="outlet-breakdown-header">
                  <div class="outlet-breakdown-name">
                    <i class="bi bi-shop text-danger me-1"></i>${info.title}
                  </div>
                  <span class="badge border" style="font-size: 10.5px; font-weight: 700; border-radius: 6px; background-color: ${info.themeBg}; color: ${info.themeColor};">
                    ${info.theme}
                  </span>
                </div>
                <div class="outlet-breakdown-stats">
                  <span class="text-success fw-bold">${o.on_menus} ON</span>
                  <span class="text-muted">&bull;</span>
                  <span class="text-danger fw-bold">${o.off_menus} OFF</span>
                  <span class="text-muted ms-auto" style="font-size: 11px;">Lokasi: ${o.name}</span>
                </div>
              </div>
            `;
      }).join('');
      breakdownWrap.style.display = 'block';
    } else {
      breakdownWrap.style.display = 'none';
    }
  }
}

function selectOutletFromBreakdown(outletId) {
  handleOutletChange(outletId);
}

function filterByStatusSummary(status) {
  // Toggle off back to ALL if same filter clicked
  if (activeStatusFilter === status && status !== 'ALL') {
    status = 'ALL';
  }
  activeStatusFilter = status;
  ['statPillAll', 'statPillOn', 'statPillOff', 'statPillPartial'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('active-pill');
      el.classList.remove('active');
    }
  });
  if (status === 'ON') {
    const el = document.getElementById('statPillOn');
    if (el) {
      el.classList.add('active-pill');
      el.classList.add('active');
    }
  } else if (status === 'OFF') {
    const el = document.getElementById('statPillOff');
    if (el) {
      el.classList.add('active-pill');
      el.classList.add('active');
    }
  } else if (status === 'PARTIAL') {
    const el = document.getElementById('statPillPartial');
    if (el) {
      el.classList.add('active-pill');
      el.classList.add('active');
    }
  }
  // When status is ALL, keep all cards neutral without persistent highlight
  if (activeTab === 'modifier') {
    renderContent();
  } else {
    fetchData();
  }
}

function switchMainTab(tab) {
  activeTab = tab;
  const tabMenu = document.getElementById('tabBtnMenu');
  const tabMod = document.getElementById('tabBtnModifier');
  const tabDisc = document.getElementById('tabBtnDiscrepancy');
  if (tabMenu) tabMenu.classList.toggle('active', tab === 'menu');
  if (tabMod) tabMod.classList.toggle('active', tab === 'modifier');
  if (tabDisc) tabDisc.classList.toggle('active', tab === 'discrepancy');

  const discControls = document.getElementById('discrepancyControls');
  if (discControls) discControls.style.display = (tab === 'discrepancy') ? 'block' : 'none';

  const groupToolbar = document.getElementById('groupActionToolbar');
  if (groupToolbar) {
    if (tab === 'menu' || tab === 'modifier') {
      groupToolbar.classList.remove('d-none');
      groupToolbar.classList.add('d-flex');
    } else {
      groupToolbar.classList.remove('d-flex');
      groupToolbar.classList.add('d-none');
    }
  }

  const searchInput = document.getElementById('menuSearchInput');
  if (searchInput) {
    if (tab === 'menu') searchInput.placeholder = 'Cari nama menu...';
    else if (tab === 'modifier') searchInput.placeholder = 'Cari nama variasi...';
    else searchInput.placeholder = 'Cari nama menu...';
  }

  updateKpiCards();
  renderPlatformPills(lastOverviewData, menuList);
  renderQuickOutletButtons();
  renderContent();
}

function setStatusFilter(status, el) {
  filterByStatusSummary(status);
}

function setPlatformFilter(platform, el) {
  activePlatformFilter = platform;
  document.querySelectorAll('.platform-pills-wrap .platform-chip').forEach(p => {
    p.classList.remove('active-all', 'active-gofood', 'active-grabfood', 'active-shopeefood');
  });

  if (el) {
    if (platform === 'all') el.classList.add('active-all');
    else if (platform.startsWith('gofood')) el.classList.add('active-gofood');
    else if (platform.startsWith('grabfood')) el.classList.add('active-grabfood');
    else if (platform.startsWith('shopeefood')) el.classList.add('active-shopeefood');
    else el.classList.add('active-all');
  }

  fetchData();
  if (typeof fetchDiscrepancyData === 'function') {
    activeDiscrepancyPlatformFilter = platform;
    fetchDiscrepancyData();
  }
}

const outletInfoMap = {
  0: {
    title: "Multi-Resto (3 Outlet Aktif)",
    theme: "3 Outlet",
    themeBg: "#F8FAFC",
    themeColor: "#475569",
    themeBorder: "#CBD5E1",
    location: "Semua Outlet",
    brand: "Multi-Resto Group"
  },
  1: {
    title: "Penyetan Uwenak - Sambikerep",
    theme: "Penyetan",
    themeBg: "#FEF2F2",
    themeColor: "#DC2626",
    themeBorder: "#FECACA",
    location: "Sambikerep",
    brand: "Waroenk Penyetan Uwenak"
  },
  2: {
    title: "Penyetan Uwenak - Gwalk Citraland",
    theme: "Penyetan",
    themeBg: "#FEF2F2",
    themeColor: "#DC2626",
    themeBorder: "#FECACA",
    location: "Gwalk",
    brand: "Waroenk Penyetan Uwenak"
  },
  3: {
    title: "Golden Wok Chinese Food - Northwest",
    theme: "Chinese Food",
    themeBg: "#EFF6FF",
    themeColor: "#2563EB",
    themeBorder: "#BFDBFE",
    location: "Northwest",
    brand: "Depot Oriental Golden Wok"
  }
};

function updateOutletDisplay(outletId) {
  const info = outletInfoMap[outletId] || outletInfoMap[1];
  const titleEl = document.getElementById('outletDisplayTitle');
  const badgeEl = document.getElementById('outletThemeBadge');
  if (titleEl) {
    titleEl.textContent = info.title;
  }
  if (badgeEl) {
    badgeEl.textContent = info.theme;
    badgeEl.style.backgroundColor = info.themeBg;
    badgeEl.style.color = info.themeColor;
    badgeEl.style.borderColor = info.themeBorder;
  }
  const ctaWrap = document.getElementById('quickOutletCtaWrap');
  if (ctaWrap) {
    ctaWrap.style.display = (outletId === 0) ? 'flex' : 'none';
  }
}

function switchMenuListTab(tab) {
  activeMenuListTab = tab;
  localStorage.setItem('foodmaster_menu_list_tab', tab);
  renderContent();
}

function toggleMenuSection(section) {
  if (section === 'sistem') menuSectionSistemCollapsed = !menuSectionSistemCollapsed;
  else if (section === 'manual') menuSectionManualCollapsed = !menuSectionManualCollapsed;
  else if (section === 'ungrouped') menuSectionUngroupedCollapsed = !menuSectionUngroupedCollapsed;
  renderContent();
}

async function loadOutlets() {
  try {
    const res = await fetch('/api/outlets');
    const data = await res.json();
    if (data.success && data.outlets && data.outlets.length) {
      loadedOutlets = data.outlets;
      populateOutletSelector();
    }
  } catch (e) {
    console.warn('Failed to load outlets:', e);
  }
}

const OUTLET_COLOR_MAP = { 1: '#E2211C', 2: '#00B14F', 3: '#EAB308' };

function populateOutletSelector() {
  if (!loadedOutlets.length) return;
  renderOutletDropdownList();
  updateOutletSelectorDisplay();
  renderQuickOutletButtons(lastOverviewOutlets);

  const modalOutletSelect = document.getElementById('modalGroupOutletChoice');
  if (modalOutletSelect) {
    const prevVal = modalOutletSelect.value;
    modalOutletSelect.innerHTML = loadedOutlets.map(o =>
      `<option value="${o.id}">${escapeAttr(o.outlet_name || o.name)}</option>`
    ).join('');
    if (prevVal && loadedOutlets.some(o => String(o.id) === String(prevVal))) {
      modalOutletSelect.value = prevVal;
    }
  }
}

function renderOutletDropdownList(filterText = '') {
  const list = document.getElementById('outletDropdownList');
  if (!list) return;

  const q = filterText.toLowerCase().trim();

  const allOptions = [
    { id: 0, label: 'Semua Outlet', color: null }
  ];
  loadedOutlets.forEach(o => {
    allOptions.push({
      id: o.id,
      label: o.outlet_name || o.name,
      color: OUTLET_COLOR_MAP[o.id] || '#6c757d'
    });
  });

  const filtered = q
    ? allOptions.filter(op => op.label.toLowerCase().includes(q))
    : allOptions;

  if (filtered.length === 0) {
    list.innerHTML = `<div class="outlet-dd-item" style="color:var(--gray-500);font-style:italic;font-size:12px;pointer-events:none;">Tidak ada hasil</div>`;
    return;
  }

  list.innerHTML = filtered.map(op => {
    const isSelected = op.id === selectedOutletId;
    const dotHtml = op.color
      ? `<span class="outlet-dd-dot" style="background:${op.color};"></span>`
      : `<i class="bi bi-geo-alt" style="font-size:12px;color:var(--gray-400);flex-shrink:0;"></i>`;
    const checkHtml = isSelected ? `<i class="outlet-dd-check bi bi-check2"></i>` : '';
    return `<div class="outlet-dd-item ${isSelected ? 'is-selected' : ''}" data-outlet-id="${op.id}" onclick="selectOutletFromDropdown(${op.id})">${dotHtml}<span class="outlet-dd-name">${op.label}</span>${checkHtml}</div>`;
  }).join('');
}

function updateOutletSelectorDisplay() {
  const input = document.getElementById('outletSearchInput');
  const dot = document.getElementById('outletSelDot');
  if (!input) return;
  if (selectedOutletId === 0) {
    input.value = '';
    input.placeholder = 'Semua Outlet';
    if (dot) dot.style.display = 'none';
  } else {
    const o = loadedOutlets.find(x => parseInt(x.id) === selectedOutletId);
    if (o) {
      input.value = o.outlet_name || o.name;
      input.placeholder = '';
      const color = OUTLET_COLOR_MAP[o.id] || '#6c757d';
      if (dot) { dot.style.background = color; dot.style.display = 'inline-block'; }
    }
  }
}

let outletDropdownOpen = false;

function toggleOutletDropdown(_event) {
  const list = document.getElementById('outletDropdownList');
  const display = document.getElementById('outletSelectDisplay');
  const input = document.getElementById('outletSearchInput');
  if (!list) return;
  if (outletDropdownOpen) {
    closeOutletDropdown();
  } else {
    outletDropdownOpen = true;
    list.style.display = 'block';
    display?.classList.add('is-open');
    if (input) {
      // Keep placeholder showing current name, clear only the value so typing starts fresh
      const curText = input.value;
      input.placeholder = curText || input.placeholder;
      input.value = '';
      input.focus();
    }
    renderOutletDropdownList('');
  }
}

function closeOutletDropdown() {
  const list = document.getElementById('outletDropdownList');
  const display = document.getElementById('outletSelectDisplay');
  outletDropdownOpen = false;
  if (list) list.style.display = 'none';
  display?.classList.remove('is-open');
  updateOutletSelectorDisplay();
}

function filterOutletDropdown(value) {
  if (!outletDropdownOpen) {
    const list = document.getElementById('outletDropdownList');
    const display = document.getElementById('outletSelectDisplay');
    outletDropdownOpen = true;
    if (list) list.style.display = 'block';
    display?.classList.add('is-open');
  }
  renderOutletDropdownList(value);
}

function handleOutletSearchKey(event) {
  if (event.key === 'Escape') { closeOutletDropdown(); return; }
  if (event.key === 'Enter') {
    const focused = document.querySelector('.outlet-dd-item.is-focused');
    if (focused) focused.click();
    return;
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const items = document.querySelectorAll('.outlet-dd-item');
    if (!items.length) return;
    const curIdx = [...items].findIndex(el => el.classList.contains('is-focused'));
    items.forEach(el => el.classList.remove('is-focused'));
    let next = event.key === 'ArrowDown' ? curIdx + 1 : curIdx - 1;
    if (next < 0) next = items.length - 1;
    if (next >= items.length) next = 0;
    items[next].classList.add('is-focused');
    items[next].scrollIntoView({ block: 'nearest' });
  }
}

function selectOutletFromDropdown(outletId) {
  closeOutletDropdown();
  handleOutletChange(outletId);
}

let lastOverviewOutlets = [];

function renderQuickOutletButtons(outletsData) {
  const ctaButtons = document.getElementById('quickOutletCtaButtons');
  if (!ctaButtons) return;

  const rawList = (loadedOutlets && loadedOutlets.length) ? loadedOutlets : (outletsData || []);
  if (!rawList.length) return;

  const statsList = (outletsData && outletsData.length) ? outletsData : lastOverviewOutlets;
  const colorMap = { 1: '#E2211C', 2: '#00B14F', 3: '#EAB308' };

  ctaButtons.innerHTML = rawList.map(o => {
    const color = colorMap[o.id] || '#6c757d';
    const theme = o.theme ? o.theme.split(' ')[0] : (o.resto_name || '');
    const displayName = o.outlet_name || o.name;

    // Calculate stats for this outlet
    let total = 0, on = 0, off = 0;
    let unitLabel = 'Menu';
    if (activeTab === 'modifier') {
      unitLabel = 'Variasi';
      const isSpecPlat = activePlatformFilter && activePlatformFilter !== 'all';
      const srcModList = (allOutletsModifierList && allOutletsModifierList.length)
        ? allOutletsModifierList
        : (selectedOutletId === o.id || selectedOutletId === 0 ? modifierList : []);
      const oGroups = srcModList.filter(g => g.outlet_id === o.id);
      const oAllOpts = oGroups.flatMap(g => g.options || []);
      oAllOpts.forEach(opt => {
        const listings = opt.listings || [];
        if (listings.length > 0) {
          listings.forEach(l => {
            if (isSpecPlat && l.platform !== activePlatformFilter) return;
            total++;
            if (l.status === 'ON') on++;
            else off++;
          });
        } else {
          total++;
          if (getOptionEffectiveStatus(opt) === 'ON') on++;
          else off++;
        }
      });
    } else {
      const isSpecPlat = activePlatformFilter && activePlatformFilter !== 'all';
      const searchVal = (document.getElementById('menuSearchInput')?.value || '').trim();
      const isUnfilteredMenuList = activeStatusFilter === 'ALL' && !isSpecPlat && !searchVal;
      let outletItems = [];
      if ((selectedOutletId === 0 || selectedOutletId === o.id) && isUnfilteredMenuList && menuList && menuList.length > 0) {
        outletItems = menuList.filter(m => m.outlet_id === o.id);
      } else if (allOutletsMenuList && allOutletsMenuList.length > 0) {
        outletItems = allOutletsMenuList.filter(m => m.outlet_id === o.id);
      } else if (menuList && menuList.length > 0) {
        outletItems = menuList.filter(m => m.outlet_id === o.id);
      }

      if (outletItems.length > 0) {
        outletItems.forEach(it => {
          const listings = it.listings || [];
          if (listings.length > 0) {
            listings.forEach(l => {
              if (isSpecPlat && l.platform !== activePlatformFilter) return;
              total++;
              if (l.status === 'ON') on++;
              else off++;
            });
          } else if (!isSpecPlat) {
            total++;
            if (it.aggregate_status === 'ON') on++;
            else off++;
          }
        });
      } else {
        const statObj = (statsList || []).find(x => x.id === o.id);
        if (statObj) {
          total = statObj.total_menus !== undefined ? statObj.total_menus : (statObj.total || 0);
          on = statObj.on_menus !== undefined ? statObj.on_menus : (statObj.on || 0);
          off = (statObj.off_menus !== undefined ? statObj.off_menus : (statObj.off || 0)) + (statObj.partial_menus || 0);
        }
      }
    }

    return `
          <button type="button" class="btn-quick-outlet-pill" onclick="handleOutletChange('${o.id}')" title="Beralih langsung ke ${escapeAttr(displayName)}">
            <div class="quick-outlet-pill-top">
              <span class="quick-outlet-dot" style="background-color: ${color};"></span>
              <span class="quick-outlet-name">${escapeAttr(displayName)}</span>
            </div>
            <div class="quick-outlet-stats-row">
              <span class="quick-outlet-total">${total} ${unitLabel}</span>
              <span class="quick-outlet-stat-dot">&bull;</span>
              <span class="quick-outlet-active">${on} ON</span>
              <span class="quick-outlet-stat-dot">&bull;</span>
              <span class="quick-outlet-inactive ${off > 0 ? 'has-off' : ''}">${off} OFF</span>
            </div>
          </button>
        `;
  }).join('');
}

function handleOutletChange(val) {
  selectedOutletId = parseInt(val);
  updateOutletSelectorDisplay();
  localStorage.setItem('foodmaster_selected_outlet_id', String(selectedOutletId));
  const dynamicName = loadedOutlets.length
    ? (loadedOutlets.find(o => parseInt(o.id) === selectedOutletId) || {}).outlet_name || 'Outlet'
    : ({ 0: 'all', 1: 'Sambikerep', 2: 'Gwalk', 3: 'Northwest' }[selectedOutletId] || 'Sambikerep');
  localStorage.setItem('foodmaster_selected_outlet_name', selectedOutletId === 0 ? 'all' : dynamicName);
  activePlatformFilter = 'all'; // Reset filter saat berganti outlet
  updateOutletDisplay(selectedOutletId);
  clearSelection();
  updateActiveGroupsBadge();
  fetchData();
  if (typeof fetchDiscrepancyData === 'function') {
    fetchDiscrepancyData();
  }
}

let searchDebounceTimer = null;
function handleSearchInput(val) {
  searchQuery = val;
  discrepancySearchQuery = val;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    if (activeTab === 'discrepancy') {
      fetchDiscrepancyData();
    } else {
      fetchData();
    }
  }, 250);
}

function toggleRowExpand(id) {
  expandedMap[id] = !expandedMap[id];
  renderContent();
}

function renderContent() {
  const container = document.getElementById('itemListContainer');
  const groupToolbar = document.getElementById('groupActionToolbar');
  if (groupToolbar) {
    if (activeTab === 'menu' || activeTab === 'modifier') {
      groupToolbar.classList.remove('d-none');
      groupToolbar.classList.add('d-flex');
    } else {
      groupToolbar.classList.remove('d-flex');
      groupToolbar.classList.add('d-none');
    }
  }
  if (activeTab === 'menu') {
    renderMenuCards(container);
  } else if (activeTab === 'modifier') {
    renderModifierCards(container);
  } else if (activeTab === 'discrepancy') {
    renderDiscrepancyCards(container);
  }
}

async function fetchDiscrepancyData() {
  try {
    const url = `/api/menu-discrepancies?outlet_id=${selectedOutletId}&search=${encodeURIComponent(discrepancySearchQuery)}&discrepancy_type=${activeDiscrepancyTypeFilter}&platform=${activeDiscrepancyPlatformFilter}`;
    let resData = null;
    try {
      const res = await fetch(url);
      if (res.ok) {
        resData = await res.json();
      }
    } catch (e) {
      console.warn('Backend discrepancy endpoint error, fallback to mock data:', e);
    }

    if (!resData || !resData.success) {
      const outletData = fallbackDiscrepancies[selectedOutletId] || fallbackDiscrepancies[1];
      let items = [...outletData.items];
      if (discrepancySearchQuery) {
        const q = discrepancySearchQuery.toLowerCase();
        items = items.filter(it => it.name.toLowerCase().includes(q));
      }
      if (activeDiscrepancyTypeFilter !== 'ALL') {
        items = items.filter(it => it.discrepancy_type === activeDiscrepancyTypeFilter);
      }
      if (activeDiscrepancyPlatformFilter !== 'all') {
        const p = activeDiscrepancyPlatformFilter;
        items = items.filter(it => it.platforms[p] && (it.platforms[p].available || it.platforms[p].status === 'CANDIDATE_FOUND'));
      }
      resData = {
        success: true,
        summary: outletData.summary,
        items: items
      };
    }

    // Rule 1: Exclude menu that is available on all 3 platforms from discrepancy list
    discrepancyList = (resData.items || []).filter(item => {
      return item.platform_count < 3 || item.discrepancy_type === 'NAME_MISMATCH';
    });

    discrepancySummary = resData.summary || {
      total_discrepancies: discrepancyList.length,
      one_platform_count: 0,
      two_platforms_count: 0,
      name_mismatch_count: 0
    };

    renderDiscrepancySummary();

    if (activeTab === 'discrepancy') {
      renderDiscrepancyCards(document.getElementById('itemListContainer'));
    }
  } catch (err) {
    console.error('Fetch discrepancy error:', err);
  }
}

function renderDiscrepancySummary() {
  if (!discrepancySummary) return;
  const s = discrepancySummary;
  const totalEl = document.getElementById('statDiscrepancyTotal');
  const oneEl = document.getElementById('statDiscrepancyOne');
  const twoEl = document.getElementById('statDiscrepancyTwo');
  const misEl = document.getElementById('statDiscrepancyMismatch');
  const headerBadge = document.getElementById('badgeDiscrepancyHeader');

  if (totalEl) totalEl.innerText = s.total_discrepancies;
  if (oneEl) oneEl.innerText = s.one_platform_count;
  if (twoEl) twoEl.innerText = s.two_platforms_count;
  if (misEl) misEl.innerText = s.name_mismatch_count;
  if (headerBadge) headerBadge.innerText = s.total_discrepancies;

  const chipAll = document.getElementById('discChipAllCount');
  const chipOne = document.getElementById('discChipOneCount');
  const chipTwo = document.getElementById('discChipTwoCount');
  const chipMis = document.getElementById('discChipMismatchCount');
  if (chipAll) chipAll.innerText = s.total_discrepancies;
  if (chipOne) chipOne.innerText = s.one_platform_count;
  if (chipTwo) chipTwo.innerText = s.two_platforms_count;
  if (chipMis) chipMis.innerText = s.name_mismatch_count;
}

function renderDiscrepancyCards(container) {
  if (!container) return;
  if (discrepancyList.length === 0) {
    container.innerHTML = `
          <div class="text-center py-5 bg-white rounded-3 border">
            <i class="bi bi-check2-circle text-success fs-1"></i>
            <div class="fw-bold mt-2" style="font-size: 14px;">Semua Menu Sinkron Sempurna</div>
            <div class="text-muted small mt-1">Tidak ada ketidaksinkronan katalog untuk filter atau outlet ini.</div>
          </div>
        `;
    return;
  }

  container.innerHTML = discrepancyList.map(item => {
    const isReviewed = !!reviewedDiscrepancies[item.id];
    const isExpanded = !!expandedDiscrepancyMap[item.id];
    const gofood = item.platforms.gofood;
    const grabfood = item.platforms.grabfood;
    const shopeefood = item.platforms.shopeefood;

    let badgeTypeClass = 'status-PARTIAL';
    if (item.discrepancy_type === 'ONE_PLATFORM') {
      badgeTypeClass = 'status-OFF';
    } else if (item.discrepancy_type === 'NAME_MISMATCH') {
      badgeTypeClass = 'status-PARTIAL';
    }

    const onlinePrice = (gofood && gofood.price) || (grabfood && grabfood.price) || (shopeefood && shopeefood.price) || 27000;

    return `
          <div class="item-card mb-3">
            <div class="item-top-row">
              <div class="item-info-col">
                <div class="item-name-heading d-flex align-items-center flex-wrap gap-2">
                  <span>${item.name}</span>
                  ${isReviewed ? '<span class="badge-auto-tag bg-success text-white">Sudah Diperiksa</span>' : ''}
                </div>
                <div class="item-meta-outlet">${item.full_outlet_name || getOutletDisplayName(item) || item.outlet_name}</div>
                <div class="item-meta-online-price">Online: Rp ${onlinePrice.toLocaleString('id-ID')}</div>

                ${item.candidates && item.candidates.length > 0 ? `
                  <div class="mt-1">
                    <span class="chip-warning-text">
                      <i class="bi bi-exclamation-triangle-fill"></i> Ada kandidat di ${item.candidates[0].platform_name} (${item.candidates[0].similarity_score}% mirip)
                    </span>
                  </div>

                  <!-- Candidate Review Box (Requirement 1 & Manual Grouping) -->
                  <div class="candidate-review-box mt-2">
                    <div class="candidate-header">
                      <i class="bi bi-exclamation-triangle-fill text-warning"></i>
                      <span>Kandidat Nama Mirip Antarplatform (Perlu Pemeriksaan Owner)</span>
                    </div>

                    <div class="candidate-comparison-table">
                      <!-- Category 1: Nama Sama (GoFood) -->
                      <div class="platform-match-row">
                        <div class="d-flex align-items-center gap-2">
                          <span class="chip-dot" style="background-color: var(--primary-red);"></span>
                          <strong style="width: 75px;">GoFood:</strong>
                          <span class="text-dark">${gofood && gofood.name ? gofood.name : '-'}</span>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                          <span class="badge bg-success-subtle text-success border border-success-subtle" style="font-size: 10px;">
                            <i class="bi bi-check-circle me-1"></i> Nama Sama
                          </span>
                          <span class="fw-semibold text-muted">Rp ${(gofood && gofood.price || onlinePrice).toLocaleString('id-ID')}</span>
                        </div>
                      </div>

                      <!-- Category 2: Nama Mirip (GrabFood Candidate) -->
                      <div class="platform-match-row highlight-candidate">
                        <div class="d-flex align-items-center gap-2">
                          <span class="chip-dot" style="background-color: var(--green-main);"></span>
                          <strong style="width: 75px;">GrabFood:</strong>
                          <span class="text-dark fw-bold">${item.candidates[0].candidate_name}</span>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                          <span class="badge bg-warning text-dark" style="font-size: 10px;">
                            <i class="bi bi-search me-1"></i> Nama Mirip (${item.candidates[0].similarity_score}%)
                          </span>
                          <span class="fw-semibold text-muted">Rp ${(item.candidates[0].candidate_price || onlinePrice).toLocaleString('id-ID')}</span>
                        </div>
                      </div>

                      <!-- Category 1: Nama Sama (ShopeeFood) -->
                      <div class="platform-match-row">
                        <div class="d-flex align-items-center gap-2">
                          <span class="chip-dot" style="background-color: var(--orange-main);"></span>
                          <strong style="width: 75px;">ShopeeFood:</strong>
                          <span class="text-dark">${shopeefood && shopeefood.name ? shopeefood.name : '-'}</span>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                          <span class="badge bg-success-subtle text-success border border-success-subtle" style="font-size: 10px;">
                            <i class="bi bi-check-circle me-1"></i> Nama Sama
                          </span>
                          <span class="fw-semibold text-muted">Rp ${(shopeefood && shopeefood.price || onlinePrice).toLocaleString('id-ID')}</span>
                        </div>
                      </div>
                    </div>

                    <div class="candidate-note-text">
                      <i class="bi bi-info-circle me-1"></i>
                      ${item.candidates[0].note}
                    </div>

                    <div class="candidate-action-buttons">
                      ${candidateResolutions[item.id] === 'SAME' ? `
                        <span class="badge bg-success text-white py-1 px-3 fw-bold" style="font-size: 11px;">
                          <i class="bi bi-check2-all me-1"></i> Sudah Masuk Grup (Menu Sama)
                        </span>
                        <button class="btn btn-sm btn-outline-secondary py-0 px-2 fw-semibold" style="font-size: 11px; height: 24px;" onclick="undoCandidateResolution(${item.id})">
                          Batalkan Keputusan
                        </button>
                      ` : candidateResolutions[item.id] === 'DIFFERENT' ? `
                        <span class="badge bg-secondary text-white py-1 px-3 fw-bold" style="font-size: 11px;">
                          <i class="bi bi-x-circle me-1"></i> Dikonfirmasi Menu Berbeda
                        </span>
                        <button class="btn btn-sm btn-outline-secondary py-0 px-2 fw-semibold" style="font-size: 11px; height: 24px;" onclick="undoCandidateResolution(${item.id})">
                          Batalkan Keputusan
                        </button>
                      ` : `
                        <button class="btn btn-sm btn-success fw-bold py-1 px-3" style="font-size: 11.5px;" onclick="resolveCandidateAsSame(${item.id})">
                          <i class="bi bi-collection me-1"></i> Tandai Menu Sama &amp; Gabungkan ke Grup
                        </button>
                        <button class="btn btn-sm btn-outline-danger fw-semibold py-1 px-3" style="font-size: 11.5px;" onclick="resolveCandidateAsDifferent(${item.id})">
                          <i class="bi bi-slash-circle me-1"></i> Tandai Menu Berbeda
                        </button>
                      `}
                    </div>
                  </div>
                ` : ''}
              </div>

              <div class="item-actions-col">
                <div class="price-box">
                  <span class="rp-prefix">Aplikator</span>${item.platform_count}/3
                </div>

                <span class="status-badge-pill ${badgeTypeClass}" style="font-size: 11px;">${item.discrepancy_label}</span>

                <button type="button" class="btn btn-sm btn-outline-danger fw-bold px-2 py-1" style="font-size: 11px; border-radius: 6px; height: 26px; display: inline-flex; align-items: center; gap: 4px;" onclick="openDiscrepancyDetail(${item.id})">
                  <i class="bi bi-search"></i> Detail
                </button>
              </div>
            </div>

            <!-- Drawer Trigger: Detail 3 Aplikator (Identik dengan Menu Card) -->
            <div class="channel-expand-trigger" onclick="toggleDiscrepancyExpand(${item.id})">
              <i class="bi bi-sliders"></i>
              <span>${isExpanded ? 'Tutup Kontrol Aplikator OFD' : `Lihat Kontrol 3 Aplikator OFD (${item.discrepancy_label})`}</span>
              <i class="bi ${isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}" style="font-size: 11px;"></i>
            </div>

            <!-- Expandable Platform Box (Identik dengan channels-subcard-box) -->
            ${isExpanded ? `
              <div class="channels-subcard-box">
                <div class="channels-subcard-header">
                  <span><i class="bi bi-sliders me-1"></i> Rincian Status Aplikator (${item.name})</span>
                  <div class="channel-quick-actions">
                    <button class="btn-quick-micro" style="color: var(--gray-700);" onclick="openDiscrepancyDetail(${item.id})">Analisis Lengkap</button>
                  </div>
                </div>

                <!-- GoFood Sub-row -->
                <div class="channel-sub-row">
                  <div class="channel-brand-badge">
                    <span class="brand-dot-indicator" style="background-color: var(--primary-red);"></span>
                    <div>
                      <div class="channel-brand-title">GoFood: <span class="fw-bold text-dark">${gofood && gofood.name ? gofood.name : (gofood && gofood.available ? item.name : 'Tidak terdaftar')}</span></div>
                      <div class="channel-sub-meta">
                        ${gofood && gofood.available ? 'Rp ' + (gofood.price || onlinePrice).toLocaleString('id-ID') : (gofood && gofood.reason ? gofood.reason : 'Menu tidak terdaftar')}
                      </div>
                    </div>
                  </div>
                  <div>
                    ${renderPlatformTag('GoFood', '#E2211C', gofood)}
                  </div>
                </div>

                <!-- GrabFood Sub-row -->
                <div class="channel-sub-row">
                  <div class="channel-brand-badge">
                    <span class="brand-dot-indicator" style="background-color: var(--green-main);"></span>
                    <div>
                      <div class="channel-brand-title">GrabFood: <span class="fw-bold text-dark">${grabfood && grabfood.name ? grabfood.name : (grabfood && grabfood.available ? item.name : 'Tidak terdaftar')}</span></div>
                      <div class="channel-sub-meta">
                        ${grabfood && grabfood.available ? 'Rp ' + (grabfood.price || onlinePrice).toLocaleString('id-ID') : (grabfood && grabfood.reason ? grabfood.reason : 'Menu tidak terdaftar')}
                      </div>
                    </div>
                  </div>
                  <div>
                    ${renderPlatformTag('GrabFood', '#00B14F', grabfood)}
                  </div>
                </div>

                <!-- ShopeeFood Sub-row -->
                <div class="channel-sub-row">
                  <div class="channel-brand-badge">
                    <span class="brand-dot-indicator" style="background-color: var(--orange-main);"></span>
                    <div>
                      <div class="channel-brand-title">ShopeeFood: <span class="fw-bold text-dark">${shopeefood && shopeefood.name ? shopeefood.name : (shopeefood && shopeefood.available ? item.name : 'Tidak terdaftar')}</span></div>
                      <div class="channel-sub-meta">
                        ${shopeefood && shopeefood.available ? 'Rp ' + (shopeefood.price || onlinePrice).toLocaleString('id-ID') : (shopeefood && shopeefood.reason ? shopeefood.reason : 'Menu tidak terdaftar')}
                      </div>
                    </div>
                  </div>
                  <div>
                    ${renderPlatformTag('ShopeeFood', '#EE4D2D', shopeefood)}
                  </div>
                </div>

                <!-- Candidate Mismatch Warning (Requirement #6: Never auto-merge) -->
                ${item.candidates && item.candidates.length > 0 ? `
                  <div class="candidate-mismatch-box">
                    <div class="d-flex align-items-center justify-content-between mb-1">
                      <strong><i class="bi bi-exclamation-triangle-fill text-warning me-1"></i> Kandidat di ${item.candidates[0].platform_name}: "${item.candidates[0].candidate_name}"</strong>
                      <span class="badge bg-warning text-dark" style="font-size: 9.5px;">${item.candidates[0].similarity_score}% Mirip</span>
                    </div>
                    <div>${item.candidates[0].note}</div>
                  </div>
                ` : ''}

              </div>
            ` : ''}

          </div>
        `;
  }).join('');
}

function toggleDiscrepancyExpand(id) {
  expandedDiscrepancyMap[id] = !expandedDiscrepancyMap[id];
  renderContent();
}

function renderPlatformTag(platName, color, p) {
  if (!p) {
    return `<span class="plat-avail-tag tag-unavail"><span class="chip-dot" style="background-color: ${color};"></span> ${platName}: <i class="bi bi-x-circle-fill"></i> Tidak Ada</span>`;
  }
  if (p.status === 'CANDIDATE_FOUND') {
    return `<span class="plat-avail-tag tag-check"><span class="chip-dot" style="background-color: ${color};"></span> ${platName}: <i class="bi bi-question-circle-fill"></i> Perlu Diperiksa</span>`;
  }
  if (p.available) {
    const priceStr = p.price ? ` (Rp ${(p.price / 1000).toFixed(0)}k)` : '';
    return `<span class="plat-avail-tag tag-avail"><span class="chip-dot" style="background-color: ${color};"></span> ${platName}: <i class="bi bi-check-circle-fill"></i> Ada${priceStr}</span>`;
  }
  return `<span class="plat-avail-tag tag-unavail"><span class="chip-dot" style="background-color: ${color};"></span> ${platName}: <i class="bi bi-x-circle-fill"></i> Tidak Ada</span>`;
}

function openDiscrepancyDetail(id) {
  currentDetailItemId = id;
  const item = discrepancyList.find(it => it.id === id);
  if (!item) return;

  const isReviewed = !!reviewedDiscrepancies[id];
  const modalBody = document.getElementById('discrepancyModalBody');
  const timestampEl = document.getElementById('modalSyncTimestamp');
  const toggleBtn = document.getElementById('btnToggleReviewed');

  if (timestampEl) {
    timestampEl.innerHTML = `<i class="bi bi-clock-history me-1"></i> Sinkronisasi terakhir: ${item.last_sync} (Pemeriksaan otomatis)`;
  }

  if (toggleBtn) {
    if (isReviewed) {
      toggleBtn.className = 'btn btn-sm btn-outline-success fw-bold px-3';
      toggleBtn.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> Sudah Diperiksa (Batal)';
    } else {
      toggleBtn.className = 'btn btn-sm btn-danger fw-bold px-3';
      toggleBtn.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Tandai Sudah Diperiksa';
    }
  }

  let badgeBg = 'bg-primary-subtle text-primary border border-primary-subtle';
  if (item.discrepancy_type === 'ONE_PLATFORM') badgeBg = 'bg-danger-subtle text-danger border border-danger-subtle';
  if (item.discrepancy_type === 'NAME_MISMATCH') badgeBg = 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';

  modalBody.innerHTML = `
        <!-- Item Overview Header -->
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h5 class="fw-bold mb-1 text-dark">${item.name}</h5>
              <div class="text-muted small">
                <i class="bi bi-shop me-1"></i> Outlet: <strong>${item.outlet_name}</strong> &bull;
                <span class="badge ${badgeBg} ms-1">${item.discrepancy_label}</span>
              </div>
            </div>
            <div class="text-end">
              <span class="badge bg-secondary-subtle text-secondary border px-2 py-1" style="font-size: 11px;">
                ${item.platform_count} dari 3 Platform
              </span>
              <div class="mt-1" id="modalReviewedBadge">
                ${isReviewed ? '<span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-check-circle-fill me-1"></i>Telah Ditinjau Owner</span>' : '<span class="badge bg-secondary-subtle text-muted border">Belum Ditinjau</span>'}
              </div>
            </div>
          </div>
        </div>

        <!-- Section: Platform Breakdown (Found vs Not Found) -->
        <div class="mb-3">
          <div class="fw-bold small text-dark mb-2">
            <i class="bi bi-diagram-3 me-1 text-danger"></i> Rincian Ketersediaan Katalog Lintas Platform:
          </div>
          <div class="d-flex flex-column gap-2">
            ${renderPlatformModalRow('GoFood', '#E2211C', item.platforms.gofood)}
            ${renderPlatformModalRow('GrabFood', '#00B14F', item.platforms.grabfood)}
            ${renderPlatformModalRow('ShopeeFood', '#EE4D2D', item.platforms.shopeefood)}
          </div>
        </div>

        <!-- Section: Candidate Mismatch (Requirement #6: Never auto-merge) -->
        ${item.candidates && item.candidates.length > 0 ? `
          <div class="candidate-mismatch-box mb-3 p-3">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <div class="fw-bold text-dark">
                <i class="bi bi-exclamation-triangle-fill text-warning me-1"></i> Kandidat Menu Serupa (Nama Berbeda)
              </div>
              <span class="badge bg-warning text-dark">Kemiripan ${item.candidates[0].similarity_score}%</span>
            </div>
            <div class="small mb-2">
              Ditemukan item di katalog <strong>${item.candidates[0].platform_name}</strong> dengan nama:
              <div class="p-2 bg-white rounded border mt-1">
                <span class="fw-bold text-dark">"${item.candidates[0].candidate_name}"</span> &bull; Harga: Rp ${(item.candidates[0].candidate_price || 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div class="alert alert-warning py-2 px-3 small mb-2 border-0" style="font-size: 11px; line-height: 1.4;">
              <i class="bi bi-shield-exclamation me-1"></i> <strong>Pemberitahuan Sistem:</strong> Menu ini tidak digabungkan otomatis untuk menjaga konsistensi data. Pastikan apakah ini menu yang sama atau resep berbeda sebelum mengubah di portal merchant ${item.candidates[0].platform_name}.
            </div>

            <!-- Resolution Action Buttons inside Modal -->
            <div class="candidate-action-buttons">
              ${candidateResolutions[item.id] === 'SAME' ? `
                <span class="badge bg-success text-white py-1 px-3 fw-bold" style="font-size: 11.5px;">
                  <i class="bi bi-check2-all me-1"></i> Sudah Digabung Sebagai Menu Sama
                </span>
                <button class="btn btn-sm btn-outline-secondary py-0 px-2 fw-semibold" style="font-size: 11px; height: 26px;" onclick="undoCandidateResolution(${item.id}); openDiscrepancyDetail(${item.id});">
                  Batalkan Keputusan
                </button>
              ` : candidateResolutions[item.id] === 'DIFFERENT' ? `
                <span class="badge bg-secondary text-white py-1 px-3 fw-bold" style="font-size: 11.5px;">
                  <i class="bi bi-x-circle me-1"></i> Dikonfirmasi Menu Berbeda
                </span>
                <button class="btn btn-sm btn-outline-secondary py-0 px-2 fw-semibold" style="font-size: 11px; height: 26px;" onclick="undoCandidateResolution(${item.id}); openDiscrepancyDetail(${item.id});">
                  Batalkan Keputusan
                </button>
              ` : `
                <button class="btn btn-sm btn-success fw-bold py-1 px-3" style="font-size: 12px;" onclick="resolveCandidateAsSame(${item.id}); openDiscrepancyDetail(${item.id});">
                  <i class="bi bi-collection me-1"></i> Tandai Menu Sama &amp; Gabungkan ke Grup
                </button>
                <button class="btn btn-sm btn-outline-danger fw-semibold py-1 px-3" style="font-size: 12px;" onclick="resolveCandidateAsDifferent(${item.id}); openDiscrepancyDetail(${item.id});">
                  <i class="bi bi-slash-circle me-1"></i> Tandai Menu Berbeda
                </button>
              `}
            </div>
          </div>
        ` : ''}

        <!-- Section: Owner Guidance -->
        <div class="p-2 rounded bg-light small text-muted border">
          <div class="d-flex align-items-center gap-1 mb-1">
            <i class="bi bi-lightbulb text-warning"></i>
            <strong class="text-dark">Rekomendasi Tindakan:</strong>
          </div>
          ${item.platform_count === 1 ? 'Menu hanya terdaftar di 1 platform. Buat menu baru di 2 platform lainnya agar penjualan dapat maksimal di seluruh aplikator online.' : ''}
          ${item.platform_count === 2 ? 'Menu belum ada di salah satu platform. Tambahkan menu ini ke platform yang bertanda "Tidak Ada" untuk memastikan katalog lengkap.' : ''}
          ${item.discrepancy_type === 'NAME_MISMATCH' ? 'Samakan nama menu di ketiga platform agar pembukuan dan stok terpusat tidak membingungkan staf kasir/dapur.' : ''}
        </div>
      `;

  bsDiscrepancyModal.show();
}

function renderPlatformModalRow(platName, color, p) {
  if (!p || !p.available) {
    const isCandidate = p && p.status === 'CANDIDATE_FOUND';
    return `
          <div class="p-2 rounded border d-flex justify-content-between align-items-center" style="background-color: ${isCandidate ? '#FFFDF0' : '#FFF5F5'}; border-color: ${isCandidate ? '#FDE68A' : '#FECACA'} !important;">
            <div class="d-flex align-items-center gap-2">
              <span class="chip-dot" style="background-color: ${color}; width: 10px; height: 10px; border-radius: 50%;"></span>
              <div>
                <div class="fw-bold text-dark" style="font-size: 13px;">${platName}</div>
                <div class="small text-danger" style="font-size: 11px;">
                  ${isCandidate ? 'Nama persis tidak ditemukan (ada kandidat serupa)' : (p && p.reason ? p.reason : 'Menu tidak terdaftar di katalog ' + platName)}
                </div>
              </div>
            </div>
            <div>
              ${isCandidate ?
        '<span class="badge bg-warning text-dark py-1 px-2" style="font-size: 11px;"><i class="bi bi-question-circle-fill me-1"></i>Perlu Diperiksa</span>' :
        '<span class="badge bg-danger text-white py-1 px-2" style="font-size: 11px;"><i class="bi bi-x-circle-fill me-1"></i>Tidak Ada</span>'
      }
            </div>
          </div>
        `;
  }

  return `
        <div class="p-2 rounded border d-flex justify-content-between align-items-center bg-white">
          <div class="d-flex align-items-center gap-2">
            <span class="chip-dot" style="background-color: ${color}; width: 10px; height: 10px; border-radius: 50%;"></span>
            <div>
              <div class="fw-bold text-dark" style="font-size: 13px;">${platName}</div>
              <div class="small text-muted" style="font-size: 11px;">
                Nama di platform: <strong>"${p.name}"</strong> &bull; Rp ${(p.price || 0).toLocaleString('id-ID')} &bull; Status: <span class="text-success fw-bold">${p.status}</span>
              </div>
            </div>
          </div>
          <div>
            <span class="badge bg-success-subtle text-success border border-success-subtle py-1 px-2" style="font-size: 11px;">
              <i class="bi bi-check-circle-fill me-1"></i>Ada / Tersedia
            </span>
          </div>
        </div>
      `;
}

function toggleReviewedStatus() {
  if (!currentDetailItemId) return;
  reviewedDiscrepancies[currentDetailItemId] = !reviewedDiscrepancies[currentDetailItemId];
  openDiscrepancyDetail(currentDetailItemId);
  if (activeTab === 'discrepancy') {
    renderDiscrepancyCards(document.getElementById('itemListContainer'));
  }
}

function handleDiscrepancySearch(val) {
  discrepancySearchQuery = val.trim();
  fetchDiscrepancyData();
}

function setDiscrepancyFilter(type, el) {
  activeDiscrepancyTypeFilter = type;
  document.querySelectorAll('#discrepancyControls .discrepancy-stat-box').forEach(c => {
    c.style.borderColor = 'var(--gray-200)';
    c.style.boxShadow = 'none';
  });
  if (el) {
    el.style.borderColor = 'var(--primary-red)';
    el.style.boxShadow = '0 0 0 2px rgba(226,33,28,0.15)';
  }
  fetchDiscrepancyData();
}

function setDiscrepancyPlatformFilter(platform, el) {
  activeDiscrepancyPlatformFilter = platform;
  document.querySelectorAll('#discrepancyControls .platform-chip').forEach(p => {
    p.className = 'platform-chip';
  });
  if (platform === 'all') el.classList.add('active-all');
  else if (platform === 'gofood') el.classList.add('active-gofood');
  else if (platform === 'grabfood') el.classList.add('active-grabfood');
  else if (platform === 'shopeefood') el.classList.add('active-shopeefood');
  fetchDiscrepancyData();
}

// ==========================================
// MANUAL MENU GROUPING FUNCTIONS (Local State)
// ==========================================

function getGroupByMenuItem(menuId, outletId) {
  return menuGroups.find(g => (outletId === 0 || g.outlet_id === outletId) && g.members.some(m => m.menu_id === menuId));
}

function getPlatformMenuName(menuItem, platform) {
  if (!menuItem) return '';
  const oId = menuItem.outlet_id || selectedOutletId;

  // 0. Check if menuItem.listings has custom_name for this platform
  if (menuItem.listings && Array.isArray(menuItem.listings)) {
    const l = menuItem.listings.find(x => x.platform === platform);
    if (l && l.custom_name) return l.custom_name;
  }

  // 1. Check if member of manual group
  const grp = getGroupByMenuItem(menuItem.id, oId);
  if (grp) {
    const mem = grp.members.find(m => m.platform === platform);
    if (mem && mem.original_name) return mem.original_name;
  }

  // 2. Check if discrepancy item matches
  const disc = (discrepancyList || []).find(d =>
    d.outlet_id === oId &&
    (d.id === menuItem.id || (d.name && menuItem.name && d.name.toLowerCase() === menuItem.name.toLowerCase()))
  );
  if (disc) {
    if (disc.platforms && disc.platforms[platform] && disc.platforms[platform].name) {
      return disc.platforms[platform].name;
    }
    const cand = (disc.candidates || []).find(c => c.platform === platform);
    if (cand && cand.candidate_name) {
      return cand.candidate_name;
    }
  }

  // 3. Check fallbackDiscrepancies
  const fallbackList = (fallbackDiscrepancies && fallbackDiscrepancies[oId] && fallbackDiscrepancies[oId].items) || [];
  const fbItem = fallbackList.find(d => d.name && menuItem.name && d.name.toLowerCase() === menuItem.name.toLowerCase());
  if (fbItem) {
    if (fbItem.platforms && fbItem.platforms[platform] && fbItem.platforms[platform].name) {
      return fbItem.platforms[platform].name;
    }
    const cand = (fbItem.candidates || []).find(c => c.platform === platform);
    if (cand && cand.candidate_name) {
      return cand.candidate_name;
    }
  }

  return menuItem.name;
}

function updateActiveGroupsBadge() {
  const activeGroups = menuGroups.filter(g => selectedOutletId === 0 ? true : g.outlet_id === selectedOutletId);
  const badge = document.getElementById('totalActiveGroupsBadge');
  if (badge) badge.innerText = activeGroups.length;

  const systemBadge = document.getElementById('totalSystemGroupsBadge');
  if (systemBadge && menuList) {
    const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
    if (isSpecificPlatform) {
      systemBadge.innerText = 0;
    } else {
      const sysCount = menuList.filter(it => it.listings && it.listings.length > 1 && !systemExcludedMenuIds.includes(it.id)).length;
      systemBadge.innerText = sysCount;
    }
  }
}

function toggleGroupingMode(forceState) {
  groupingMode = forceState !== undefined ? forceState : !groupingMode;
  const btn = document.getElementById('btnToggleGroupingMode');
  const text = document.getElementById('groupingModeBtnText');
  if (btn && text) {
    if (groupingMode) {
      btn.classList.remove('btn-outline-secondary');
      btn.classList.add('btn-danger');
      text.innerText = 'Selesai Memilih';
    } else {
      btn.classList.remove('btn-danger');
      btn.classList.add('btn-outline-secondary');
      text.innerText = 'Pilih Menu untuk Digabung ke Grup';
      clearSelection();
    }
  }
  renderContent();
}

function toggleItemSelect(menuId, isChecked) {
  if (isChecked) {
    if (!selectedMenuIds.includes(menuId)) selectedMenuIds.push(menuId);
  } else {
    selectedMenuIds = selectedMenuIds.filter(id => id !== menuId);
  }
  updateSelectionToolbar();
  renderContent();
}

function toggleGroupedItemSelect(groupKey, isChecked) {
  const items = menuList.filter(m => m.name.trim() === groupKey);
  const ids = items.map(it => it.id);
  if (isChecked) {
    ids.forEach(id => {
      if (!selectedMenuIds.includes(id)) selectedMenuIds.push(id);
    });
  } else {
    selectedMenuIds = selectedMenuIds.filter(id => !ids.includes(id));
  }
  updateSelectionToolbar();
  renderContent();
}

function clearSelection() {
  selectedMenuIds = [];
  updateSelectionToolbar();
  renderContent();
}

function separateSelectedMenusFromGroups() {
  if (selectedMenuIds.length === 0) return;
  let separatedCount = 0;

  menuGroups.forEach(grp => {
    const initialLen = grp.members.length;
    grp.members = grp.members.filter(m => !selectedMenuIds.includes(m.menu_id));
    separatedCount += (initialLen - grp.members.length);
  });

  // Auto-dissolve any groups that now have <= 1 member ("kalo hanya 1 ngapain dibuat group")
  menuGroups = menuGroups.filter(grp => grp.members.length > 1);

  clearSelection();
  toggleGroupingMode(false);
  updateActiveGroupsBadge();
  updateSelectionToolbar();
  renderContent();
  showToast(`${separatedCount} menu berhasil dipisahkan dari grupnya!`, 'success');
}

function updateSelectionToolbar() {
  const label = document.getElementById('groupSelectionCountLabel');
  const wrap = document.getElementById('groupActionButtonsWrap');
  const activeGroups = menuGroups.filter(g => selectedOutletId === 0 ? true : g.outlet_id === selectedOutletId);

  if (label) {
    label.innerHTML = selectedMenuIds.length > 0
      ? `<strong class="text-danger">${selectedMenuIds.length}</strong> menu dipilih`
      : 'Pilih beberapa menu untuk digabung dalam 1 grup';
  }

  if (wrap) {
    if (selectedMenuIds.length >= 1) {
      const groupedCount = selectedMenuIds.filter(id => !!getGroupByMenuItem(id, selectedOutletId)).length;
      wrap.innerHTML = `
            <button type="button" class="btn btn-sm btn-danger fw-bold py-1 px-3" style="font-size: 12px; border-radius: 8px;" onclick="openCreateGroupModal()">
              <i class="bi bi-collection me-1"></i> Gabungkan ke Grup (${selectedMenuIds.length})
            </button>
            ${groupedCount > 0 ? `
              <button type="button" class="btn btn-sm btn-outline-danger fw-bold py-1 px-2.5" style="font-size: 12px; border-radius: 8px;" onclick="separateSelectedMenusFromGroups()">
                <i class="bi bi-scissors me-1"></i> Pisahkan (${groupedCount})
              </button>
            ` : ''}
            <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2" style="font-size: 12px; border-radius: 8px;" onclick="clearSelection()">
              Batal
            </button>
          `;
    } else {
      wrap.innerHTML = '';
    }
  }
}

let modalMenuSearchTerm = '';

function getModalSelectedOutletId() {
  const outletChoiceEl = document.getElementById('modalGroupOutletChoice');
  if (outletChoiceEl) {
    return parseInt(outletChoiceEl.value, 10) || 0;
  }
  return selectedOutletId > 0 ? selectedOutletId : 0;
}

function updateCreateGroupModalState() {
  const ctx = getActiveGroupingContext();
  const targetOutlet = getModalSelectedOutletId();
  const hasOutlet = targetOutlet > 0;

  const modeEl = document.getElementById('groupTargetModeVal');
  const mode = modeEl ? modeEl.value : 'new';

  const btnSegNew = document.getElementById('segBtnNewGroup');
  const btnSegExist = document.getElementById('segBtnExistingGroup');
  const inputNewName = document.getElementById('inputNewGroupName');
  const inputSearchExist = document.getElementById('inputSearchExistingGroup');
  const selExisting = document.getElementById('selectExistingGroup');
  const menuSearchInput = document.getElementById('modalMenuSearchInput');
  const btnSelectAll = document.getElementById('btnModalSelectAllMenus');
  const btnClearMenus = document.getElementById('btnModalClearMenus');
  const btnClearExist = document.getElementById('btnClearExistingGroupSearch');
  const btnToggleExist = document.getElementById('btnToggleExistingGroupDropdown');
  const btnSubmit = document.getElementById('btnSubmitCreateGroup');
  const hintEl = document.getElementById('modalCreateGroupStepHint');

  if (btnSegNew) btnSegNew.disabled = !hasOutlet;
  if (btnSegExist) btnSegExist.disabled = !hasOutlet;
  if (inputNewName) {
    inputNewName.disabled = !hasOutlet;
    inputNewName.placeholder = hasOutlet
      ? (ctx.isModifier ? 'Contoh: Grup Tingkat Pedas, Grup Topping...' : 'Contoh: Grup Rice Bowl, Grup Paket Rendang...')
      : 'Pilih outlet terlebih dahulu...';
  }
  if (inputSearchExist) {
    inputSearchExist.disabled = !hasOutlet;
    inputSearchExist.placeholder = hasOutlet ? 'Ketik untuk mencari grup...' : 'Pilih outlet terlebih dahulu...';
  }
  if (btnClearExist) btnClearExist.style.pointerEvents = hasOutlet ? 'auto' : 'none';
  if (btnToggleExist) {
    btnToggleExist.style.pointerEvents = hasOutlet ? 'auto' : 'none';
    btnToggleExist.style.opacity = hasOutlet ? '1' : '0.5';
  }
  if (menuSearchInput) {
    menuSearchInput.disabled = !hasOutlet;
    menuSearchInput.placeholder = hasOutlet ? `Cari nama ${ctx.labelLower}...` : 'Pilih outlet terlebih dahulu...';
  }
  if (btnSelectAll) btnSelectAll.disabled = !hasOutlet;
  if (btnClearMenus) btnClearMenus.disabled = !hasOutlet;

  const newGroupNameVal = inputNewName ? inputNewName.value.trim() : '';
  const existingGroupVal = selExisting ? selExisting.value.trim() : '';
  const hasStep2 = mode === 'new' ? newGroupNameVal.length > 0 : existingGroupVal.length > 0;
  const selectedCount = ctx.getSelectedIds().length;
  const hasItems = selectedCount > 0;

  const canSave = hasOutlet && hasStep2 && hasItems;
  if (btnSubmit) {
    btnSubmit.disabled = !canSave;
  }

  if (hintEl) {
    if (!hasOutlet) {
      hintEl.innerText = 'Pilih outlet terlebih dahulu.';
    } else if (!hasStep2) {
      hintEl.innerText = mode === 'new' ? 'Isi nama grup terlebih dahulu.' : 'Pilih grup tujuan terlebih dahulu.';
    } else if (!hasItems) {
      hintEl.innerText = `Pilih minimal 1 ${ctx.labelLower}.`;
    } else {
      hintEl.innerText = '';
    }
  }
}

function setGroupTargetMode(type) {
  const modeVal = document.getElementById('groupTargetModeVal');
  if (modeVal) modeVal.value = type;

  const btnNew = document.getElementById('segBtnNewGroup');
  const btnExist = document.getElementById('segBtnExistingGroup');
  const newWrap = document.getElementById('newGroupInputWrap');
  const existWrap = document.getElementById('existingGroupSelectWrap');

  if (type === 'new') {
    if (btnNew) btnNew.classList.add('active');
    if (btnExist) btnExist.classList.remove('active');
    if (newWrap) newWrap.style.display = 'block';
    if (existWrap) existWrap.style.display = 'none';
  } else {
    if (btnNew) btnNew.classList.remove('active');
    if (btnExist) btnExist.classList.add('active');
    if (newWrap) newWrap.style.display = 'none';
    if (existWrap) existWrap.style.display = 'block';
  }
  updateCreateGroupModalState();
}

function toggleGroupTargetType(type) {
  setGroupTargetMode(type);
}

let addMenuToGroupTargetId = null;
let bsAddMenuToGroupModal = null;

// anchorMenuItem: set when "Tambah Menu" is clicked from a system group item
// so we create the manual group only after user confirms
let addMenuToGroupAnchorItem = null;

function getFlattenedModifierOptions(sourceList = modifierList) {
  const opts = [];
  (sourceList || []).forEach(g => {
    (g.options || []).forEach(o => {
      opts.push({
        ...o,
        price_online: o.price || 0,
        aggregate_status: getOptionEffectiveStatus(o),
        parent_group_id: g.id,
        parent_group_name: g.name,
        outlet_id: g.outlet_id || o.outlet_id || 1,
        outlet_name: g.outlet_name || o.outlet_name || 'Outlet',
        full_outlet_name: g.outlet_name || o.outlet_name || 'Outlet'
      });
    });
  });
  return opts;
}

function getActiveGroupingContext() {
  if (activeTab === 'modifier') {
    return {
      isModifier: true,
      label: 'Variasi',
      labelLower: 'variasi',
      items: getFlattenedModifierOptions(),
      allItems: getFlattenedModifierOptions(allOutletsModifierList.length ? allOutletsModifierList : modifierList),
      getGroups: () => variationGroups,
      setGroups: (arr) => { variationGroups = arr; },
      getExcludedIds: () => systemModifierExcludedOptionIds,
      setExcludedIds: (arr) => {
        systemModifierExcludedOptionIds = arr;
        localStorage.setItem('foodmaster_sys_mod_excluded_ids', JSON.stringify(systemModifierExcludedOptionIds));
      },
      getManualAdditions: () => systemModifierGroupManualAdditions,
      setManualAdditions: (obj) => {
        systemModifierGroupManualAdditions = obj;
        localStorage.setItem('foodmaster_sys_mod_manual_additions', JSON.stringify(systemModifierGroupManualAdditions));
      },
      getSelectedIds: () => selectedModifierOptionIds,
      setSelectedIds: (arr) => { selectedModifierOptionIds = arr; },
      setListTab: (tab) => {
        activeModifierListTab = tab;
        localStorage.setItem('foodmaster_modifier_list_tab', tab);
      },
      setSystemExpanded: (val) => { isSystemModGroupExpanded = val; },
      setManualGroupExpanded: (id, val) => { expandedManualModGroupMap[id] = val; }
    };
  }
  return {
    isModifier: false,
    label: 'Menu',
    labelLower: 'menu',
    items: menuList,
    allItems: allOutletsMenuList.length ? allOutletsMenuList : menuList,
    getGroups: () => menuGroups,
    setGroups: (arr) => { menuGroups = arr; },
    getExcludedIds: () => systemExcludedMenuIds,
    setExcludedIds: (arr) => {
      systemExcludedMenuIds = arr;
      localStorage.setItem('foodmaster_sys_menu_excluded_ids', JSON.stringify(systemExcludedMenuIds));
    },
    getManualAdditions: () => systemGroupManualAdditions,
    setManualAdditions: (obj) => {
      systemGroupManualAdditions = obj;
      localStorage.setItem('foodmaster_sys_menu_manual_additions', JSON.stringify(systemGroupManualAdditions));
    },
    getSelectedIds: () => selectedMenuIds,
    setSelectedIds: (arr) => { selectedMenuIds = arr; },
    setListTab: (tab) => {
      activeMenuListTab = tab;
      localStorage.setItem('foodmaster_menu_list_tab', tab);
    },
    setSystemExpanded: (val) => { isSystemGroupExpanded = val; },
    setManualGroupExpanded: (id, val) => { expandedManualGroupMap[id] = val; }
  };
}

async function detachItemsFromOldGroups(ctx, itemIds, exceptSystemAnchorKey = null, exceptManualGroupId = null) {
  if (!itemIds || !itemIds.length) return;

  // 1. Remove from any Grup Auto (Hybrid) manual additions except target
  const curAdditions = ctx.getManualAdditions();
  let additionsChanged = false;
  Object.keys(curAdditions).forEach(k => {
    if (exceptSystemAnchorKey !== null && String(k) === String(exceptSystemAnchorKey)) return;
    const beforeLen = (curAdditions[k] || []).length;
    curAdditions[k] = (curAdditions[k] || []).filter(id => !itemIds.includes(id));
    if (curAdditions[k].length !== beforeLen) additionsChanged = true;
    if (curAdditions[k].length === 0) delete curAdditions[k];
  });
  if (additionsChanged) {
    ctx.setManualAdditions(curAdditions);
  }

  // 2. Remove from any Grup Manual in DB except target
  const curGroups = ctx.getGroups();
  let manualChanged = false;
  for (const g of curGroups) {
    if (exceptManualGroupId !== null && g.id === exceptManualGroupId) continue;
    const memberIdsToRemove = [...new Set((g.members || []).map(m => m.menu_id).filter(id => itemIds.includes(id)))];
    for (const mId of memberIdsToRemove) {
      manualChanged = true;
      try {
        await fetch(`/api/groups/${g.id}/members/${mId}`, { method: 'DELETE' });
      } catch (e) {
        console.warn('API detach member fallback:', e);
      }
    }
  }
  if (manualChanged) {
    await fetchGroups();
  }
}

function getItemExistingGroupName(m, ctx, curGroups, curAdditions, matchOutlet = false) {
  const existingGroup = (curGroups || []).find(g => {
    const matchesOutlet = !matchOutlet || (m.outlet_id || selectedOutletId) === 0
      ? true
      : (g.outlet_id === 0 || g.outlet_id === (m.outlet_id || selectedOutletId));
    return matchesOutlet && (g.members || []).some(mem => mem.menu_id === m.id);
  });
  if (existingGroup) return existingGroup.name;

  if (ctx) {
    const anchorEntry = Object.entries(curAdditions || {}).find(([, ids]) => Array.isArray(ids) && ids.includes(m.id));
    if (anchorEntry) {
      const pool = (ctx.allItems && ctx.allItems.length > 0) ? ctx.allItems : (ctx.items || []);
      const anchorItem = pool.find(x => x.id === parseInt(anchorEntry[0]));
      return anchorItem ? anchorItem.name : 'Grup Auto';
    }
  }
  return null;
}

function renderAddMenuToGroupCardsHtml(standalones, ctx = null, curGroups = [], curAdditions = {}) {
  return [...standalones].sort(compareItemsByPlatformThenAlpha).map(m => {
    const listings = m.listings || [];
    const primaryListing = listings[0] || null;
    const platCode = primaryListing ? primaryListing.platform : '';
    const platName = primaryListing ? (primaryListing.platform_name || getPlatformDisplayName(primaryListing.platform)) : '';
    const lPrice = primaryListing && primaryListing.price !== undefined && primaryListing.price !== null ? primaryListing.price : (m.price_online || m.price || 0);
    const fakePrice = primaryListing ? primaryListing.fake_price : null;
    const logoHtml = platCode ? getPlatformLogoHtml(platCode) : `<div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-grid-fill"></i></div>`;
    const existingGroupName = getItemExistingGroupName(m, ctx, curGroups, curAdditions, false);

    return `
          <label class="d-flex align-items-center" style="gap: 12px; cursor:pointer; border: 1px solid #E2E8F0; padding: 10px 12px; margin-bottom: 8px; border-radius: 10px; background: #FFFFFF;">
            <input type="checkbox" class="modal-custom-checkbox flex-shrink-0 mt-0" value="${m.id}">
            ${logoHtml}
            <div class="flex-grow-1" style="min-width:0;">
              <div class="fw-bold text-dark text-truncate" style="font-size:13.5px; line-height: 1.3;">${m.name}</div>
              <div class="text-muted" style="font-size:12px; line-height: 1.35;">
                ${platName ? `<div class="text-truncate">${platName}</div>` : ''}
                <div>${formatPriceHtml(lPrice, fakePrice, { small: true })}</div>
                ${existingGroupName ? `<div class="text-truncate">Sudah Di Grup : ${escapeAttr(existingGroupName)}</div>` : ''}
              </div>
            </div>
          </label>
        `;
  }).join('');
}

function openAddMenuToGroupFromSystem(menuId, menuName) {
  const ctx = getActiveGroupingContext();
  const item = ctx.items.find(m => m.id === menuId);
  if (!item) return;
  addMenuToGroupTargetId = null;
  addMenuToGroupAnchorItem = item;

  const curGroups = ctx.getGroups();
  const curExcluded = ctx.getExcludedIds();
  const curAdditions = ctx.getManualAdditions();

  const curAnchorAdditions = curAdditions[String(item.id)] || [];
  const standalones = ctx.items.filter(m => {
    const isAutoGroup = m.listings && m.listings.length > 1 && !curExcluded.includes(m.id);
    if (isAutoGroup) return false;
    if (m.id === item.id || curAnchorAdditions.includes(m.id)) return false;
    return (m.outlet_id || 1) === (item.outlet_id || 1);
  });

  const displayGroupName = menuName || item.name || 'Grup';
  document.getElementById('addMenuToGroupTitleEntity').innerText = ctx.label;
  document.getElementById('addMenuToGroupInfo').innerHTML =
    `Pilih ${ctx.labelLower} satuan untuk digabungkan ke grup <strong>"${displayGroupName}"</strong>:`;

  const listEl = document.getElementById('addMenuToGroupList');
  if (!standalones.length) {
    listEl.innerHTML = `<div class="text-muted small text-center py-3"><i class="bi bi-inbox me-1"></i>Tidak ada ${ctx.labelLower} satuan yang tersedia.</div>`;
  } else {
    listEl.innerHTML = renderAddMenuToGroupCardsHtml(standalones, ctx, curGroups, curAdditions);
  }

  document.getElementById('addMenuToGroupError').classList.add('d-none');
  if (!bsAddMenuToGroupModal) {
    bsAddMenuToGroupModal = new bootstrap.Modal(document.getElementById('modalAddMenuToGroup'));
  }
  bsAddMenuToGroupModal.show();
}

function openAddMenuToGroupModal(groupId) {
  const ctx = getActiveGroupingContext();
  addMenuToGroupTargetId = groupId;
  addMenuToGroupAnchorItem = null;

  const curGroups = ctx.getGroups();
  const curExcluded = ctx.getExcludedIds();
  const curAdditions = ctx.getManualAdditions();

  const group = curGroups.find(g => g.id === groupId);
  if (!group) return;

  const currentGroupMemberIds = new Set((group.members || []).map(m => m.menu_id));
  const standalones = ctx.items.filter(m => {
    const isAutoGroup = m.listings && m.listings.length > 1 && !curExcluded.includes(m.id);
    if (isAutoGroup) return false;
    if (currentGroupMemberIds.has(m.id)) return false;
    return (m.outlet_id || 1) === (group.outlet_id || 1);
  });

  document.getElementById('addMenuToGroupTitleEntity').innerText = ctx.label;
  document.getElementById('addMenuToGroupInfo').innerHTML =
    `Pilih ${ctx.labelLower} satuan untuk digabungkan ke grup <strong>"${group.name}"</strong>:`;

  const listEl = document.getElementById('addMenuToGroupList');
  if (!standalones.length) {
    listEl.innerHTML = `<div class="text-muted small text-center py-3"><i class="bi bi-inbox me-1"></i>Tidak ada ${ctx.labelLower} satuan yang tersedia.</div>`;
  } else {
    listEl.innerHTML = renderAddMenuToGroupCardsHtml(standalones, ctx, curGroups, curAdditions);
  }

  document.getElementById('addMenuToGroupError').classList.add('d-none');
  if (!bsAddMenuToGroupModal) {
    bsAddMenuToGroupModal = new bootstrap.Modal(document.getElementById('modalAddMenuToGroup'));
  }
  bsAddMenuToGroupModal.show();
}

async function submitAddMenuToGroup() {
  const ctx = getActiveGroupingContext();
  const errEl = document.getElementById('addMenuToGroupError');
  errEl.classList.add('d-none');

  const checked = [...document.querySelectorAll('#addMenuToGroupList input[type="checkbox"]:checked')];
  if (!checked.length) {
    errEl.textContent = `Pilih minimal satu ${ctx.labelLower}.`;
    errEl.classList.remove('d-none');
    return;
  }

  const selectedIds = checked.map(c => parseInt(c.value));
  const selectedItems = ctx.items.filter(m => selectedIds.includes(m.id));

  if (addMenuToGroupAnchorItem) {
    const anchorOutletId = addMenuToGroupAnchorItem.outlet_id || 1;
    if (selectedItems.some(m => (m.outlet_id || 1) !== anchorOutletId)) {
      errEl.textContent = 'Semua item dalam grup harus berasal dari outlet yang sama.';
      errEl.classList.remove('d-none');
      return;
    }
    const anchorKey = String(addMenuToGroupAnchorItem.id);
    const curAdditions = ctx.getManualAdditions();
    const existing = curAdditions[anchorKey] || [];
    const newIds = selectedItems.map(m => m.id).filter(id => !existing.includes(id));
    await detachItemsFromOldGroups(ctx, newIds, anchorKey, null);
    const refreshedAdditions = ctx.getManualAdditions();
    refreshedAdditions[anchorKey] = [...existing, ...newIds];
    ctx.setManualAdditions(refreshedAdditions);

    ctx.setSystemExpanded(true);
    expandedMap[addMenuToGroupAnchorItem.id] = true;
    if (ctx.isModifier) expandedModOptionMap[addMenuToGroupAnchorItem.id] = true;
    ctx.setListTab('kelompok');

    bsAddMenuToGroupModal.hide();
    renderContent();
    showToast(`${newIds.length} ${ctx.labelLower} berhasil ditambahkan ke grup "${addMenuToGroupAnchorItem.name}".`, 'success');
    return;
  }

  const curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === addMenuToGroupTargetId);
  if (!group) return;

  const groupOutletId = group.outlet_id || 1;
  if (selectedItems.some(m => (m.outlet_id || 1) !== groupOutletId)) {
    errEl.textContent = 'Semua item dalam grup harus berasal dari outlet yang sama.';
    errEl.classList.remove('d-none');
    return;
  }

  try {
    for (const m of selectedItems) {
      await fetch(`/api/groups/${group.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: m.id })
      });
    }
    await detachItemsFromOldGroups(ctx, selectedItems.map(m => m.id), null, group.id);
    await fetchGroups();
  } catch (e) {
    console.warn('API add members fallback:', e);
    selectedItems.forEach(m => {
      (m.listings || []).forEach(l => {
        const exists = group.members.some(mem => mem.menu_id === m.id && mem.platform === l.platform);
        if (!exists) {
          group.members.push({
            menu_id: m.id,
            outlet_id: m.outlet_id || group.outlet_id,
            outlet_name: m.outlet_name || group.outlet_name,
            platform: l.platform,
            platform_name: l.platform_name || getPlatformDisplayName(l.platform),
            original_name: l.custom_name || m.name,
            price: l.price !== undefined && l.price !== null ? l.price : m.price_online,
            status: l.status || m.aggregate_status,
            is_missing: false
          });
        }
      });
    });
    ctx.setGroups(curGroups);
  }

  ctx.setManualGroupExpanded(group.id, true);
  ctx.setListTab('kelompok');

  bsAddMenuToGroupModal.hide();
  renderContent();
  showToast(`${selectedItems.length} ${ctx.labelLower} berhasil ditambahkan ke grup "${group.name}".`, 'success');
}

function openQuickGroupModal(menuId) {
  selectedMenuIds = [menuId];
  openCreateGroupModal();
}

function openCreateGroupModal() {
  const ctx = getActiveGroupingContext();
  const curSelectedIds = ctx.getSelectedIds();
  const selItems = ctx.allItems.filter(m => curSelectedIds.includes(m.id));

  const outletSelect = document.getElementById('modalGroupOutletChoice');
  if (outletSelect) {
    if (selectedOutletId > 0) {
      outletSelect.value = String(selectedOutletId);
    } else if (selItems.length > 0) {
      const uniqueOutlets = [...new Set(selItems.map(m => m.outlet_id).filter(Boolean))];
      outletSelect.value = uniqueOutlets.length === 1 ? String(uniqueOutlets[0]) : '';
    } else {
      outletSelect.value = '';
    }
  }

  setGroupTargetMode('new');

  const titleEl = document.getElementById('modalCreateGroupTitle');
  if (titleEl) titleEl.innerText = `Gabungkan ke Grup ${ctx.label}`;
  const selectLabelEl = document.getElementById('modalSelectItemLabel');
  if (selectLabelEl) selectLabelEl.innerText = `Pilih ${ctx.label}`;
  const unitEl = document.getElementById('modalSelectedItemUnit');
  if (unitEl) unitEl.innerText = ctx.label;

  const newGroupInput = document.getElementById('inputNewGroupName');
  if (newGroupInput) {
    newGroupInput.value = selItems.length > 0 ? `Grup ${selItems[0].name}` : '';
  }

  selectedExistingGroupValKey = null;
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearchExist = document.getElementById('inputSearchExistingGroup');
  if (selExisting) selExisting.value = '';
  if (inputSearchExist) inputSearchExist.value = '';

  populateExistingGroupsDropdown('');

  const searchInput = document.getElementById('modalMenuSearchInput');
  if (searchInput) {
    searchInput.value = '';
  }
  renderModalMenuList('');
  updateCreateGroupModalState();
  ensureModalAllOutletsDataLoaded();

  bsCreateGroupModal.show();
}

async function ensureModalAllOutletsDataLoaded() {
  const ctx = getActiveGroupingContext();
  const needsMenuFetch = !ctx.isModifier && allOutletsMenuList.length === 0;
  const needsModFetch = ctx.isModifier && allOutletsModifierList.length === 0;
  if (!needsMenuFetch && !needsModFetch) return;

  try {
    const ts = Date.now();
    if (needsMenuFetch) {
      const res = await fetch(`/api/menus?outlet_id=0&_t=${ts}`, { cache: 'no-store' }).then(r => r.json());
      if (res && res.menus) {
        allOutletsMenuList = res.menus;
      }
    } else if (needsModFetch) {
      const res = await fetch(`/api/modifiers?outlet_id=0&_t=${ts}`, { cache: 'no-store' }).then(r => r.json());
      if (res && res.groups) {
        allOutletsModifierList = res.groups;
      }
    }
    populateExistingGroupsDropdown();
    renderModalMenuList(modalMenuSearchTerm);
  } catch (e) { }
}

function handleModalOutletChange(outletVal) {
  const targetOutlet = parseInt(outletVal, 10) || 0;
  const ctx = getActiveGroupingContext();

  // Drop selected items that don't belong to the newly chosen outlet
  const curSelectedIds = ctx.getSelectedIds();
  if (curSelectedIds.length > 0) {
    const validIds = targetOutlet > 0
      ? curSelectedIds.filter(id => {
          const item = ctx.allItems.find(m => m.id === id);
          return item && (item.outlet_id || 1) === targetOutlet;
        })
      : [];
    if (validIds.length !== curSelectedIds.length) {
      ctx.setSelectedIds(validIds);
      updateSelectionToolbar();
    }
  }

  // Clear previously picked existing group since groups are outlet-scoped
  selectedExistingGroupValKey = null;
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  if (selExisting) selExisting.value = '';
  if (inputSearch) inputSearch.value = '';

  populateExistingGroupsDropdown('');
  renderModalMenuList(modalMenuSearchTerm);
  updateCreateGroupModalState();
  ensureModalAllOutletsDataLoaded();
}

let currentExistingGroups = [];
let selectedExistingGroupValKey = null;

function populateExistingGroupsDropdown(filterTerm = null) {
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
  const btnClear = document.getElementById('btnClearExistingGroupSearch');
  if (!selExisting) return;

  const targetOutlet = getModalSelectedOutletId();

  const ctx = getActiveGroupingContext();
  const curGroups = ctx.getGroups();
  const curExcluded = ctx.getExcludedIds();
  const curAdditions = ctx.getManualAdditions();

  // 1. Multi-listing system groups in target outlet
  const systemGroups = (ctx.allItems || []).filter(m => {
    const matchesOutlet = targetOutlet === 0 ? true : ((m.outlet_id || 1) === targetOutlet);
    const hasMultiListings = m.listings && m.listings.length > 1;
    const notExcluded = !curExcluded.includes(m.id);
    return matchesOutlet && hasMultiListings && notExcluded;
  }).map(m => {
    const outletLabel = m.full_outlet_name || getOutletDisplayName(m.outlet_id) || m.outlet_name || 'Outlet';
    const subAddedCount = (curAdditions[String(m.id)] || []).length;
    const totalSaluran = (m.listings ? m.listings.length : 0) + subAddedCount;
    return {
      id: m.id,
      valKey: `system:${m.id}`,
      type: 'system',
      isHybrid: subAddedCount > 0,
      name: m.name,
      outlet_id: m.outlet_id || 1,
      outlet_name: outletLabel,
      channelCount: totalSaluran,
      channelCountLabel: `${totalSaluran} aplikator`
    };
  });

  // 2. Real manual groups in target outlet
  const manualGroupItems = [];
  const seenKeys = new Set();
  (curGroups || []).forEach(g => {
    const matchesOutlet = targetOutlet === 0 ? true : g.outlet_id === targetOutlet;
    if (matchesOutlet) {
      const key = `${g.outlet_id}_${(g.name || '').toLowerCase().trim()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        const outletLabel = getOutletDisplayName(g.outlet_id) || g.outlet_name || 'Outlet';
        manualGroupItems.push({
          id: g.id,
          valKey: `manual:${g.id}`,
          type: 'manual',
          name: g.name,
          outlet_id: g.outlet_id,
          outlet_name: outletLabel,
          channelCount: (g.members || []).length,
          channelCountLabel: `${(g.members || []).length} aplikator`
        });
      }
    }
  });

  const existingInOutlet = [...systemGroups, ...manualGroupItems];
  currentExistingGroups = existingInOutlet;

  const rawQuery = (filterTerm !== null && filterTerm !== undefined)
    ? filterTerm
    : (inputSearch ? inputSearch.value : '');
  const query = (rawQuery || '').toLowerCase().trim();

  const filteredGroups = query
    ? existingInOutlet.filter(g => (g.name || '').toLowerCase().includes(query))
    : existingInOutlet;

  if (btnClear && inputSearch) {
    btnClear.style.display = inputSearch.value.trim().length > 0 ? 'flex' : 'none';
  }

  if (dropdownMenu) {
    if (filteredGroups.length > 0) {
      dropdownMenu.innerHTML = filteredGroups.map(g => {
        const isSelected = selectedExistingGroupValKey === g.valKey;
        let badgeLabel = 'Auto';
        let badgeBg = '#EEF2FF';
        let badgeColor = '#4F46E5';
        if (g.type === 'manual') {
          badgeLabel = 'Manual';
          badgeBg = '#F0FDF4';
          badgeColor = '#16A34A';
        } else if (g.isHybrid) {
          badgeLabel = 'Hybrid';
          badgeBg = '#FFF7ED';
          badgeColor = '#EA580C';
        }
        const badgeType = `<span class="badge px-2 py-0.5 flex-shrink-0" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${badgeBg}; color:${badgeColor};">${badgeLabel}</span>`;
        return `
              <div class="combobox-item d-flex align-items-center justify-content-between px-3 py-2 border-bottom"
                   style="cursor: pointer; font-size: 13px; background: ${isSelected ? '#DBEAFE' : 'transparent'}; transition: background 0.12s ease;"
                   onclick="selectExistingGroupOption('${escapeJsAttr(g.valKey)}', '${escapeJsAttr(g.name)}')"
                   onmouseenter="this.style.background='${isSelected ? '#DBEAFE' : '#F1F5F9'}'"
                   onmouseleave="this.style.background='${isSelected ? '#DBEAFE' : 'transparent'}';">
                <div class="d-flex align-items-center gap-2 min-w-0">
                  <span class="fw-semibold ${isSelected ? 'text-primary' : 'text-dark'} text-truncate">${escapeAttr(g.name)}</span>
                </div>
                <div class="d-flex align-items-center flex-shrink-0 ms-2">
                  ${badgeType}
                </div>
              </div>
            `;
      }).join('');
    } else {
      dropdownMenu.innerHTML = `
            <div class="p-3 text-center text-muted small">
              <i class="bi bi-search me-1"></i> Tidak ada grup "${escapeAttr(rawQuery)}"
            </div>
          `;
    }
  }

  // Maintain explicit selection only (never auto-select first group)
  if (selectedExistingGroupValKey && existingInOutlet.some(g => g.valKey === selectedExistingGroupValKey)) {
    selExisting.value = selectedExistingGroupValKey;
  } else {
    selectedExistingGroupValKey = null;
    selExisting.value = '';
  }

  // Only synchronize inputSearch text on initial load / outlet change (when filterTerm is null)
  if (inputSearch && filterTerm === null) {
    if (selectedExistingGroupValKey) {
      const cur = existingInOutlet.find(g => g.valKey === selectedExistingGroupValKey);
      if (cur) {
        inputSearch.value = cur.name;
        if (btnClear) btnClear.style.display = 'flex';
      }
    } else {
      inputSearch.value = '';
      if (btnClear) btnClear.style.display = 'none';
    }
  }
  if (inputSearch && targetOutlet > 0 && existingInOutlet.length === 0) {
    inputSearch.placeholder = 'Belum ada grup di outlet ini';
  }
  updateCreateGroupModalState();
}

function openExistingGroupDropdown(showAll = true) {
  const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
  const icon = document.getElementById('iconExistingGroupDropdown');
  if (!dropdownMenu) return;
  dropdownMenu.style.display = 'block';
  if (icon) {
    icon.classList.remove('bi-chevron-down');
    icon.classList.add('bi-chevron-up');
  }
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  const term = showAll ? '' : (inputSearch?.value || '');
  populateExistingGroupsDropdown(term);
}

function closeExistingGroupDropdown() {
  const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
  const icon = document.getElementById('iconExistingGroupDropdown');
  if (dropdownMenu) dropdownMenu.style.display = 'none';
  if (icon) {
    icon.classList.remove('bi-chevron-up');
    icon.classList.add('bi-chevron-down');
  }
  // If user typed an invalid/partial string and blurred, restore to selected group name
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  const btnClear = document.getElementById('btnClearExistingGroupSearch');
  if (selExisting && inputSearch && selExisting.value) {
    if (inputSearch.value.trim() !== '') {
      const found = currentExistingGroups.find(g => g.valKey === selExisting.value || String(g.id) === selExisting.value);
      if (found && inputSearch.value.trim() !== found.name) {
        inputSearch.value = found.name;
      }
    }
    if (btnClear) {
      btnClear.style.display = inputSearch.value.trim().length > 0 ? 'flex' : 'none';
    }
  }
}

function toggleExistingGroupDropdown() {
  const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
  if (dropdownMenu && dropdownMenu.style.display === 'block') {
    closeExistingGroupDropdown();
  } else {
    const inputSearch = document.getElementById('inputSearchExistingGroup');
    if (inputSearch) {
      inputSearch.focus();
      inputSearch.select();
    }
    openExistingGroupDropdown(true);
  }
}

function filterExistingGroupsDropdown(term) {
  const selExisting = document.getElementById('selectExistingGroup');
  if (selExisting && selExisting.value) {
    const matched = currentExistingGroups.find(g => String(g.valKey) === String(selExisting.value));
    if (!matched || (matched.name || '') !== (term || '').trim()) {
      selectedExistingGroupValKey = null;
      selExisting.value = '';
    }
  }
  const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
  const icon = document.getElementById('iconExistingGroupDropdown');
  if (dropdownMenu) dropdownMenu.style.display = 'block';
  if (icon) {
    icon.classList.remove('bi-chevron-down');
    icon.classList.add('bi-chevron-up');
  }
  const btnClear = document.getElementById('btnClearExistingGroupSearch');
  if (btnClear) {
    btnClear.style.display = (term && term.length > 0) ? 'flex' : 'none';
  }
  populateExistingGroupsDropdown(term);
  updateCreateGroupModalState();
}

function clearExistingGroupSearch(e) {
  if (e) {
    e.stopPropagation();
    e.preventDefault();
  }
  selectedExistingGroupValKey = null;
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  const btnClear = document.getElementById('btnClearExistingGroupSearch');
  if (selExisting) selExisting.value = '';
  if (inputSearch) {
    inputSearch.value = '';
    inputSearch.focus();
  }
  if (btnClear) btnClear.style.display = 'none';
  openExistingGroupDropdown(true);
  updateCreateGroupModalState();
}

function handleExistingGroupInputKeydown(e) {
  if (e.key === 'Escape') {
    closeExistingGroupDropdown();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const dropdownMenu = document.getElementById('dropdownExistingGroupMenu');
    const firstItem = dropdownMenu ? dropdownMenu.querySelector('.combobox-item') : null;
    if (firstItem) {
      firstItem.click();
    }
  }
}

function selectExistingGroupOption(valKey, groupName) {
  selectedExistingGroupValKey = String(valKey);
  const selExisting = document.getElementById('selectExistingGroup');
  const inputSearch = document.getElementById('inputSearchExistingGroup');
  const btnClear = document.getElementById('btnClearExistingGroupSearch');
  if (selExisting) selExisting.value = String(valKey);
  if (inputSearch) inputSearch.value = groupName;
  if (btnClear) btnClear.style.display = 'flex';
  closeExistingGroupDropdown();
  updateCreateGroupModalState();
}

document.addEventListener('click', function (e) {
  const wrap = document.getElementById('existingGroupSelectWrap');
  if (wrap && !wrap.contains(e.target)) {
    closeExistingGroupDropdown();
  }
  const manageWrap = document.getElementById('manageGroupAddSelectWrap');
  if (manageWrap && !manageWrap.contains(e.target)) {
    closeManageGroupAddMenuDropdown();
  }
  const outletWrap = document.getElementById('outletSelectorWrap');
  if (outletWrap && !outletWrap.contains(e.target) && outletDropdownOpen) {
    closeOutletDropdown();
  }
});

let modalExpandedListingMap = {};

function toggleModalMenuListings(itemId, event) {
  if (event) event.stopPropagation();
  modalExpandedListingMap[itemId] = !modalExpandedListingMap[itemId];
  renderModalMenuList(modalMenuSearchTerm);
}

function renderModalMenuList(searchTerm = '') {
  const ctx = getActiveGroupingContext();
  modalMenuSearchTerm = (searchTerm || '').toLowerCase().trim();
  const listEl = document.getElementById('modalSelectedMenusList');
  if (!listEl) return;

  const targetOutlet = getModalSelectedOutletId();
  if (targetOutlet <= 0) {
    listEl.innerHTML = `
          <div class="text-center py-4 text-muted">
            <i class="bi bi-geo-alt d-block mb-1" style="font-size: 22px; color: #94A3B8;"></i>
            <span style="font-size: 12.5px;">Silakan pilih Outlet terlebih dahulu untuk melihat daftar ${ctx.labelLower}.</span>
          </div>
        `;
    updateModalSelectedCount();
    return;
  }

  const curExcluded = ctx.getExcludedIds();
  const curAdditions = ctx.getManualAdditions();

  let filtered = ctx.allItems.filter(m => {
    const isAutoGroup = (m.listings && m.listings.length > 1) && !curExcluded.includes(m.id);
    if (isAutoGroup) return false;
    if ((m.outlet_id || 1) !== targetOutlet) return false;
    return true;
  });
  if (modalMenuSearchTerm) {
    filtered = filtered.filter(m => (m.name || '').toLowerCase().includes(modalMenuSearchTerm));
  }
  filtered.sort(compareItemsByPlatformThenAlpha);

  if (filtered.length === 0) {
    listEl.innerHTML = `
          <div class="text-center py-4 text-muted">
            <i class="bi bi-search d-block mb-1" style="font-size: 22px; color: #94A3B8;"></i>
            <span style="font-size: 12.5px;">Tidak ada ${ctx.labelLower} satuan yang sesuai${searchTerm ? ` "${searchTerm}"` : ''}.</span>
          </div>
        `;
    updateModalSelectedCount();
    return;
  }

  const curSelectedIds = ctx.getSelectedIds();
  const curGroups = ctx.getGroups();

  listEl.innerHTML = filtered.map(m => {
    const isChecked = curSelectedIds.includes(m.id);
    const existingGroupName = getItemExistingGroupName(m, ctx, curGroups, curAdditions, true);

    const listings = m.listings || [];
    const primaryListing = listings[0] || null;
    const platCode = primaryListing ? primaryListing.platform : '';
    const platName = primaryListing ? (primaryListing.platform_name || getPlatformDisplayName(primaryListing.platform)) : (getOutletDisplayName(m) || m.outlet_name || '');
    const lPrice = primaryListing && primaryListing.price !== undefined && primaryListing.price !== null ? primaryListing.price : (m.price_online || m.price || 0);
    const fakePrice = primaryListing ? primaryListing.fake_price : null;
    const logoHtml = platCode ? getPlatformLogoHtml(platCode) : `<div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-grid-fill"></i></div>`;

    return `
          <div class="modal-menu-card ${isChecked ? 'is-selected' : ''}" onclick="toggleModalMenuCard(${m.id}, event)">
            <div class="d-flex align-items-center w-100" style="gap: 12px;">
              <input class="modal-custom-checkbox flex-shrink-0" type="checkbox" value="${m.id}" id="chk_modal_${m.id}" ${isChecked ? 'checked' : ''} onclick="event.stopPropagation(); handleModalMenuCheckboxChange(${m.id}, this.checked);">
              ${logoHtml}
              <div class="flex-grow-1 min-w-0">
                <div class="fw-bold text-dark text-truncate" style="font-size: 13.5px; line-height: 1.3;">${m.name}</div>
                <div class="text-muted" style="font-size: 12px; line-height: 1.35;">
                  ${platName ? `<div class="text-truncate">${platName}</div>` : ''}
                  <div>${formatPriceHtml(lPrice, fakePrice, { small: true })}</div>
                  ${existingGroupName ? `<div class="text-truncate">Sudah Di Grup : ${escapeAttr(existingGroupName)}</div>` : ''}
                </div>
              </div>
            </div>
          </div>
        `;
  }).join('');

  updateModalSelectedCount();
}

function toggleModalMenuCard(menuId, event) {
  if (event && event.target && event.target.tagName === 'INPUT') return;
  const ctx = getActiveGroupingContext();
  const isChecked = ctx.getSelectedIds().includes(menuId);
  handleModalMenuCheckboxChange(menuId, !isChecked);
}

function selectAllModalMenus(selectAll) {
  const ctx = getActiveGroupingContext();
  const targetOutlet = getModalSelectedOutletId();
  if (targetOutlet <= 0) {
    updateCreateGroupModalState();
    return;
  }
  const curExcluded = ctx.getExcludedIds();
  let candidateList = ctx.allItems.filter(m => {
    const isAutoGroup = (m.listings && m.listings.length > 1) && !curExcluded.includes(m.id);
    if (isAutoGroup) return false;
    if ((m.outlet_id || 1) !== targetOutlet) return false;
    return true;
  });
  if (modalMenuSearchTerm) {
    candidateList = candidateList.filter(m => (m.name || '').toLowerCase().includes(modalMenuSearchTerm));
  }

  let curSelected = [...ctx.getSelectedIds()];
  if (selectAll) {
    candidateList.forEach(m => {
      if (!curSelected.includes(m.id)) curSelected.push(m.id);
    });
  } else {
    if (modalMenuSearchTerm) {
      const idsToDrop = candidateList.map(m => m.id);
      curSelected = curSelected.filter(id => !idsToDrop.includes(id));
    } else {
      curSelected = [];
    }
  }
  ctx.setSelectedIds(curSelected);

  renderModalMenuList(modalMenuSearchTerm);
  updateModalSelectedCount();
  updateSelectionToolbar();
  renderContent();
}

function handleModalMenuCheckboxChange(menuId, isChecked) {
  const ctx = getActiveGroupingContext();
  let curSelected = [...ctx.getSelectedIds()];
  if (isChecked) {
    if (!curSelected.includes(menuId)) curSelected.push(menuId);
  } else {
    curSelected = curSelected.filter(id => id !== menuId);
  }
  ctx.setSelectedIds(curSelected);
  renderModalMenuList(modalMenuSearchTerm);
  updateModalSelectedCount();
  updateSelectionToolbar();
  renderContent();
}

function updateModalSelectedCount() {
  const ctx = getActiveGroupingContext();
  const countEl = document.getElementById('modalSelectedCount');
  if (countEl) countEl.innerText = ctx.getSelectedIds().length;
  updateCreateGroupModalState();
}

function filterModalMenuList(query) {
  renderModalMenuList(query);
}

function closeCreateGroupModalSafely() {
  if (bsCreateGroupModal) {
    try { bsCreateGroupModal.hide(); } catch (e) { }
  }
  const modalEl = document.getElementById('modalCreateGroup');
  if (modalEl) {
    modalEl.classList.remove('show');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.style.display = 'none';
  }
  document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
  document.body.classList.remove('modal-open');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
}

async function submitCreateOrAddToGroup() {
  const ctx = getActiveGroupingContext();
  const modeEl = document.getElementById('groupTargetModeVal');
  const choice = modeEl ? modeEl.value : 'new';
  const curSelectedIds = ctx.getSelectedIds();
  const selItems = ctx.allItems.filter(m => curSelectedIds.includes(m.id));
  if (selItems.length === 0) {
    showToast(`Pilih setidaknya 1 ${ctx.labelLower} untuk dimasukkan ke grup.`, 'warning');
    return;
  }

  const targetOutlet = getModalSelectedOutletId();
  if (!targetOutlet || targetOutlet <= 0) {
    showToast('Pilih outlet spesifik untuk grup. Grup tidak boleh lintas outlet.', 'warning');
    return;
  }
  if (selItems.some(m => (m.outlet_id || targetOutlet) !== targetOutlet)) {
    showToast('Semua item dalam grup harus berasal dari 1 outlet yang sama.', 'warning');
    return;
  }

  const loadedOutletObj = loadedOutlets.find(o => o.id === targetOutlet);
  const outletData = loadedOutletObj ? (loadedOutletObj.outlet_name || loadedOutletObj.name) : String(targetOutlet);
  const domain = ctx.isModifier ? 'variation' : 'menu';

  let curGroups = ctx.getGroups();
  let curAdditions = ctx.getManualAdditions();

  if (choice === 'new') {
    const groupName = document.getElementById('inputNewGroupName').value.trim();
    if (!groupName) {
      showToast('Isi nama grup baru terlebih dahulu.', 'warning');
      updateCreateGroupModalState();
      return;
    }

    const existingGroup = curGroups.find(g => g.outlet_id === targetOutlet && (g.name || '').toLowerCase().trim() === groupName.toLowerCase());
    if (existingGroup) {
      // Add members to existing group via API
      try {
        for (const m of selItems) {
          await fetch(`/api/groups/${existingGroup.id}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ item_id: m.id, domain })
          });
        }
      } catch (e) { console.error('Error adding to existing group:', e); }
      await detachItemsFromOldGroups(ctx, selItems.map(m => m.id), null, existingGroup.id);
      await fetchGroups();
      ctx.setListTab('kelompok');
      ctx.setManualGroupExpanded(existingGroup.id, true);
      closeCreateGroupModalSafely();
      ctx.setSelectedIds([]);
      if (!ctx.isModifier) clearSelection();
      toggleGroupingMode(false);
      renderContent();
      showToast(`${ctx.label} berhasil ditambahkan ke grup "${existingGroup.name}" yang sudah ada!`, 'success');
      return;
    }

    // Create group via API
    let newGroupId = null;
    try {
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outlet_id: targetOutlet,
          domain,
          name: groupName,
          item_ids: selItems.map(m => m.id)
        })
      });
      const data = await res.json();
      if (data.success && data.group) {
        newGroupId = data.group.id;
      } else {
        showToast(data.error || 'Gagal membuat grup.', 'error');
        return;
      }
    } catch (e) {
      showToast('Gagal terhubung ke server.', 'error');
      return;
    }

    await detachItemsFromOldGroups(ctx, selItems.map(m => m.id), null, newGroupId);
    await fetchGroups();
    ctx.setListTab('kelompok');
    if (newGroupId) ctx.setManualGroupExpanded(newGroupId, true);

    closeCreateGroupModalSafely();
    ctx.setSelectedIds([]);
    if (!ctx.isModifier) selectedMenuIds = [];
    groupingMode = false;
    updateSelectionToolbar();

    let needsRefetch = false;
    if (selectedOutletId !== 0 && targetOutlet !== selectedOutletId) {
      selectedOutletId = targetOutlet;
      localStorage.setItem('foodmaster_selected_outlet', String(selectedOutletId));
      const outletEl = document.getElementById('outletFilterSelect');
      if (outletEl) outletEl.value = String(selectedOutletId);
      needsRefetch = true;
    }
    const currentPool = ctx.isModifier ? getFlattenedModifierOptions(modifierList) : menuList;
    const hasInCurrentList = selItems.some(s => currentPool.some(m => m.id === s.id));
    if (!hasInCurrentList) {
      if (activePlatformFilter !== 'all') {
        activePlatformFilter = 'all';
        needsRefetch = true;
      }
      if (activeStatusFilter !== 'ALL') {
        activeStatusFilter = 'ALL';
        needsRefetch = true;
      }
      if ((searchQuery || '').trim()) {
        searchQuery = '';
        const searchEl = document.getElementById('menuSearchInput');
        if (searchEl) searchEl.value = '';
        needsRefetch = true;
      }
    }

    if (needsRefetch) {
      fetchData();
    } else {
      renderContent();
    }
    showToast(`Berhasil membuat grup "${groupName}" untuk ${outletData}!`, 'success');
  } else {
    const inputSearch = document.getElementById('inputSearchExistingGroup');
    if (!inputSearch || !inputSearch.value.trim()) {
      showToast('Pilih grup tujuan terlebih dahulu.', 'error');
      return;
    }

    const selVal = String(document.getElementById('selectExistingGroup')?.value || '');
    let targetType = 'manual';
    let targetId = 0;
    let matchedGroupObj = null;

    if (selVal.startsWith('system:')) {
      targetType = 'system';
      targetId = parseInt(selVal.replace('system:', ''));
    } else if (selVal.startsWith('manual:')) {
      targetType = 'manual';
      targetId = parseInt(selVal.replace('manual:', ''));
    } else if (selVal) {
      const numId = parseInt(selVal);
      if (ctx.items.some(m => m.id === numId && m.listings && m.listings.length > 1)) {
        targetType = 'system';
        targetId = numId;
      } else {
        targetType = 'manual';
        targetId = numId;
      }
    }

    matchedGroupObj = currentExistingGroups.find(g => g.valKey === selVal);
    if (!matchedGroupObj || (matchedGroupObj.name.toLowerCase() !== inputSearch.value.trim().toLowerCase())) {
      const matchByName = currentExistingGroups.find(g => g.name.toLowerCase() === inputSearch.value.trim().toLowerCase());
      if (matchByName) {
        matchedGroupObj = matchByName;
        targetType = matchByName.type;
        targetId = matchByName.id;
        document.getElementById('selectExistingGroup').value = matchByName.valKey;
      }
    }

    if (!matchedGroupObj && !targetId) {
      showToast('Pilih grup tujuan dari daftar yang tersedia.', 'error');
      return;
    }

    let targetName = matchedGroupObj ? matchedGroupObj.name : '';

    if (targetType === 'system') {
      const anchorItem = ctx.items.find(m => m.id === targetId);
      if (!anchorItem) {
        showToast('Grup sistem tidak ditemukan.', 'error');
        return;
      }
      targetName = anchorItem.name;
      const anchorKey = String(anchorItem.id);
      const existing = curAdditions[anchorKey] || [];
      const newIds = selItems.map(m => m.id).filter(id => id !== anchorItem.id && !existing.includes(id));
      if (newIds.length === 0) {
        const names = selItems.map(m => `"${m.name}"`).join(', ');
        showToast(`${names} sudah ada di dalam grup "${targetName}".`, 'warning');
        return;
      }
      await detachItemsFromOldGroups(ctx, newIds, anchorKey, null);
      curAdditions = ctx.getManualAdditions();
      curAdditions[anchorKey] = [...existing, ...newIds];
      ctx.setManualAdditions(curAdditions);

      ctx.setSystemExpanded(true);
      expandedMap[anchorItem.id] = true;
      if (ctx.isModifier) expandedModOptionMap[anchorItem.id] = true;
    } else {
      let group = curGroups.find(g => g.id === targetId);
      if (!group) {
        showToast('Grup manual tidak ditemukan.', 'error');
        return;
      }
      targetName = group.name;

      const alreadyInGroup = selItems.filter(m =>
        (m.listings || []).every(l => group.members.some(mem => mem.menu_id === m.id && mem.platform === l.platform))
        && (m.listings || []).length > 0
      );
      const trulyNew = selItems.filter(m => !alreadyInGroup.includes(m));
      if (trulyNew.length === 0) {
        const names = selItems.map(m => `"${m.name}"`).join(', ');
        showToast(`${names} sudah ada di dalam grup "${targetName}".`, 'warning');
        return;
      }

      try {
        for (const m of trulyNew) {
          await fetch(`/api/groups/${group.id}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ item_id: m.id, domain })
          });
        }
      } catch (e) {
        console.warn('API add to existing manual group fallback:', e);
      }

      await detachItemsFromOldGroups(ctx, selItems.map(m => m.id), null, group.id);
      await fetchGroups();
      ctx.setManualGroupExpanded(group.id, true);
    }

    // Always switch to Grup tab so the user sees the newly joined group
    ctx.setListTab('kelompok');

    closeCreateGroupModalSafely();
    ctx.setSelectedIds([]);
    if (!ctx.isModifier) clearSelection();
    toggleGroupingMode(false);
    renderContent();
    showToast(`Berhasil menambahkan ${selItems.length} ${ctx.labelLower} ke grup "${targetName}"!`, 'success');
  }
}

let currentManageGroupAvailableMenus = [];
let selectedManageGroupMenuId = null;

function populateManageGroupAddMenuDropdown(filterTerm = null) {
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
  const btnClear = document.getElementById('btnClearManageGroupAddSearch');
  const selHidden = document.getElementById('selectMenuToAddToGroup');
  if (!dropdownMenu) return;

  const rawQuery = (filterTerm !== null && filterTerm !== undefined)
    ? filterTerm
    : (inputSearch ? inputSearch.value : '');
  const query = (rawQuery || '').toLowerCase().trim();

  const filtered = query
    ? currentManageGroupAvailableMenus.filter(m => (m.name || '').toLowerCase().includes(query))
    : currentManageGroupAvailableMenus;

  if (btnClear && inputSearch) {
    btnClear.style.display = inputSearch.value.trim().length > 0 ? 'flex' : 'none';
  }

  if (currentManageGroupAvailableMenus.length === 0) {
    if (inputSearch) {
      inputSearch.value = '';
      inputSearch.placeholder = 'Semua menu sudah ada di grup ini';
      inputSearch.disabled = true;
    }
    dropdownMenu.innerHTML = `<div class="p-3 text-center text-muted small"><i class="bi bi-check-circle me-1 text-success"></i>Semua menu sudah ada di grup ini.</div>`;
    return;
  } else if (inputSearch) {
    inputSearch.disabled = false;
    inputSearch.placeholder = '-- Pilih / cari menu untuk ditambahkan --';
  }

  if (filtered.length > 0) {
    dropdownMenu.innerHTML = filtered.map(m => {
      const isSelected = selectedManageGroupMenuId === m.id;
      const channelsCount = (m.listings || []).length || 1;
      return `
            <div class="combobox-item d-flex align-items-center justify-content-between px-3 py-2 border-bottom"
                 style="cursor: pointer; font-size: 12.5px; background: ${isSelected ? '#EFF6FF' : 'transparent'}; transition: background 0.12s ease;"
                 onclick="selectManageGroupMenuOption(${m.id}, '${escapeJsAttr(m.name)}')"
                 onmouseenter="this.style.background='#F1F5F9'"
                 onmouseleave="this.style.background='${isSelected ? '#EFF6FF' : 'transparent'}';">
              <div class="d-flex align-items-center gap-2 min-w-0">
                <span class="fw-semibold text-dark text-truncate">${escapeAttr(m.name)}</span>
              </div>
              <div class="d-flex align-items-center gap-2 flex-shrink-0 ms-2">
                <span class="text-danger fw-bold" style="font-size: 11.5px;">Rp ${(m.price_online || 0).toLocaleString('id-ID')}</span>
                ${isSelected ? '<i class="bi bi-check-lg text-primary fw-bold"></i>' : ''}
              </div>
            </div>
          `;
    }).join('');
  } else {
    dropdownMenu.innerHTML = `
          <div class="p-3 text-center text-muted small">
            <i class="bi bi-search me-1"></i> Tidak ada menu "${escapeAttr(rawQuery)}"
          </div>
        `;
  }
}

function openManageGroupAddMenuDropdown(showAll = true) {
  const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
  const icon = document.getElementById('iconManageGroupAddDropdown');
  if (!dropdownMenu) return;
  dropdownMenu.style.display = 'block';
  if (icon) {
    icon.classList.remove('bi-chevron-down');
    icon.classList.add('bi-chevron-up');
  }
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  const term = showAll ? '' : (inputSearch?.value || '');
  populateManageGroupAddMenuDropdown(term);
}

function closeManageGroupAddMenuDropdown() {
  const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
  const icon = document.getElementById('iconManageGroupAddDropdown');
  if (dropdownMenu) dropdownMenu.style.display = 'none';
  if (icon) {
    icon.classList.remove('bi-chevron-up');
    icon.classList.add('bi-chevron-down');
  }
  const selHidden = document.getElementById('selectMenuToAddToGroup');
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  const btnClear = document.getElementById('btnClearManageGroupAddSearch');
  if (selHidden && inputSearch && selHidden.value) {
    const found = currentManageGroupAvailableMenus.find(m => m.id === parseInt(selHidden.value));
    if (found && inputSearch.value.trim() !== found.name) {
      inputSearch.value = found.name;
    }
    if (btnClear) {
      btnClear.style.display = inputSearch.value.trim().length > 0 ? 'flex' : 'none';
    }
  }
}

function toggleManageGroupAddMenuDropdown() {
  const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
  if (dropdownMenu && dropdownMenu.style.display === 'block') {
    closeManageGroupAddMenuDropdown();
  } else {
    const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
    if (inputSearch) {
      inputSearch.focus();
      inputSearch.select();
    }
    openManageGroupAddMenuDropdown(true);
  }
}

function filterManageGroupAddMenuDropdown(term) {
  const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
  const icon = document.getElementById('iconManageGroupAddDropdown');
  if (dropdownMenu) dropdownMenu.style.display = 'block';
  if (icon) {
    icon.classList.remove('bi-chevron-down');
    icon.classList.add('bi-chevron-up');
  }
  const btnClear = document.getElementById('btnClearManageGroupAddSearch');
  if (btnClear) {
    btnClear.style.display = (term && term.length > 0) ? 'flex' : 'none';
  }
  populateManageGroupAddMenuDropdown(term);
}

function clearManageGroupAddSearch(e) {
  if (e) {
    e.stopPropagation();
    e.preventDefault();
  }
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  const btnClear = document.getElementById('btnClearManageGroupAddSearch');
  const selHidden = document.getElementById('selectMenuToAddToGroup');
  selectedManageGroupMenuId = null;
  if (selHidden) selHidden.value = '';
  if (inputSearch) {
    inputSearch.value = '';
    inputSearch.focus();
  }
  if (btnClear) btnClear.style.display = 'none';
  openManageGroupAddMenuDropdown(true);
}

function handleManageGroupAddMenuKeydown(e) {
  if (e.key === 'Escape') {
    closeManageGroupAddMenuDropdown();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const dropdownMenu = document.getElementById('dropdownManageGroupAddMenu');
    if (dropdownMenu && dropdownMenu.style.display === 'block') {
      const firstItem = dropdownMenu.querySelector('.combobox-item');
      if (firstItem) {
        firstItem.click();
        return;
      }
    }
    addSelectedMenuToCurrentGroup();
  }
}

function selectManageGroupMenuOption(menuId, menuName) {
  selectedManageGroupMenuId = menuId;
  const selHidden = document.getElementById('selectMenuToAddToGroup');
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  const btnClear = document.getElementById('btnClearManageGroupAddSearch');
  if (selHidden) selHidden.value = String(menuId);
  if (inputSearch) inputSearch.value = menuName;
  if (btnClear) btnClear.style.display = 'flex';
  closeManageGroupAddMenuDropdown();
}

function openGroupDetailModal(groupId) {
  const ctx = getActiveGroupingContext();
  const group = ctx.getGroups().find(g => g.id === groupId);
  if (!group) return;
  currentManagingGroupId = groupId;

  const titleEl = document.getElementById('manageGroupModalTitle');
  if (titleEl) {
    titleEl.innerHTML = `<i class="bi bi-pencil-square text-danger me-2"></i> Edit Nama Grup`;
  }
  const inputNameEl = document.getElementById('inputEditGroupName');
  if (inputNameEl) inputNameEl.value = group.name;
  const outletEl = document.getElementById('manageGroupOutletText');
  if (outletEl) outletEl.innerText = getOutletDisplayName(group.outlet_id) || group.outlet_name || 'Outlet';
  const createdAtEl = document.getElementById('manageGroupCreatedAt');
  if (createdAtEl) createdAtEl.innerText = group.created_at || 'Hari ini';

  if (!bsManageGroupModal) {
    bsManageGroupModal = new bootstrap.Modal(document.getElementById('modalManageGroup'));
  }
  bsManageGroupModal.show();
  if (inputNameEl) {
    setTimeout(() => { inputNameEl.focus(); inputNameEl.select(); }, 200);
  }
}

async function addSelectedMenuToCurrentGroup() {
  const ctx = getActiveGroupingContext();
  const selectEl = document.getElementById('selectMenuToAddToGroup');
  const inputSearch = document.getElementById('inputSearchMenuToAddToGroup');
  let menuId = selectEl ? parseInt(selectEl.value) : 0;
  if (!menuId && inputSearch && inputSearch.value.trim() && currentManageGroupAvailableMenus) {
    const query = inputSearch.value.trim().toLowerCase();
    const matched = currentManageGroupAvailableMenus.find(m => m.name.toLowerCase() === query)
      || currentManageGroupAvailableMenus.find(m => m.name.toLowerCase().includes(query));
    if (matched) {
      menuId = matched.id;
    }
  }
  if (!menuId) {
    showToast(`Pilih ${ctx.labelLower} yang ingin ditambahkan terlebih dahulu.`, 'warning');
    return;
  }
  let curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === currentManagingGroupId);
  if (!group) return;

  const menuItem = ctx.items.find(m => m.id === menuId);
  if (!menuItem) return;

  try {
    const res = await fetch(`/api/groups/${group.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_id: menuItem.id })
    });
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || `Gagal menambahkan ${ctx.labelLower}.`, 'error');
      return;
    }
    await fetchGroups();
  } catch (e) {
    console.warn('API add member fallback:', e);
  }

  openGroupDetailModal(group.id);
  updateSelectionToolbar();
  renderContent();
  showToast(`${ctx.label} "${menuItem.name}" berhasil ditambahkan ke "${group.name}"!`, 'success');
}

async function saveGroupNameChange() {
  const ctx = getActiveGroupingContext();
  const curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === currentManagingGroupId);
  if (!group) return;
  const newName = document.getElementById('inputEditGroupName').value.trim();
  if (!newName) {
    showToast('Nama grup tidak boleh kosong.', 'warning');
    return;
  }

  try {
    const res = await fetch(`/api/groups/${group.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName })
    });
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || 'Gagal menyimpan nama grup.', 'error');
      return;
    }
  } catch (e) {
    console.warn('API update group name fallback:', e);
  }

  group.name = newName;
  ctx.setGroups(curGroups);
  if (bsManageGroupModal) bsManageGroupModal.hide();
  renderContent();
  showToast(`Nama grup berhasil diperbarui menjadi "${newName}"!`, 'success');
}

async function removeMemberFromGroup(groupId, memberIndex) {
  const ctx = getActiveGroupingContext();
  let curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === groupId);
  if (!group) return;
  const removed = group.members[memberIndex];
  if (!removed) return;

  try {
    const res = await fetch(`/api/groups/${groupId}/members/${removed.menu_id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || 'Gagal memisahkan anggota dari grup.', 'error');
      return;
    }
    await fetchGroups();
  } catch (e) {
    console.warn('API remove member fallback:', e);
    group.members.splice(memberIndex, 1);
    if (group.members.length <= 1) {
      curGroups = curGroups.filter(g => g.id !== groupId);
    }
    ctx.setGroups(curGroups);
  }

  const updatedGroup = ctx.getGroups().find(g => g.id === groupId);
  if (!updatedGroup || updatedGroup.members.length === 0) {
    if (bsManageGroupModal) bsManageGroupModal.hide();
    resetDissolveActionBox();
    updateActiveGroupsBadge();
    updateSelectionToolbar();
    renderContent();
    showToast(`${ctx.label} "${removed.original_name}" dipisahkan. Grup otomatis dibubarkan.`, 'info');
    return;
  }

  openGroupDetailModal(groupId);
  updateActiveGroupsBadge();
  updateSelectionToolbar();
  renderContent();
  showToast(`${ctx.label} "${removed.original_name}" dipisahkan dari grup.`, 'success');
}

async function removeMenuItemFromGroupDirect(groupId, menuItemId, menuName) {
  const ctx = getActiveGroupingContext();
  let curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === groupId);
  if (!group) return;

  const item = ctx.items.find(m => m.id === menuItemId);
  const actualMenuName = menuName || (item ? item.name : ctx.label);

  try {
    const res = await fetch(`/api/groups/${groupId}/members/${menuItemId}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || `Gagal memisahkan ${ctx.labelLower} dari grup.`, 'error');
      return;
    }
    await fetchGroups();
  } catch (e) {
    console.warn('API remove member direct fallback:', e);
    const normName = (actualMenuName || '').toLowerCase().trim();
    group.members = (group.members || []).filter(m => m.menu_id !== menuItemId && (m.original_name || '').toLowerCase().trim() !== normName);
    if (group.members.length <= 1) {
      curGroups = curGroups.filter(g => g.id !== groupId);
    }
    ctx.setGroups(curGroups);
  }

  const updatedGroup = ctx.getGroups().find(g => g.id === groupId);
  if (!updatedGroup || updatedGroup.members.length === 0) {
    showToast(`${ctx.label} "${actualMenuName}" dipisahkan. Grup otomatis dibubarkan.`, 'info');
  } else {
    showToast(`${ctx.label} "${actualMenuName}" berhasil dipisahkan dari grup "${group.name}".`, 'success');
  }

  updateActiveGroupsBadge();
  updateSelectionToolbar();
  renderContent();
}

function removeMenuFromSystemGroupManual(anchorId, subId, subName = null) {
  const ctx = getActiveGroupingContext();
  const curAdditions = ctx.getManualAdditions();
  const key = String(anchorId);

  if (Array.isArray(curAdditions[key])) {
    curAdditions[key] = curAdditions[key].filter(id => id !== subId);
    if (curAdditions[key].length === 0) {
      delete curAdditions[key];
    }
    ctx.setManualAdditions(curAdditions);
  }

  const subItem = ctx.items.find(m => m.id === subId);
  const displayName = subName || (subItem ? subItem.name : ctx.label);
  updateSelectionToolbar();
  renderContent();
  showToast(`${ctx.label} "${displayName}" berhasil dikeluarkan dari grup.`, 'success');
}

function confirmQuickDissolveGroup(groupId, groupName) {
  const ctx = getActiveGroupingContext();
  if (confirm(`Pisahkan grup "${groupName}"?\n\nSemua ${ctx.labelLower} di dalamnya akan kembali menjadi ${ctx.labelLower} mandiri.`)) {
    const curGroups = ctx.getGroups().filter(g => g.id !== groupId);
    ctx.setGroups(curGroups);
    updateActiveGroupsBadge();
    updateSelectionToolbar();
    renderContent();
    showToast(`Grup "${groupName}" berhasil dipisahkan! Seluruh ${ctx.labelLower} telah kembali mandiri.`, 'success');
  }
}

function resetDissolveActionBox() {
  const ctx = getActiveGroupingContext();
  const box = document.getElementById('dissolveActionBox');
  if (!box) return;
  box.className = "p-3 mt-3 rounded-3";
  box.style.background = "#FEF2F2";
  box.style.border = "1px solid #FEE2E2";
  box.innerHTML = `
        <div class="d-flex justify-content-between align-items-center gap-3">
          <div class="min-w-0">
            <div class="fw-bold text-danger" style="font-size: 12.5px;">Pisahkan Semua ${ctx.label}</div>
            <div class="text-muted mt-1" style="font-size: 11px; line-height: 1.4;">Seluruh ${ctx.labelLower} akan dikembalikan mandiri tanpa menghapus data aslinya.</div>
          </div>
          <button type="button" class="btn btn-sm btn-outline-danger fw-bold py-1 px-3 flex-shrink-0" style="border-radius: 7px; font-size: 11.5px;" onclick="dissolveCurrentGroup()">
            <i class="bi bi-trash3 me-1"></i> Pisahkan
          </button>
        </div>
      `;
}

function dissolveCurrentGroup() {
  const ctx = getActiveGroupingContext();
  const group = ctx.getGroups().find(g => g.id === currentManagingGroupId);
  const groupName = group ? group.name : 'grup ini';
  const memberCount = group && group.members ? group.members.length : 0;
  const box = document.getElementById('dissolveActionBox');
  if (!box) return;

  box.className = "border border-danger rounded-3 p-3 bg-danger bg-opacity-10";
  box.innerHTML = `
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <div class="fw-bold text-danger small">
              <i class="bi bi-exclamation-triangle-fill me-1"></i> Yakin ingin memisahkan "${groupName}"?
            </div>
            <div class="text-dark small" style="font-size: 11px;">
              Semua ${ctx.labelLower} (${memberCount} item) akan dikembalikan menjadi ${ctx.labelLower} mandiri.
            </div>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-light border fw-semibold px-3" onclick="resetDissolveActionBox()">
              Batal
            </button>
            <button type="button" class="btn btn-sm btn-danger fw-bold px-3 shadow-sm" onclick="confirmDissolveCurrentGroup()">
              <i class="bi bi-trash3 me-1"></i> Ya, Pisahkan Sekarang
            </button>
          </div>
        </div>
      `;
}

async function confirmDissolveCurrentGroup() {
  const ctx = getActiveGroupingContext();
  let curGroups = ctx.getGroups();
  const group = curGroups.find(g => g.id === currentManagingGroupId);
  const groupName = group ? group.name : 'Grup';

  try {
    const res = await fetch(`/api/groups/${currentManagingGroupId}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!data.success) {
      showToast(data.error || 'Gagal memisahkan grup.', 'error');
      return;
    }
    await fetchGroups();
  } catch (e) {
    console.warn('API dissolve group fallback:', e);
    curGroups = curGroups.filter(g => g.id !== currentManagingGroupId);
    ctx.setGroups(curGroups);
  }

  if (bsManageGroupModal) {
    bsManageGroupModal.hide();
  }

  resetDissolveActionBox();
  updateSelectionToolbar();
  renderContent();
  showToast(`"${groupName}" berhasil dipisahkan! Seluruh ${ctx.labelLower} telah kembali mandiri.`, 'success');
}

function scrollToKelompokSistem() {
  if (!isSystemGroupExpanded) {
    isSystemGroupExpanded = true;
    renderContent();
  }
  setTimeout(() => {
    const section = document.getElementById('sectionKelompokSistem');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      section.style.transition = 'box-shadow 0.3s ease';
      section.style.boxShadow = '0 0 0 4px rgba(37, 99, 235, 0.4)';
      setTimeout(() => {
        section.style.boxShadow = '';
      }, 1200);
    }
  }, 50);
}

function scrollToKelompokManual() {
  const section = document.getElementById('sectionKelompokMenu');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    openAllGroupsListModal();
  }
}

function toggleAllGroupsCollapse() {
  const anyManualClosed = menuGroups.some(g => !expandedManualGroupMap[g.id]);
  const shouldOpen = !isSystemGroupExpanded || anyManualClosed;
  isSystemGroupExpanded = shouldOpen;
  menuGroups.forEach(g => {
    expandedManualGroupMap[g.id] = shouldOpen;
  });
  renderContent();
}

function openAllGroupsListModal() {
  const activeGroups = menuGroups.filter(g => selectedOutletId === 0 || g.outlet_id === selectedOutletId);
  const outletName = selectedOutletId === 1 ? 'Sambikerep' : (selectedOutletId === 2 ? 'Gwalk' : (selectedOutletId === 3 ? 'Northwest' : 'Semua Outlet'));
  document.getElementById('allGroupsOutletName').innerText = outletName;
  const container = document.getElementById('allGroupsContainerList');
  if (activeGroups.length === 0) {
    container.innerHTML = `
          <div class="text-center py-4 bg-light rounded-3">
            <i class="bi bi-folder-x text-muted fs-3"></i>
            <div class="small fw-bold text-muted mt-2">Belum ada grup manual di outlet ini</div>
            <div class="small text-muted mb-3">Klik tombol di bawah untuk membuat grup baru.</div>
            <button type="button" class="btn btn-sm btn-danger fw-bold" onclick="bsAllGroupsModal.hide(); openCreateGroupModal();">
              <i class="bi bi-plus-circle me-1"></i> + Tambah Grup Baru
            </button>
          </div>
        `;
  } else {
    container.innerHTML = activeGroups.map(g => `
          <div class="border rounded-3 p-3 mb-2 bg-white d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <div class="fw-bold small text-dark"><i class="bi bi-collection-fill text-primary me-1"></i> ${g.name}</div>
              <div class="text-muted" style="font-size: 11px;">
                ${g.members.length} Menu terhubung &bull; ${[...new Set(g.members.map(m => m.platform_name || m.platform))].join(', ')}
              </div>
            </div>
            <div class="d-flex align-items-center gap-1.5 flex-wrap">
              <button class="btn btn-sm btn-outline-success fw-bold py-1 px-2.5" style="font-size: 11.5px;" onclick="bsAllGroupsModal.hide(); toggleWholeManualGroup(${g.id}, 'ON')" title="Nyalakan Seluruh Menu Grup">
                <i class="bi bi-power me-1"></i> Nyalakan
              </button>
              <button class="btn btn-sm btn-outline-danger fw-bold py-1 px-2.5" style="font-size: 11.5px;" onclick="bsAllGroupsModal.hide(); toggleWholeManualGroup(${g.id}, 'OFF')" title="Matikan Seluruh Menu Grup">
                <i class="bi bi-slash-circle me-1"></i> Matikan
              </button>
              <button class="btn btn-sm btn-primary fw-bold py-1 px-3 ms-1" style="font-size: 11.5px;" onclick="bsAllGroupsModal.hide(); openGroupDetailModal(${g.id})">
                <i class="bi bi-pencil-square me-1"></i> Edit
              </button>
            </div>
          </div>
        `).join('');
  }
  bsAllGroupsModal.show();
}

function resolveCandidateAsSame(itemId) {
  candidateResolutions[itemId] = 'SAME';
  localStorage.setItem('foodmaster_candidate_resolutions', JSON.stringify(candidateResolutions));

  const item = discrepancyList.find(d => d.id === itemId);
  if (item) {
    const candidate = item.candidates && item.candidates[0];
    const groupName = item.name;

    let group = menuGroups.find(g => g.outlet_id === item.outlet_id && g.name.toLowerCase() === groupName.toLowerCase());
    if (!group) {
      group = {
        id: Date.now(),
        outlet_id: item.outlet_id,
        outlet_name: item.outlet_name,
        name: `Grup ${groupName}`,
        created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
        members: []
      };
      menuGroups.unshift(group);
    }

    if (item.platforms.gofood && item.platforms.gofood.available) {
      group.members.push({
        menu_id: item.id,
        platform: 'gofood',
        platform_name: 'GoFood',
        original_name: item.platforms.gofood.name,
        price: item.platforms.gofood.price,
        status: item.platforms.gofood.status,
        is_missing: false
      });
    }
    if (candidate) {
      group.members.push({
        menu_id: item.id,
        platform: candidate.platform,
        platform_name: candidate.platform_name,
        original_name: candidate.candidate_name,
        price: candidate.candidate_price,
        status: 'ON',
        is_missing: false
      });
    }
    if (item.platforms.shopeefood && item.platforms.shopeefood.available) {
      group.members.push({
        menu_id: item.id,
        platform: 'shopeefood',
        platform_name: 'ShopeeFood',
        original_name: item.platforms.shopeefood.name,
        price: item.platforms.shopeefood.price,
        status: item.platforms.shopeefood.status,
        is_missing: false
      });
    }

  }

  fetchDiscrepancyData();
  showToast(`Menu berhasil ditandai sebagai MENU SAMA dan digabungkan ke grup "${item ? item.name : ''}"!`, 'success');
}

function resolveCandidateAsDifferent(itemId) {
  candidateResolutions[itemId] = 'DIFFERENT';
  localStorage.setItem('foodmaster_candidate_resolutions', JSON.stringify(candidateResolutions));
  fetchDiscrepancyData();
  showToast('Menu berhasil ditandai sebagai MENU BERBEDA. Menu tidak digabungkan ke dalam grup.', 'info');
}

function undoCandidateResolution(itemId) {
  delete candidateResolutions[itemId];
  localStorage.setItem('foodmaster_candidate_resolutions', JSON.stringify(candidateResolutions));
  fetchDiscrepancyData();
}

// ==========================================
// ALL OUTLETS GROUPED VIEW (User Requirement: Konsolidasi Semua Outlet)
// ==========================================

function renderAllOutletsGroupCardHtml(g) {
  const outletCount = g.outlet_items.length;
  const expandKey = 'grouped_' + g.groupKey;
  const isExpanded = !!expandedMap[expandKey] || (activeStatusFilter === 'OFF' && g.outlet_items.some(it => (it.listings || []).some(l => l.status === 'OFF')));

  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const platformLabel = getPlatformDisplayName(activePlatformFilter);

  // Direct compact card when single outlet & single listing (Menu Satuan) or single platform filter with 1 outlet
  if (outletCount === 1) {
    const singleItem = g.outlet_items[0];
    const matchingListings = isSpecificPlatform
      ? (singleItem.listings || []).filter(l => l.platform === activePlatformFilter)
      : (singleItem.listings || []);
    if (matchingListings.length === 1) {
      const l = matchingListings[0];
      const platName = l.platform_name || getPlatformDisplayName(l.platform);
      const lStatus = l.status || 'OFF';
      const lPrice = l.price || singleItem.price_online || 0;
      const menuDisplayName = l.custom_name || getPlatformMenuName(singleItem, l.platform) || singleItem.name;
      const isGroupSelected = selectedMenuIds.includes(singleItem.id);
      return `
            <div class="item-card ${lStatus === 'OFF' ? 'is-off' : ''} ${isGroupSelected ? 'border-danger' : ''}" style="padding: 12px 16px;">
              <div class="d-flex align-items-center justify-content-between gap-3">
                <div class="channel-brand-badge">
                  ${groupingMode ? `
                    <input type="checkbox" class="form-check-input item-select-checkbox me-1"
                      ${isGroupSelected ? 'checked' : ''}
                      data-group-key="${escapeAttr(g.groupKey)}"
                      onchange="toggleGroupedItemSelect(this.dataset.groupKey, this.checked)">
                  ` : ''}
                  ${getPlatformLogoHtml(l.platform)}
                  <div>
                    <div class="channel-brand-title fw-bold text-dark" style="font-size: 13.5px;">${menuDisplayName}</div>
                    <div class="channel-sub-meta text-muted" style="font-size: 12px; line-height: 1.4;">
                      <div>${platName}</div>
                      <div>Rp ${Number(lPrice).toLocaleString('id-ID')}</div>
                    </div>
                  </div>
                </div>
                <div class="channel-row-actions">
                  <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                    <i class="bi bi-box-arrow-up-right"></i>
                  </button>
                  <label class="modern-toggle-switch" title="Ubah status ${escapeAttr(platName)} ${escapeAttr(menuDisplayName)}">
                    <input type="checkbox" id="switch-channel-${singleItem.id}-${l.platform}" ${lStatus === 'ON' ? 'checked' : ''}
                      onchange="handleChannelToggleSwitch(${singleItem.id}, '${l.platform}', this.checked)">
                    <span class="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>
          `;
    }
  }

  let aggStatus = 'ON';
  let isOn = false, isOff = false, isPartial = false;
  let priceOnlineDisplay = '';

  if (isSpecificPlatform) {
    const platformListings = g.outlet_items
      .map(it => (it.listings || []).find(l => l.platform === activePlatformFilter))
      .filter(Boolean);

    const platStatuses = platformListings.map(l => l.status);
    const allOn = platStatuses.length > 0 && platStatuses.every(s => s === 'ON');
    const allOff = platStatuses.length > 0 && platStatuses.every(s => s === 'OFF');
    aggStatus = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');

    isOn = aggStatus === 'ON';
    isOff = aggStatus === 'OFF';
    isPartial = aggStatus === 'PARTIAL';

    const prices = platformListings.map(l => l.price).filter(p => p > 0);
    const minOnline = prices.length ? Math.min(...prices) : 0;
    const maxOnline = prices.length ? Math.max(...prices) : 0;

    if (minOnline === maxOnline) {
      priceOnlineDisplay = `<span class="rp-prefix">Rp</span>${Number(minOnline).toLocaleString('id-ID')}`;
    } else {
      priceOnlineDisplay = `<span class="rp-prefix">Rp</span>${Number(minOnline).toLocaleString('id-ID')} - <span class="rp-prefix">Rp</span>${Number(maxOnline).toLocaleString('id-ID')}`;
    }
  } else {
    const statuses = g.outlet_items.map(it => it.aggregate_status);
    const allOn = statuses.every(s => s === 'ON');
    const allOff = statuses.every(s => s === 'OFF');
    aggStatus = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');

    isOn = aggStatus === 'ON';
    isOff = aggStatus === 'OFF';
    isPartial = aggStatus === 'PARTIAL';

    const allListingPrices = g.outlet_items.flatMap(it => (it.listings || []).map(l => l.price).filter(p => p > 0));
    const minOnline = allListingPrices.length ? Math.min(...allListingPrices) : Math.min(...g.outlet_items.map(it => it.price_online || 0));
    const maxOnline = allListingPrices.length ? Math.max(...allListingPrices) : Math.max(...g.outlet_items.map(it => it.price_online || 0));

    if (minOnline === maxOnline) {
      priceOnlineDisplay = `<span class="rp-prefix">Rp</span>${Number(minOnline).toLocaleString('id-ID')}`;
    } else {
      priceOnlineDisplay = `<span class="rp-prefix">Rp</span>${Number(minOnline).toLocaleString('id-ID')} - <span class="rp-prefix">Rp</span>${Number(maxOnline).toLocaleString('id-ID')}`;
    }
  }

  const itemGroup = menuGroups.find(grp => g.outlet_items.some(it => grp.members.some(m => m.menu_id === it.id)));
  const isGroupSelected = g.outlet_items.some(it => selectedMenuIds.includes(it.id));
  const manualAddedIds = [...new Set(g.outlet_items.flatMap(it => systemGroupManualAdditions[String(it.id)] || []))];
  const manualAddedItems = menuList.filter(m => manualAddedIds.includes(m.id));
  const isHybridSystem = manualAddedItems.length > 0;

  return `
        <div class="item-card ${isOff ? 'is-off' : ''} ${isGroupSelected ? 'border-danger' : ''}">
          <div class="item-top-row">
            <div class="d-flex align-items-start gap-2 flex-grow-1">
              ${groupingMode ? `
                <div class="pt-1">
                  <input type="checkbox" class="form-check-input item-select-checkbox" 
                    ${isGroupSelected ? 'checked' : ''} 
                    data-group-key="${escapeAttr(g.groupKey)}"
                    onchange="toggleGroupedItemSelect(this.dataset.groupKey, this.checked)">
                </div>
              ` : ''}

              <div class="item-info-col">
                <div class="item-name-heading d-flex align-items-center flex-wrap gap-2">
                  <span>${g.name}</span>
                  <span class="badge px-2 py-0.5" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${isHybridSystem ? '#FFF7ED' : '#EEF2FF'}; color:${isHybridSystem ? '#EA580C' : '#4F46E5'};">
                    ${isHybridSystem ? 'Hybrid' : 'Auto'}
                  </span>
                  ${g.outlet_items.length > 1 ? `
                    <span class="badge bg-info-subtle text-info-emphasis border border-info-subtle px-2 py-0.5" style="font-size: 10.5px; font-weight: 600; border-radius: 5px;">
                      <i class="bi bi-shop me-1"></i>Ada di ${g.outlet_items.length} Outlet
                    </span>
                  ` : ''}
                  ${itemGroup ? `
                    <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(itemGroup.name)}">
                      <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${itemGroup.name}</strong>
                    </span>
                  ` : ''}
                  ${g.alias_names.length > 0 ? `
                    <span class="badge bg-warning-subtle text-dark border border-warning-subtle px-2 py-1" style="font-size: 10.5px; font-weight: 600; border-radius: 6px;">
                      <i class="bi bi-link-45deg me-1"></i>Termasuk: ${g.alias_names.join(', ')}
                    </span>
                  ` : ''}
                </div>
                
                <div class="item-meta-outlet text-muted mt-1" style="font-size: 12px; font-weight: 500;">
                  <i class="bi bi-geo-alt-fill text-danger me-1"></i>${g.outlet_names.join(' &bull; ')}
                </div>
              </div>
            </div>

            <div class="item-actions-col">
              <div class="price-box">
                ${priceOnlineDisplay}
              </div>

              <label class="modern-toggle-switch" title="Ubah status seluruh outlet untuk ${escapeAttr(g.name)}">
                <input type="checkbox" id="switch-grouped-${g.outlet_items[0].id}" ${isOn || isPartial ? 'checked' : ''} 
                  data-group-key="${escapeAttr(g.groupKey)}"
                  onchange="handleGroupedMenuToggle(this.dataset.groupKey, this.checked)">
                <span class="toggle-slider ${isPartial ? 'is-partial' : ''}"></span>
              </label>
            </div>
          </div>

          <div class="channel-expand-trigger" onclick="toggleRowExpand('${expandKey}')">
            <i class="bi bi-sliders"></i>
            <span>${isExpanded ? 'Tutup Detail' : 'Lihat Detail'}</span>
            <i class="bi ${isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}" style="font-size: 11px;"></i>
          </div>

          ${isExpanded ? `
            <div class="channels-subcard-box">
              <div class="channels-subcard-header d-flex justify-content-end align-items-center flex-wrap gap-2">
                <div class="channel-quick-actions d-flex align-items-center gap-1 flex-wrap">
                  <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupFromSystem(${g.outlet_items[0].id}, '${escapeJsAttr(g.name)}')" title="Tambah menu satuan ke Grup Sistem ini">
                    <i class="bi bi-plus-circle"></i>
                    <span>Tambah Menu</span>
                  </button>
                </div>
              </div>

              ${g.outlet_items.map(outletItem => {
        const onListingCount = (outletItem.listings || []).filter(l => l.status === 'ON').length;
        const totalListingCount = (outletItem.listings || []).length;
        const currentPlatListing = isSpecificPlatform ? (outletItem.listings || []).find(l => l.platform === activePlatformFilter) : null;
        const currentPlatStatus = currentPlatListing ? currentPlatListing.status : 'OFF';

        return `
                  <div class="border rounded-3 p-2 mb-2 bg-white">
                    ${(outletItem.listings || []).filter(l => !isSpecificPlatform || l.platform === activePlatformFilter).map(l => {
              const platName = l.platform_name || getPlatformDisplayName(l.platform);
              const lStatus = l.status || 'OFF';
              const lPrice = l.price || outletItem.price_online || 0;
              const menuDisplayName = l.custom_name || getPlatformMenuName(outletItem, l.platform) || outletItem.name;

              return `
                        <div class="channel-sub-row">
                          <div class="channel-brand-badge">
                            ${getPlatformLogoHtml(l.platform)}
                            <div>
                              <div class="channel-brand-title fw-bold text-dark">${menuDisplayName}</div>
                              <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                                <div>${platName}</div>
                                <div>Rp ${Number(lPrice).toLocaleString('id-ID')}</div>
                              </div>
                            </div>
                          </div>
                          <div class="channel-row-actions">
                            <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                              <i class="bi bi-box-arrow-up-right"></i>
                            </button>
                            <label class="modern-toggle-switch">
                              <input type="checkbox" id="switch-channel-${outletItem.id}-${l.platform}" ${lStatus === 'ON' ? 'checked' : ''}
                                onchange="handleChannelToggleSwitch(${outletItem.id}, '${l.platform}', this.checked)">
                              <span class="toggle-slider"></span>
                            </label>
                          </div>
                        </div>
                      `;
            }).join('')}
                  </div>
                `;
      }).join('')}
              ${manualAddedItems.length > 0 ? `
                <div style="border-top: 1px dashed #dee2e6; margin: 8px 0 4px; padding-top: 8px;">
                  <div class="text-muted" style="font-size: 11.5px; font-weight: 600; padding: 0 4px 6px; letter-spacing: 0.2px;">
                    <i class="bi bi-link-45deg me-1"></i>Menu Tergabung
                  </div>
                  ${manualAddedItems.map(sub => {
                    const subStatus = sub.aggregate_status || 'OFF';
                    const subPrice = sub.price_online || 0;
                    const subListings = sub.listings || [];
                    const anchorOwner = g.outlet_items.find(it => (systemGroupManualAdditions[String(it.id)] || []).includes(sub.id)) || g.outlet_items[0];
                    let logoHtml = `<div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-grid-fill"></i></div>`;
                    let metaHtml = '';
                    let openOfdBtnHtml = '';

                    if (subListings.length === 1) {
                      const l = subListings[0];
                      logoHtml = getPlatformLogoHtml(l.platform);
                      const platName = l.platform_name || getPlatformDisplayName(l.platform);
                      const lPrice = l.price || subPrice;
                      metaHtml = `<div>${platName}</div><div>${formatPriceHtml(lPrice, l.fake_price, { small: true })}</div>`;
                      openOfdBtnHtml = `
                        <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                          <i class="bi bi-box-arrow-up-right"></i>
                        </button>
                      `;
                    } else if (subListings.length > 1) {
                      const uniquePlatforms = [...new Set(subListings.map(l => l.platform))];
                      logoHtml = getPlatformLogoHtml(uniquePlatforms[0]);
                      const ofdBrands = [...new Set(subListings.map(l => getPlatformOfdBrand(l.platform)))].join(', ');
                      metaHtml = `<div>${ofdBrands}</div><div>Rp ${Number(subPrice).toLocaleString('id-ID')}</div>`;
                    } else {
                      metaHtml = `<div>Rp ${Number(subPrice).toLocaleString('id-ID')}</div>`;
                    }

                    return `
                      <div class="channel-sub-row">
                        <div class="channel-brand-badge">
                          ${logoHtml}
                          <div>
                            <div class="channel-brand-title fw-bold text-dark">${sub.name}</div>
                            <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                              ${metaHtml}
                            </div>
                          </div>
                        </div>
                        <div class="channel-row-actions">
                          ${openOfdBtnHtml}
                          <button type="button" class="btn btn-sm btn-light border btn-buka-ofd text-danger" onclick="removeMenuFromSystemGroupManual(${anchorOwner.id}, ${sub.id})" title="Keluarkan dari grup ini">
                            <i class="bi bi-scissors"></i>
                          </button>
                          <label class="modern-toggle-switch">
                            <input type="checkbox" ${subStatus === 'ON' || subStatus === 'PARTIAL' ? 'checked' : ''}
                              onchange="handleMainToggleSwitch(${sub.id}, this.checked)">
                            <span class="toggle-slider ${subStatus === 'PARTIAL' ? 'is-partial' : ''}"></span>
                          </label>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;
}

function renderManualGroupCardHtml(group, items, isModifier = false) {
  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const expandMap = isModifier ? expandedManualModGroupMap : expandedManualGroupMap;
  const hasOff = items.some(it => (it.listings || []).some(l => l.status === 'OFF') || (isModifier ? getOptionEffectiveStatus(it) === 'OFF' : it.aggregate_status === 'OFF'));
  const isExpanded = (searchQuery.trim().length > 0) || (expandMap[group.id] !== undefined ? !!expandMap[group.id] : (isSpecificPlatform || (activeStatusFilter === 'OFF' && hasOff)));

  const groupAggStatus = getManualGroupAggregateStatus(items, isSpecificPlatform, isModifier);
  const isOn = groupAggStatus === 'ON';
  const isOff = groupAggStatus === 'OFF';
  const isPartial = groupAggStatus === 'PARTIAL' || group.group_status === 'mixed';

  const cleanGroupName = (group.name || '').replace(/^Grup[:\s]*/i, '').trim() || group.name;
  const outletDisplay = getOutletDisplayName(group.outlet_id) || (items[0] && (items[0].full_outlet_name || getOutletDisplayName(items[0]) || items[0].outlet_name)) || group.outlet_name || 'Outlet';

  // Price range across all items in the manual group
  const prices = [];
  items.forEach(it => {
    const listings = (it.listings || []).filter(l => !isSpecificPlatform || l.platform === activePlatformFilter);
    if (listings.length > 0) {
      listings.forEach(l => {
        const p = (l.price !== null && l.price !== undefined) ? l.price : (isModifier ? it.price : it.price_online);
        if (p !== null && p !== undefined && p > 0) prices.push(Number(p));
      });
    } else {
      const p = isModifier ? it.price : it.price_online;
      if (p !== null && p !== undefined && p > 0) prices.push(Number(p));
    }
  });
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const priceDisplay = minPrice === maxPrice
    ? `<span class="rp-prefix">Rp</span>${Number(minPrice).toLocaleString('id-ID')}`
    : `<span class="rp-prefix">Rp</span>${Number(minPrice).toLocaleString('id-ID')} - <span class="rp-prefix">Rp</span>${Number(maxPrice).toLocaleString('id-ID')}`;

  const groupTypeLabel = group.group_type === 'auto' ? 'Auto' : group.group_type === 'hybrid' ? 'Hybrid' : 'Manual';
  const groupTypeBg = group.group_type === 'auto' ? '#EEF2FF' : group.group_type === 'hybrid' ? '#FFF7ED' : '#F0FDF4';
  const groupTypeColor = group.group_type === 'auto' ? '#4F46E5' : group.group_type === 'hybrid' ? '#EA580C' : '#16A34A';

  const expandFn = isModifier ? `toggleManualModGroupExpand(${group.id})` : `toggleManualGroupExpand(${group.id})`;
  const masterToggleFn = isModifier ? `handleManualModGroupMasterToggle(${group.id}, this.checked)` : `handleManualGroupMasterToggle(${group.id}, this.checked)`;
  const switchId = isModifier ? `switch-manualmodgroup-${group.id}` : `switch-manualgroup-${group.id}`;
  const addEntityLabel = isModifier ? 'Tambah Variasi' : 'Tambah Menu';

  return `
        <div class="item-card ${isOff ? 'is-off' : ''}" id="manualGroupCard_${isModifier ? 'mod_' : ''}${group.id}">
          <div class="item-top-row">
            <div class="item-info-col">
              <div class="item-name-heading d-flex align-items-center flex-wrap gap-2">
                <span>${cleanGroupName}</span>
                <button type="button" class="btn btn-sm btn-light border text-secondary p-0 d-inline-flex align-items-center justify-content-center"
                  style="width: 24px; height: 24px; border-radius: 6px; font-size: 11.5px;"
                  onclick="openGroupDetailModal(${group.id})" title="Edit nama grup">
                  <i class="bi bi-pencil"></i>
                </button>
                <span class="badge px-2 py-0.5" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${groupTypeBg}; color:${groupTypeColor};">
                  ${groupTypeLabel}
                </span>
              </div>
              <div class="item-meta-outlet text-muted mt-1" style="font-size: 12px; font-weight: 500;">
                <i class="bi bi-geo-alt-fill text-danger me-1"></i>${outletDisplay}
              </div>
            </div>

            <div class="item-actions-col">
              <div class="price-box">
                ${priceDisplay}
              </div>
              <label class="modern-toggle-switch" title="Ubah status grup ${escapeAttr(cleanGroupName)}">
                <input type="checkbox" id="${switchId}" ${isOn || isPartial ? 'checked' : ''}
                  onchange="${masterToggleFn}">
                <span class="toggle-slider ${isPartial ? 'is-partial' : ''}"></span>
              </label>
            </div>
          </div>

          <div class="channel-expand-trigger" onclick="${expandFn}">
            <i class="bi bi-sliders"></i>
            <span>${isExpanded ? 'Tutup Detail' : 'Lihat Detail'}</span>
            <i class="bi ${isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}" style="font-size: 11px;"></i>
          </div>

          ${isExpanded ? `
            <div class="channels-subcard-box">
              <div class="channels-subcard-header d-flex justify-content-end align-items-center flex-wrap gap-2">
                <div class="channel-quick-actions d-flex align-items-center gap-1 flex-wrap">
                  <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupModal(${group.id})" title="${addEntityLabel} ke grup ini">
                    <i class="bi bi-plus-circle"></i>
                    <span>${addEntityLabel}</span>
                  </button>
                </div>
              </div>

              <div class="border rounded-3 p-2 mb-2 bg-white">
                ${[...items].sort(compareItemsByPlatformThenAlpha).map(it => {
                  const listings = (it.listings || []).filter(l => !isSpecificPlatform || l.platform === activePlatformFilter);
                  if (listings.length > 0) {
                    return listings.map((l, lIdx) => {
                      const platName = l.platform_name || getPlatformDisplayName(l.platform);
                      const lStatus = l.status || 'OFF';
                      const lPrice = (l.price !== null && l.price !== undefined) ? l.price : (isModifier ? (it.price || 0) : (it.price_online || 0));
                      const displayName = l.custom_name || (isModifier ? it.name : (getPlatformMenuName(it, l.platform) || it.name));
                      const channelSwitchFn = isModifier
                        ? `handleModifierOptionChannelToggle(${it.id}, '${l.platform}', this.checked)`
                        : `handleChannelToggleSwitch(${it.id}, '${l.platform}', this.checked)`;
                      const chanSwitchId = isModifier ? `switch-opt-chan-${it.id}-${l.platform}` : `switch-channel-${it.id}-${l.platform}`;
                      return `
                        <div class="channel-sub-row">
                          <div class="channel-brand-badge">
                            ${getPlatformLogoHtml(l.platform)}
                            <div>
                              <div class="channel-brand-title fw-bold text-dark">${displayName}</div>
                              <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                                <div>${platName}</div>
                                <div>${formatPriceHtml(lPrice, l.fake_price, { small: true })}</div>
                              </div>
                            </div>
                          </div>
                          <div class="channel-row-actions">
                            <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                              <i class="bi bi-box-arrow-up-right"></i>
                            </button>
                            ${lIdx === 0 ? `
                              <button type="button" class="btn btn-sm btn-light border btn-buka-ofd text-danger" onclick="removeMenuItemFromGroupDirect(${group.id}, ${it.id}, '${escapeJsAttr(it.name)}')" title="Pisahkan ${escapeAttr(it.name)} dari grup">
                                <i class="bi bi-scissors"></i>
                              </button>
                            ` : ''}
                            <label class="modern-toggle-switch">
                              <input type="checkbox" id="${chanSwitchId}" ${lStatus === 'ON' ? 'checked' : ''}
                                onchange="${channelSwitchFn}">
                              <span class="toggle-slider"></span>
                            </label>
                          </div>
                        </div>
                      `;
                    }).join('');
                  }

                  const itStatus = isModifier ? (getOptionEffectiveStatus(it) || 'OFF') : (it.aggregate_status || 'OFF');
                  const itPrice = isModifier ? (it.price || 0) : (it.price_online || 0);
                  const fallbackToggleFn = isModifier
                    ? `handleModifierOptionToggleSwitch(${it.id}, 'all', this.checked)`
                    : `handleMainToggleSwitch(${it.id}, this.checked)`;
                  return `
                    <div class="channel-sub-row">
                      <div class="channel-brand-badge">
                        <div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-grid-fill"></i></div>
                        <div>
                          <div class="channel-brand-title fw-bold text-dark">${it.name}</div>
                          <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                            <div>${outletDisplay}</div>
                            <div>Rp ${Number(itPrice).toLocaleString('id-ID')}</div>
                          </div>
                        </div>
                      </div>
                      <div class="channel-row-actions">
                        <button type="button" class="btn btn-sm btn-light border btn-buka-ofd text-danger" onclick="removeMenuItemFromGroupDirect(${group.id}, ${it.id}, '${escapeJsAttr(it.name)}')" title="Pisahkan ${escapeAttr(it.name)} dari grup">
                          <i class="bi bi-scissors"></i>
                        </button>
                        <label class="modern-toggle-switch">
                          <input type="checkbox" ${itStatus === 'ON' || itStatus === 'PARTIAL' ? 'checked' : ''}
                            onchange="${fallbackToggleFn}">
                          <span class="toggle-slider ${itStatus === 'PARTIAL' ? 'is-partial' : ''}"></span>
                        </label>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
}

function renderGroupedAllOutletsMenuCards(container) {
  if (menuList.length === 0) {
    container.innerHTML = `
          <div class="text-center py-5 bg-white rounded-3 border">
            <i class="bi bi-search text-muted fs-4"></i>
            <div class="fw-bold mt-2" style="font-size: 13px;">Tidak ada menu ditemukan</div>
            <div class="text-muted small">Coba ubah kata kunci atau filter status.</div>
          </div>
        `;
    return;
  }

  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const platformLabel = getPlatformDisplayName(activePlatformFilter);

  // 1. Collect all manual groups across all outlets
  const groupedMenuIds = new Set();
  const groupsWithItems = [];
  menuGroups.forEach(grp => {
    const itemsInGroup = getManualGroupMatchedItems(grp, menuList);

    if (itemsInGroup.length >= 1) {
      itemsInGroup.forEach(it => groupedMenuIds.add(it.id));
      groupsWithItems.push({ group: grp, items: itemsInGroup });
    }
  });

  // 2. Remaining items not in manual groups -> group by masterName for Menu Grup
  const remainingItems = menuList.filter(it => !groupedMenuIds.has(it.id));

  const buildCrossOutletGroupedList = (sourceArr) => {
    const map = new Map();
    sourceArr.forEach(item => {
      const rawName = item.name.trim();
      const masterName = rawName;
      const outletKey = `${item.outlet_id || 1}::${masterName}`;
      if (!map.has(outletKey)) {
        map.set(outletKey, {
          groupKey: outletKey,
          name: masterName,
          category: item.category,
          outlet_items: [],
          outlet_names: [],
          alias_names: []
        });
      }
      const g = map.get(outletKey);
      g.outlet_items.push(item);
      const displayOutletName = item.full_outlet_name || item.outlet_name;
      if (!g.outlet_names.includes(displayOutletName)) {
        g.outlet_names.push(displayOutletName);
      }
      if (rawName !== masterName && !g.alias_names.includes(rawName)) {
        g.alias_names.push(rawName);
      }
    });
    return Array.from(map.values());
  };

  const groupedList = buildCrossOutletGroupedList(remainingItems);

  // Split remaining items into System Group (multi-aplikator or multi-outlet)
  const systemGroupedEntries = [];
  groupedList.forEach(g => {
    const isAllExcluded = g.outlet_items.every(it => systemExcludedMenuIds.includes(it.id));
    const hasMultiListings = g.outlet_items.some(it => it.listings && it.listings.length > 1);
    const hasMultiOutlets = g.outlet_items.length > 1 || g.alias_names.length > 0;
    if (!isSpecificPlatform && !isAllExcluded && (hasMultiListings || hasMultiOutlets)) {
      systemGroupedEntries.push(g);
    }
  });

  // Only count manually-added standalone items if their system anchor is actually visible in current view
  const visibleSystemAnchorIds = new Set(
    systemGroupedEntries.flatMap(g => g.outlet_items.map(it => it.id))
  );
  const visibleManuallyAddedIds = new Set(
    Object.entries(systemGroupManualAdditions)
      .filter(([anchorId]) => visibleSystemAnchorIds.has(parseInt(anchorId)))
      .flatMap(([, ids]) => ids)
  );
  const visibleAddedCount = [...visibleManuallyAddedIds].filter(id => remainingItems.some(m => m.id === id)).length;

  const hasSystem = systemGroupedEntries.length > 0;
  const hasManual = groupsWithItems.length > 0;

  // Menu Satuan = items not in Grup Buatan Sistem and not in Grup Buatan Sendiri
  const ungroupedItems = remainingItems.filter(it => !visibleSystemAnchorIds.has(it.id) && !visibleManuallyAddedIds.has(it.id));
  const flatUngroupedListings = getFlatMenuListings(ungroupedItems);

  let finalHtml = '';

  // ─── SECTION 1: Grup Auto ───────────────────────────────────
  const sistCollapsed = menuSectionSistemCollapsed;
  const sistCount = systemGroupedEntries.length + visibleAddedCount;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('sistem')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-diagram-3-fill" style="color:#6366F1; font-size:13px;"></i>
              <span class="menu-section-title">Grup Auto</span>
              <span class="tab-count-badge">${sistCount} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${sistCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!sistCollapsed && hasSystem ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${systemGroupedEntries.map(g => renderAllOutletsGroupCardHtml(g)).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 2: Grup Manual ──────────────────────────────────
  const manCollapsed = menuSectionManualCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('manual')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-collection-fill" style="color:#16A34A; font-size:13px;"></i>
              <span class="menu-section-title">Grup Manual</span>
              <span class="tab-count-badge">${groupsWithItems.length} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${manCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!manCollapsed && hasManual ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${groupsWithItems.map(({ group, items }) => renderManualGroupCardHtml(group, items, false)).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 3: Menu Satuan ──────────────────────────────────────────────
  const ungCollapsed = menuSectionUngroupedCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('ungrouped')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-grid-fill" style="color:#64748B; font-size:13px;"></i>
              <span class="menu-section-title">Menu Satuan</span>
              <span class="tab-count-badge">${flatUngroupedListings.length}</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${ungCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!ungCollapsed ? `<div class="menu-section-body">` : ''}
      `;

  if (!ungCollapsed) {
    if (flatUngroupedListings.length > 0) {
      finalHtml += `
            <div class="standalone-menus-wrapper mb-2">
              ${flatUngroupedListings.map(({ item, listing }) => renderFlatMenuListingCardHtml(item, listing)).join('')}
            </div>
          `;
    } else {
      finalHtml += `<div class="text-center py-4 text-muted" style="font-size:13px; font-style:italic;">Semua menu sudah masuk grup</div>`;
    }
    finalHtml += `</div>`;
  }

  finalHtml += `</div>`;

  container.innerHTML = finalHtml;
}


function handleGroupedMenuToggle(groupKey, isChecked, menuName, switchElement) {
  const targetStatus = isChecked ? 'ON' : 'OFF';
  directGroupAllOutletsToggle(groupKey, targetStatus);
}

function openTurnOffPromptForGroup(groupKey, menuName, onCancel = null) {
  directGroupAllOutletsToggle(groupKey, 'OFF');
}

async function directGroupAllOutletsToggle(groupKey, status) {
  const items = menuList.filter(m => m.name.trim() === groupKey);
  const targetPlat = activePlatformFilter || 'all';
  for (const it of items) {
    await directPlatformToggle(it.id, targetPlat, status, null, 1, true);
  }
  await fetchData();
  const groupName = items.length > 0 ? items[0].name : 'Grup Menu';
  showToast(`Seluruh menu "${groupName}" di semua outlet berhasil diubah menjadi ${status}.`, 'success');
}

let pendingGroupOffCallback = null;

function handleManualGroupMasterToggle(groupId, isChecked) {
  const grp = menuGroups.find(g => g.id === groupId);
  let targetStatus = isChecked ? 'ON' : 'OFF';
  if (grp) {
    // Mixed/Partial state → always turn ALL ON
    if (grp.group_status === 'mixed') {
      targetStatus = 'ON';
    } else {
      const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
      const sourceItems = isSpecificPlatform ? menuList : ((allOutletsMenuList && allOutletsMenuList.length > 0) ? allOutletsMenuList : menuList);
      const items = getManualGroupMatchedItems(grp, sourceItems);
      if (getManualGroupAggregateStatus(items, isSpecificPlatform, false) === 'PARTIAL') {
        targetStatus = 'ON';
      }
    }
  }
  toggleWholeManualGroup(groupId, targetStatus);
}

function openTurnOffPromptForManualGroup(groupId, groupName, onCancel = null) {
  toggleWholeManualGroup(groupId, 'OFF');
}

function getManualGroupAggregateStatus(items, isSpecificPlatform, isModifier = false) {
  if (!items || items.length === 0) return 'OFF';
  if (isSpecificPlatform) {
    const platformStatuses = items
      .map(it => (it.listings || []).find(x => x.platform === activePlatformFilter))
      .filter(Boolean)
      .map(l => l.status);
    if (platformStatuses.length === 0) return 'OFF';
    const allOn = platformStatuses.every(s => s === 'ON');
    const allOff = platformStatuses.every(s => s === 'OFF');
    return allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
  }
  const allStatuses = [];
  const additionsMap = isModifier ? systemModifierGroupManualAdditions : systemGroupManualAdditions;
  const sourcePool = isModifier
    ? getFlattenedModifierOptions((allOutletsModifierList && allOutletsModifierList.length > 0) ? allOutletsModifierList : modifierList)
    : ((allOutletsMenuList && allOutletsMenuList.length > 0) ? allOutletsMenuList : menuList);
  items.forEach(it => {
    allStatuses.push(isModifier ? getOptionEffectiveStatus(it) : (it.aggregate_status || 'OFF'));
    const subIds = additionsMap[String(it.id)] || [];
    subIds.forEach(subId => {
      const sub = sourcePool.find(x => x.id === subId);
      if (sub) {
        allStatuses.push(isModifier ? getOptionEffectiveStatus(sub) : (sub.aggregate_status || 'OFF'));
      }
    });
  });
  const allOn = allStatuses.length > 0 && allStatuses.every(s => s === 'ON');
  const allOff = allStatuses.length > 0 && allStatuses.every(s => s === 'OFF');
  return allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
}

/**
 * Match all items in sourceList belonging to a manual group by ID or (outlet + exact name),
 * without overwriting valid member IDs from other outlets.
 */
function getManualGroupMatchedItems(grp, sourceList) {
  const members = grp.members || [];
  const memberMenuIds = new Set(members.map(m => m.menu_id));
  const sourceIds = new Set((sourceList || []).map(it => it.id));

  return (sourceList || []).filter(it => {
    if (memberMenuIds.has(it.id)) {
      it._membership_type = (members.find(m => m.menu_id === it.id) || {}).membership_type || 'manual';
      return true;
    }
    const itName = (it.name || '').toLowerCase().trim();
    if (!itName) return false;
    return members.some(mem => {
      const memName = (mem.original_name || mem.name || '').toLowerCase().trim();
      if (memName !== itName) return false;
      const sameOutlet = !mem.outlet_id || mem.outlet_id === it.outlet_id;
      if (sameOutlet && ((mem.outlet_id && mem.outlet_id === it.outlet_id && mem.menu_id !== it.id) || !sourceIds.has(mem.menu_id))) {
        mem.menu_id = it.id;
      }
      if (sameOutlet) it._membership_type = mem.membership_type || 'manual';
      return sameOutlet;
    });
  });
}

async function toggleWholeManualGroup(groupId, status, reason = null) {
  const grp = menuGroups.find(g => g.id === groupId);
  if (!grp) return;

  const sourceItems = (allOutletsMenuList && allOutletsMenuList.length > 0) ? allOutletsMenuList : menuList;
  const matchedItems = getManualGroupMatchedItems(grp, sourceItems);
  const targetIdSet = new Set(matchedItems.map(it => it.id));
  (grp.members || []).forEach(m => {
    if (m.menu_id) targetIdSet.add(m.menu_id);
  });

  // Also include any sub-items manually joined into member system groups (Menu Tergabung)
  [...targetIdSet].forEach(mId => {
    const joinedSubIds = systemGroupManualAdditions[String(mId)] || [];
    joinedSubIds.forEach(subId => targetIdSet.add(subId));
  });

  const targetPlatform = (activePlatformFilter && activePlatformFilter !== 'all') ? activePlatformFilter : 'all';
  const targetIds = (targetPlatform !== 'all')
    ? [...targetIdSet].filter(mId => {
        const it = sourceItems.find(x => x.id === mId);
        return !it || (it.listings || []).some(l => l.platform === targetPlatform);
      })
    : [...targetIdSet];

  // Optimistic local state update so UI responds immediately
  [menuList, allOutletsMenuList].forEach(list => {
    (list || []).forEach(it => {
      if (targetIdSet.has(it.id)) {
        if (targetPlatform === 'all') {
          if (it.listings) it.listings.forEach(l => { l.status = status; });
          it.aggregate_status = status;
        } else {
          if (it.listings) {
            const l = it.listings.find(x => x.platform === targetPlatform);
            if (l) l.status = status;
            const allOn = it.listings.every(x => x.status === 'ON');
            const allOff = it.listings.every(x => x.status === 'OFF');
            it.aggregate_status = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
          }
        }
      }
    });
  });
  renderContent();

  // Execute toggles sequentially/in-order so SQLite never hits concurrent write contention
  const failedIds = [];
  for (const mId of targetIds) {
    const ok = await directPlatformToggle(mId, targetPlatform, status, reason, 1, true);
    if (!ok) failedIds.push(mId);
  }
  if (failedIds.length > 0) {
    for (const mId of failedIds) {
      await directPlatformToggle(mId, targetPlatform, status, reason, 1, true);
    }
  }
  await fetchData();
  showToast(`Seluruh (${targetIds.length}) menu dalam grup "${grp.name}" berhasil ${status === 'ON' ? 'dinyalakan' : 'dimatikan'}!`, 'success');
}

function toggleCurrentManagingGroupStatus(status) {
  if (currentManagingGroupId) {
    toggleWholeManualGroup(currentManagingGroupId, status);
  }
}

function openTurnOffPromptForCurrentManagingGroup() {
  if (currentManagingGroupId) {
    if (bsManageGroupModal) bsManageGroupModal.hide();
    toggleCurrentManagingGroupStatus('OFF');
  }
}

function getOfdBadgeHtml(item, currentListing) {
  if (!item) return '';

  const expandTarget = item.expandKey ? `'${item.expandKey}'` : (item.id || '');
  const clickAttr = expandTarget ? `onclick="event.stopPropagation(); toggleRowExpand(${expandTarget})"` : '';

  if (currentListing) {
    const platFamily = getPlatformFamilyName(currentListing.platform);
    const p = (currentListing.platform || '').toLowerCase();
    let pType = 'multi';
    if (p.startsWith('go')) pType = 'gofood';
    else if (p.startsWith('grab')) pType = 'grab';
    else if (p.startsWith('shopee')) pType = 'shopee';
    const listingName = currentListing.platform_name || currentListing.platform;
    return `<span class="ofd-badge ofd-${pType}" ${clickAttr} title="OFD: ${platFamily} (Listing: ${listingName})"><span class="ofd-dot"></span><span>${platFamily}</span></span>`;
  }

  const listings = item.listings || [];
  if (listings.length === 1) {
    const l = listings[0];
    const platFamily = getPlatformFamilyName(l.platform);
    const p = (l.platform || '').toLowerCase();
    let pType = 'multi';
    if (p.startsWith('go')) pType = 'gofood';
    else if (p.startsWith('grab')) pType = 'grab';
    else if (p.startsWith('shopee')) pType = 'shopee';
    const listingName = l.platform_name || l.platform;
    return `<span class="ofd-badge ofd-${pType}" ${clickAttr} title="OFD: ${platFamily} (Listing: ${listingName})"><span class="ofd-dot"></span><span>${platFamily}</span></span>`;
  } else if (listings.length > 1) {
    const families = [];
    listings.forEach(l => {
      const f = getPlatformFamilyName(l.platform);
      if (f && !families.includes(f)) families.push(f);
    });

    let label = '';
    let pType = 'multi';
    if (families.length === 1) {
      label = families[0];
      pType = families[0].toLowerCase() === 'go' ? 'gofood' : families[0].toLowerCase();
    } else if (families.length > 1) {
      label = families.join('/');
    } else {
      label = 'OFD';
    }
    return `<span class="ofd-badge ofd-${pType}" ${clickAttr} title="${listings.length} Aplikator OFD: ${listings.map(l => l.platform_name || l.platform).join(', ')}"><span class="ofd-dot"></span><span>${label}</span></span>`;
  }

  return `<span class="ofd-badge ofd-multi" ${clickAttr} title="OFD"><span class="ofd-dot"></span><span>OFD</span></span>`;
}

function getFlatMenuListings(sourceMenus) {
  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const result = [];
  (sourceMenus || []).forEach(item => {
    const listings = item.listings || [];
    listings.forEach(l => {
      if (isSpecificPlatform && l.platform !== activePlatformFilter) return;
      if ((activeStatusFilter === 'ON' || activeStatusFilter === 'OFF') && l.status !== activeStatusFilter) return;
      result.push({ item, listing: l });
    });
  });
  result.sort((a, b) => {
    const ordA = getPlatformSortOrder(a.listing.platform);
    const ordB = getPlatformSortOrder(b.listing.platform);
    if (ordA !== ordB) return ordA - ordB;
    const platCmp = (a.listing.platform || '').localeCompare(b.listing.platform || '', 'id', { numeric: true, sensitivity: 'base' });
    if (platCmp !== 0) return platCmp;
    const nameA = (a.listing.custom_name || a.item.name || '').trim();
    const nameB = (b.listing.custom_name || b.item.name || '').trim();
    return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' });
  });
  return result;
}

function formatPriceHtml(price, fakePrice, opts = {}) {
  const { prefix = 'Rp ', small = false } = opts;
  const realStr = `${prefix}${Number(price).toLocaleString('id-ID')}`;
  if (fakePrice && fakePrice > price) {
    const fakeStr = `${prefix}${Number(fakePrice).toLocaleString('id-ID')}`;
    const sStyle = small ? 'font-size:10px;' : '';
    return `<s style="color:#94a3b8;${sStyle}">${fakeStr}</s> ${realStr}`;
  }
  return realStr;
}

function renderFlatMenuListingCardHtml(item, l) {
  const itemGroup = getGroupByMenuItem(item.id, selectedOutletId);
  const isSelected = selectedMenuIds.includes(item.id);
  const platName = l.platform_name || getPlatformDisplayName(l.platform);
  const lStatus = l.status || 'OFF';
  const lPrice = (l.price !== null && l.price !== undefined) ? l.price : (item.price_online || 0);
  const menuDisplayName = l.custom_name || getPlatformMenuName(item, l.platform) || item.name;
  const brandLine = selectedOutletId === 0
    ? `<div>${getOutletDisplayName(item) || item.outlet_name}</div>`
    : '';
  return `
        <div class="item-card ${lStatus === 'OFF' ? 'is-off' : ''} ${isSelected ? 'border-danger' : ''}" style="padding: 12px 16px;">
          <div class="d-flex align-items-center justify-content-between gap-3">
            <div class="channel-brand-badge">
              ${groupingMode ? `
                <input type="checkbox" class="form-check-input item-select-checkbox me-1"
                  ${isSelected ? 'checked' : ''}
                  onchange="toggleItemSelect(${item.id}, this.checked)">
              ` : ''}
              ${getPlatformLogoHtml(l.platform)}
              <div>
                <div class="channel-brand-title fw-bold text-dark d-flex align-items-center flex-wrap gap-2" style="font-size: 13.5px;">
                  <span>${menuDisplayName}</span>
                  ${itemGroup ? `
                    <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(itemGroup.name)}">
                      <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${itemGroup.name}</strong>
                    </span>
                  ` : ''}
                </div>
                <div class="channel-sub-meta text-muted" style="font-size: 12px; line-height: 1.4;">
                  ${brandLine}
                  <div>${platName}</div>
                  <div>${formatPriceHtml(lPrice, l.fake_price)}</div>
                </div>
              </div>
            </div>
            <div class="channel-row-actions">
              <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                <i class="bi bi-box-arrow-up-right"></i>
              </button>
              <label class="modern-toggle-switch" title="Ubah status ${escapeAttr(platName)} ${escapeAttr(menuDisplayName)}">
                <input type="checkbox" ${lStatus === 'ON' ? 'checked' : ''}
                  onchange="handleChannelToggleSwitch(${item.id}, '${l.platform}', this.checked, '${escapeAttr(item.name)}')">
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>
      `;
}

function renderSingleItemCardHtml(item, isInsideGroup = false, parentGroupId = null, isInsideSystemGroup = false, isManualInSystemGroup = false, anchorMenuId = null, subItems = []) {
  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';

  // Auto-load subItems if anchor has manual additions in system group and subItems wasn't provided
  if ((!subItems || subItems.length === 0) && systemGroupManualAdditions[String(item.id)]) {
    const manualAddedIds = systemGroupManualAdditions[String(item.id)] || [];
    subItems = menuList.filter(m => manualAddedIds.includes(m.id));
  }

  // Calculate total channels including joined outside menus
  const subChannelsCount = (subItems || []).reduce((acc, sub) => acc + (sub.listings && sub.listings.length > 0 ? sub.listings.length : 1), 0);
  const totalSaluranCount = (item.listings ? item.listings.length : 0) + subChannelsCount;

  const hasOffListing = (item.listings || []).some(l => l.status === 'OFF') || (subItems || []).some(s => (s.listings || []).some(l => l.status === 'OFF') || s.aggregate_status === 'OFF');
  const isExpanded = !!expandedMap[item.id] || (activeStatusFilter === 'OFF' && hasOffListing);
  const isSelected = selectedMenuIds.includes(item.id);
  const itemGroup = isInsideGroup ? null : getGroupByMenuItem(item.id, selectedOutletId);

  const currentListing = isSpecificPlatform
    ? (item.listings || []).find(l => l.platform === activePlatformFilter)
    : null;

  const platformLabel = (currentListing && currentListing.platform_name) ? currentListing.platform_name : getPlatformDisplayName(activePlatformFilter);

  // Direct compact card for standalone single-listing items (Menu Satuan) or single-platform filter
  if (!isInsideGroup && !isInsideSystemGroup && ((totalSaluranCount === 1 && item.listings && item.listings.length === 1) || (isSpecificPlatform && currentListing))) {
    const l = (isSpecificPlatform && currentListing) ? currentListing : item.listings[0];
    const platName = l.platform_name || getPlatformDisplayName(l.platform);
    const lStatus = l.status || 'OFF';
    const lPrice = l.price || item.price_online || 0;
    const menuDisplayName = l.custom_name || getPlatformMenuName(item, l.platform) || item.name;
    return `
          <div class="item-card ${lStatus === 'OFF' ? 'is-off' : ''} ${isSelected ? 'border-danger' : ''}" style="padding: 12px 16px;">
            <div class="d-flex align-items-center justify-content-between gap-3">
              <div class="channel-brand-badge">
                ${groupingMode ? `
                  <input type="checkbox" class="form-check-input item-select-checkbox me-1"
                    ${isSelected ? 'checked' : ''}
                    onchange="toggleItemSelect(${item.id}, this.checked)">
                ` : ''}
                ${getPlatformLogoHtml(l.platform)}
                <div>
                  <div class="channel-brand-title fw-bold text-dark d-flex align-items-center flex-wrap gap-2" style="font-size: 13.5px;">
                    <span>${menuDisplayName}</span>
                    ${!isInsideGroup && !isInsideSystemGroup && itemGroup ? `
                      <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(itemGroup.name)}">
                        <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${itemGroup.name}</strong>
                      </span>
                    ` : ''}
                  </div>
                  <div class="channel-sub-meta text-muted" style="font-size: 12px; line-height: 1.4;">
                    <div>${platName}</div>
                    <div>${formatPriceHtml(lPrice, l.fake_price)}</div>
                  </div>
                </div>
              </div>
              <div class="channel-row-actions">
                <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                  <i class="bi bi-box-arrow-up-right"></i>
                </button>
                <label class="modern-toggle-switch" title="Ubah status ${escapeAttr(platName)} ${escapeAttr(menuDisplayName)}">
                  <input type="checkbox" id="switch-menu-${item.id}" ${lStatus === 'ON' ? 'checked' : ''}
                    onchange="handleChannelToggleSwitch(${item.id}, '${l.platform}', this.checked, '${escapeAttr(item.name)}')">
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>
        `;
  }

  let cardStatus = item.aggregate_status;
  if (isSpecificPlatform && currentListing) {
    cardStatus = currentListing.status;
  } else if (subItems && subItems.length > 0) {
    let allStatuses = [...(item.listings || []).map(l => l.status)];
    subItems.forEach(s => {
      if (s.listings && s.listings.length > 0) {
        allStatuses.push(...s.listings.map(l => l.status));
      } else {
        allStatuses.push(s.aggregate_status || 'OFF');
      }
    });
    const allOn = allStatuses.length > 0 && allStatuses.every(s => s === 'ON');
    const allOff = allStatuses.length > 0 && allStatuses.every(s => s === 'OFF');
    cardStatus = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
  }

  const isOn = cardStatus === 'ON';
  const isOff = cardStatus === 'OFF';
  const isPartial = !isSpecificPlatform && cardStatus === 'PARTIAL';

  let singlePriceDisplay = '';

  if (isSpecificPlatform && currentListing) {
    const p = currentListing.price || item.price_online || 0;
    const fp = currentListing.fake_price;
    singlePriceDisplay = fp && fp > p
      ? `<s style="color:#94a3b8;font-size:10px;"><span class="rp-prefix">Rp</span>${Number(fp).toLocaleString('id-ID')}</s> <span class="rp-prefix">Rp</span>${Number(p).toLocaleString('id-ID')}`
      : `<span class="rp-prefix">Rp</span>${Number(p).toLocaleString('id-ID')}`;
  } else {
    const itemListingPrices = (item.listings || []).map(l => l.price).filter(p => p > 0);
    (subItems || []).forEach(s => {
      if (s.listings && s.listings.length > 0) {
        s.listings.forEach(sl => { if (sl.price > 0) itemListingPrices.push(sl.price); });
      } else if (s.price_online > 0) {
        itemListingPrices.push(s.price_online);
      }
    });
    const minItemPrice = itemListingPrices.length ? Math.min(...itemListingPrices) : (item.price_online || 0);
    const maxItemPrice = itemListingPrices.length ? Math.max(...itemListingPrices) : (item.price_online || 0);

    if (minItemPrice === maxItemPrice) {
      singlePriceDisplay = `<span class="rp-prefix">Rp</span>${Number(minItemPrice).toLocaleString('id-ID')}`;
    } else {
      singlePriceDisplay = `<span class="rp-prefix">Rp</span>${Number(minItemPrice).toLocaleString('id-ID')} - <span class="rp-prefix">Rp</span>${Number(maxItemPrice).toLocaleString('id-ID')}`;
    }
  }

  const platformItemName = isSpecificPlatform ? getPlatformMenuName(item, activePlatformFilter) : '';

  return `
        <div class="item-card ${isOff ? 'is-off' : ''} ${isSelected ? 'border-danger' : ''}">
          <div class="item-top-row">
            <div class="d-flex align-items-start gap-2 flex-grow-1">
              ${groupingMode ? `
                <div class="pt-1">
                  <input type="checkbox" class="form-check-input item-select-checkbox" 
                    ${isSelected ? 'checked' : ''} 
                    onchange="toggleItemSelect(${item.id}, this.checked)">
                </div>
              ` : ''}

              <div class="item-info-col">
                <div class="item-name-heading d-flex align-items-center flex-wrap gap-2">
                  <span>${isSpecificPlatform && platformItemName ? platformItemName : item.name}</span>
                  ${isInsideGroup && item._membership_type ? (() => {
                    const mt = item._membership_type;
                    const bg = mt === 'auto' ? '#EEF2FF' : '#F0FDF4';
                    const color = mt === 'auto' ? '#4F46E5' : '#16A34A';
                    const label = mt === 'auto' ? 'Auto' : 'Manual';
                    return `<span class="badge px-2 py-0.5" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${bg}; color:${color};">${label}</span>`;
                  })() : (isInsideSystemGroup ? (() => {
                    const isHybridSys = subItems && subItems.length > 0;
                    const bg = isHybridSys ? '#FFF7ED' : '#EEF2FF';
                    const color = isHybridSys ? '#EA580C' : '#4F46E5';
                    const label = isHybridSys ? 'Hybrid' : 'Auto';
                    return `<span class="badge px-2 py-0.5" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${bg}; color:${color};">${label}</span>`;
                  })() : (!isInsideGroup && !isInsideSystemGroup && itemGroup ? `
                    <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(itemGroup.name)}">
                      <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${itemGroup.name}</strong>
                    </span>
                  ` : (systemExcludedMenuIds.includes(item.id) ? `
                    <span class="badge bg-light text-secondary border fw-medium" style="font-size: 10px; border-radius: 5px;" title="Menu ini telah dipisahkan dari Grup Sistem">
                      <i class="bi bi-person-fill text-muted me-1"></i>Mandiri (Lepas dari Grup Sistem)
                    </span>
                  ` : '')))}
                </div>
                <div class="item-meta-outlet text-muted mt-1" style="font-size: 12px; font-weight: 500;">
                  <i class="bi bi-geo-alt-fill text-danger me-1"></i>${item.full_outlet_name || getOutletDisplayName(item) || item.outlet_name}${!isInsideGroup && !isInsideSystemGroup && item.listings && item.listings.length === 1 ? ` &bull; OFD: <strong>${getPlatformOfdBrand(item.listings[0].platform)}</strong> &bull; Listing: <strong>${item.listings[0].platform_name || item.listings[0].platform}</strong>` : (isSpecificPlatform ? ` &bull; OFD: <strong>${getPlatformOfdBrand(activePlatformFilter)}</strong> &bull; Listing: <strong>${platformLabel}</strong>` : '')}
                </div>
              </div>
            </div>

            <div class="item-actions-col">
              <div class="price-box">
                ${singlePriceDisplay}
              </div>

              <!-- Modern ON/OFF Toggle Switch -->
              <label class="modern-toggle-switch" title="Ubah status ${isSpecificPlatform ? escapeAttr(platformLabel) : 'ON/OFF'} ${escapeAttr(item.name)}">
                <input type="checkbox" id="switch-menu-${item.id}" ${isOn || isPartial ? 'checked' : ''} 
                  onchange="${isSpecificPlatform
      ? `handleChannelToggleSwitch(${item.id}, '${activePlatformFilter}', this.checked)`
      : `handleMainToggleSwitch(${item.id}, this.checked)`}">
                <span class="toggle-slider ${isPartial ? 'is-partial' : ''}"></span>
              </label>
            </div>
          </div>

          <!-- Drawer Trigger -->
          ${!isSpecificPlatform ? `
            <div class="channel-expand-trigger" onclick="toggleRowExpand(${item.id})">
              <i class="bi bi-sliders"></i>
              <span>${isExpanded ? 'Tutup Detail' : 'Lihat Detail'}</span>
              <i class="bi ${isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}" style="font-size: 11px;"></i>
            </div>

            <!-- Expandable Platform Box -->
            ${isExpanded ? `
              <div class="channels-subcard-box">
                <div class="channels-subcard-header d-flex justify-content-end align-items-center flex-wrap gap-2">
                  <div class="channel-quick-actions d-flex align-items-center gap-1 flex-wrap">
                    ${isInsideGroup && parentGroupId ? `
                      <button type="button" class="btn btn-sm btn-light border text-primary fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openGroupDetailModal(${parentGroupId})" title="Edit nama &amp; anggota grup ini">
                        <i class="bi bi-pencil-square"></i>
                        <span>Edit Grup</span>
                      </button>
                      <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupModal(${parentGroupId})" title="Tambah menu satuan ke grup ini">
                        <i class="bi bi-plus-circle"></i>
                        <span>Tambah Menu</span>
                      </button>
                      <button type="button" class="btn btn-sm btn-light border text-danger fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="removeMenuItemFromGroupDirect(${parentGroupId}, ${item.id})" title="Keluarkan ${escapeAttr(item.name)} dari Grup Manual">
                        <i class="bi bi-scissors text-danger"></i>
                        <span>Pisahkan dari Grup</span>
                      </button>
                    ` : (isInsideSystemGroup ? `
                      <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupFromSystem(${item.id}, '${escapeJsAttr(item.name)}')" title="Tambah menu satuan ke Grup Sistem ini">
                        <i class="bi bi-plus-circle"></i>
                        <span>Tambah Menu</span>
                      </button>
                      ${isManualInSystemGroup && anchorMenuId !== null ? `
                        <button type="button" class="btn btn-sm btn-light border text-danger fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="removeMenuFromSystemGroupManual(${anchorMenuId}, ${item.id})" title="Keluarkan dari grup ini">
                          <i class="bi bi-box-arrow-left text-danger"></i>
                          <span>Keluarkan</span>
                        </button>
                      ` : ''}
                    ` : `
                      <button type="button" class="btn btn-sm btn-light border text-primary fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openQuickGroupModal(${item.id})" title="Tambah ${escapeAttr(item.name)} ke grup menu manual">
                        <i class="bi bi-plus-circle"></i>
                        <span>Tambah ke Grup</span>
                      </button>
                    `)}
                  </div>
                </div>

                <div class="border rounded-3 p-2 mb-2 bg-white">
                  ${(item.listings || []).map(l => {
          const platName = l.platform_name || getPlatformDisplayName(l.platform);
          const platFamily = getPlatformFamilyName(l.platform);
          const platColor = l.platform_color || (l.platform.startsWith('go') ? 'var(--primary-red)' : (l.platform.startsWith('grab') ? 'var(--green-main)' : 'var(--orange-main)'));
          const lStatus = l.status || 'OFF';
          const lPrice = l.price || item.price_online || 0;
          const menuDisplayName = l.custom_name || getPlatformMenuName(item, l.platform) || item.name;

          return `
                    <div class="channel-sub-row">
                      <div class="channel-brand-badge">
                        ${getPlatformLogoHtml(l.platform)}
                        <div>
                          <div class="channel-brand-title fw-bold text-dark">${menuDisplayName}</div>
                          <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                            <div>${platName}</div>
                            <div>${formatPriceHtml(lPrice, l.fake_price, { small: true })}</div>
                          </div>
                        </div>
                      </div>
                      <div class="channel-row-actions">
                        <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                          <i class="bi bi-box-arrow-up-right"></i>
                        </button>
                        <label class="modern-toggle-switch">
                          <input type="checkbox" id="switch-channel-${item.id}-${l.platform}" ${lStatus === 'ON' ? 'checked' : ''}
                            onchange="handleChannelToggleSwitch(${item.id}, '${l.platform}', this.checked)">
                          <span class="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  `;
        }).join('')}
                </div>
                ${subItems.length > 0 ? `
                  <div style="border-top: 1px dashed #dee2e6; margin: 8px 0 4px; padding-top: 8px;">
                    <div class="text-muted" style="font-size: 11.5px; font-weight: 600; padding: 0 4px 6px; letter-spacing: 0.2px;">
                      <i class="bi bi-link-45deg me-1"></i>Menu Tergabung
                    </div>
                    ${subItems.map(sub => {
          const subStatus = sub.aggregate_status || 'OFF';
          const subPrice = sub.price_online || 0;
          const subListings = sub.listings || [];
          let logoHtml = `<div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-grid-fill"></i></div>`;
          let metaHtml = '';
          let openOfdBtnHtml = '';

          if (subListings.length === 1) {
            const l = subListings[0];
            logoHtml = getPlatformLogoHtml(l.platform);
            const platName = l.platform_name || getPlatformDisplayName(l.platform);
            const lPrice = l.price || subPrice;
            metaHtml = `<div>${platName}</div><div>${formatPriceHtml(lPrice, l.fake_price, { small: true })}</div>`;
            openOfdBtnHtml = `
                          <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                            <i class="bi bi-box-arrow-up-right"></i>
                          </button>
                        `;
          } else if (subListings.length > 1) {
            const uniquePlatforms = [...new Set(subListings.map(l => l.platform))];
            logoHtml = getPlatformLogoHtml(uniquePlatforms[0]);
            const ofdBrands = [...new Set(subListings.map(l => getPlatformOfdBrand(l.platform)))].join(', ');
            metaHtml = `<div>${ofdBrands}</div><div>Rp ${Number(subPrice).toLocaleString('id-ID')}</div>`;
          } else {
            metaHtml = `<div>Rp ${Number(subPrice).toLocaleString('id-ID')}</div>`;
          }

          return `
                        <div class="channel-sub-row">
                          <div class="channel-brand-badge">
                            ${logoHtml}
                            <div>
                              <div class="channel-brand-title fw-bold text-dark">${sub.name}</div>
                              <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                                ${metaHtml}
                              </div>
                            </div>
                          </div>
                          <div class="channel-row-actions">
                            ${openOfdBtnHtml}
                            <button type="button" class="btn btn-sm btn-light border btn-buka-ofd text-danger" onclick="removeMenuFromSystemGroupManual(${item.id}, ${sub.id})" title="Keluarkan dari grup ini">
                              <i class="bi bi-scissors"></i>
                            </button>
                            <label class="modern-toggle-switch">
                              <input type="checkbox" id="switch-sub-${item.id}-${sub.id}" ${subStatus === 'ON' ? 'checked' : ''}
                                onchange="handleMainToggleSwitch(${sub.id}, this.checked)">
                              <span class="toggle-slider"></span>
                            </label>
                          </div>
                        </div>
                      `;
        }).join('')}
                  </div>
                ` : ''}
              </div>
            ` : ''}
          ` : ''}
        </div>
      `;
}

function renderMenuCards(container) {
  updateActiveGroupsBadge();
  updateSelectionToolbar();
  const toolbar = document.getElementById('groupActionToolbar');

  // Keep grouping action toolbar visible in all menu views (including 'Semua Outlet')
  if (toolbar) {
    toolbar.classList.remove('d-none');
    toolbar.classList.add('d-flex');
  }

  if (selectedOutletId === 0) {
    return renderGroupedAllOutletsMenuCards(container);
  }

  if (menuList.length === 0) {
    container.innerHTML = `
          <div class="text-center py-5 bg-white rounded-3 border">
            <i class="bi bi-search text-muted fs-4"></i>
            <div class="fw-bold mt-2" style="font-size: 13px;">Tidak ada menu ditemukan</div>
            <div class="text-muted small">Coba ubah kata kunci atau filter status.</div>
          </div>
        `;
    return;
  }

  // Find relevant manual groups for current outlet (when 1 outlet is selected, exclude 'Semua Outlet' groups)
  const relevantGroups = menuGroups.filter(g => selectedOutletId === 0 ? true : g.outlet_id === selectedOutletId);

  const groupedMenuIds = new Set();
  const groupsWithItems = [];

  relevantGroups.forEach(grp => {
    const itemsInGroup = getManualGroupMatchedItems(grp, menuList);

    // Tampilkan grup jika memiliki setidaknya 1 menu anggota yang aktif di menuList
    if (itemsInGroup.length >= 1) {
      itemsInGroup.forEach(it => groupedMenuIds.add(it.id));
      groupsWithItems.push({
        group: grp,
        items: itemsInGroup
      });
    }
  });

  // Find remaining items not in manual groups
  const remainingItems = menuList.filter(it => !groupedMenuIds.has(it.id));

  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const platformLabel = getPlatformDisplayName(activePlatformFilter);

  // System group: auto-grouped (multiple listings, same name)
  const autoSystemGrouped = !isSpecificPlatform ? remainingItems.filter(it => it.listings && it.listings.length > 1 && !systemExcludedMenuIds.includes(it.id)) : [];
  const systemGroupedItems = autoSystemGrouped;

  const visibleAnchorIds = new Set(systemGroupedItems.map(it => it.id));
  const allManuallyAddedIds = new Set(
    Object.entries(systemGroupManualAdditions)
      .filter(([anchorId]) => visibleAnchorIds.has(parseInt(anchorId)))
      .flatMap(([, ids]) => ids)
      .filter(id => remainingItems.some(m => m.id === id))
  );

  // Semua Menu tab includes all individual flat listings in current view
  const flatMenuListings = getFlatMenuListings(menuList);

  // 1. KELOMPOK MENU (SISTEM & MANUAL)
  const hasSystem = systemGroupedItems.length > 0;
  const hasManual = groupsWithItems.length > 0;

  // Compute ungrouped items (not in system AND not in manual groups)
  const systemGroupedIds = new Set(systemGroupedItems.map(it => it.id));
  allManuallyAddedIds.forEach(id => systemGroupedIds.add(id));
  const ungroupedItems = menuList.filter(it => !groupedMenuIds.has(it.id) && !systemGroupedIds.has(it.id));
  const flatUngroupedListings = getFlatMenuListings(ungroupedItems);

  let finalHtml = '';

  // ─── SECTION 1: Grup Auto ───────────────────────────────────────────
  const sistCollapsed = menuSectionSistemCollapsed;
  const sistCount = systemGroupedItems.length + allManuallyAddedIds.size;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('sistem')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-diagram-3-fill" style="color:#6366F1; font-size:13px;"></i>
              <span class="menu-section-title">Grup Auto</span>
              <span class="tab-count-badge">${sistCount} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${sistCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!sistCollapsed && hasSystem ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${systemGroupedItems.map(it => {
        const addedIds = systemGroupManualAdditions[String(it.id)] || [];
        const addedItems = menuList.filter(m => addedIds.includes(m.id));
        return renderSingleItemCardHtml(it, false, null, true, false, null, addedItems);
      }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 2: Grup Manual ───────────────────────────────────────────
  const manCollapsed = menuSectionManualCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('manual')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-collection-fill" style="color:#16A34A; font-size:13px;"></i>
              <span class="menu-section-title">Grup Manual</span>
              <span class="tab-count-badge">${groupsWithItems.length} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${manCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!manCollapsed && hasManual ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${groupsWithItems.map(({ group, items }) => renderManualGroupCardHtml(group, items, false)).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 3: Menu Belum Masuk Grup ────────────────────────────────────
  const ungCollapsed = menuSectionUngroupedCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('ungrouped')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-grid-fill" style="color:#64748B; font-size:13px;"></i>
              <span class="menu-section-title">Menu Satuan</span>
              <span class="tab-count-badge">${flatUngroupedListings.length}</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${ungCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!ungCollapsed ? `<div class="menu-section-body">` : ''}
      `;

  if (!ungCollapsed) {
    if (flatUngroupedListings.length > 0) {
      finalHtml += `
            <div class="standalone-menus-wrapper mb-2">
              ${flatUngroupedListings.map(({ item, listing }) => renderFlatMenuListingCardHtml(item, listing)).join('')}
            </div>
          `;
    } else {
      finalHtml += `<div class="text-center py-4 text-muted" style="font-size:13px; font-style:italic;">Semua menu sudah masuk grup</div>`;
    }
    finalHtml += `</div>`; // close .menu-section-body
  }

  finalHtml += `</div>`; // close .menu-section-block

  container.innerHTML = finalHtml;
}

function getModPlatformBadgeHtml(badge, type, customTitle = '') {
  if (!badge) return '';
  let cls = 'ofd-multi';
  const b = (badge || '').toLowerCase();
  const t = (type || '').toLowerCase();
  if (t === 'gofood' || (b.startsWith('go') && !b.includes('grab') && !b.includes('shopee'))) cls = 'ofd-gofood';
  else if (t === 'grabfood' || t === 'grab' || (b.startsWith('grab') && !b.includes('shopee') && !b.includes('go'))) cls = 'ofd-grab';
  else if (t === 'shopeefood' || t === 'shopee' || (b.startsWith('shopee') && !b.includes('grab') && !b.includes('go'))) cls = 'ofd-shopee';
  const titleAttr = customTitle ? `title="${customTitle}"` : `title="Aplikator: ${badge}"`;
  return `<span class="ofd-badge ${cls}" style="font-size: 10px; padding: 2px 7px;" ${titleAttr}><span class="ofd-dot"></span><span>${badge}</span></span>`;
}

function getModGroupOfdBadgeHtml(group, isSpecificPlatform, activePlatformFilter, platformLabel) {
  if (!group) return '';
  const clickAttr = `onclick="event.stopPropagation(); toggleModGroupExpand(${group.id})"`;

  if (isSpecificPlatform) {
    let pType = 'multi';
    const p = (activePlatformFilter || '').toLowerCase();
    if (p.startsWith('go')) pType = 'gofood';
    else if (p.startsWith('grab')) pType = 'grab';
    else if (p.startsWith('shopee')) pType = 'shopee';
    return `<span class="ofd-badge ofd-${pType}" ${clickAttr} title="Aplikator: ${platformLabel}"><span class="ofd-dot"></span><span>${platformLabel}</span></span>`;
  }

  const badgeText = group.platform_badge || 'Multi-Aplikator';
  let pType = 'multi';
  const b = badgeText.toLowerCase();
  const t = (group.platform_badge_type || '').toLowerCase();
  if (t === 'gofood' || (b.startsWith('go') && !b.includes('grab') && !b.includes('shopee'))) pType = 'gofood';
  else if (t === 'grabfood' || t === 'grab' || (b.startsWith('grab') && !b.includes('shopee') && !b.includes('go'))) pType = 'grab';
  else if (t === 'shopeefood' || t === 'shopee' || (b.startsWith('shopee') && !b.includes('grab') && !b.includes('go'))) pType = 'shopee';
  else pType = 'multi';

  return `<span class="ofd-badge ofd-${pType}" ${clickAttr} title="Aplikator OFD: ${badgeText}"><span class="ofd-dot"></span><span>${badgeText}</span></span>`;
}

function getModOptionOfdBadgeHtml(opt, isSpecificPlatform, activePlatformFilter, platformLabel) {
  if (!opt) return '';

  if (isSpecificPlatform) {
    let pType = 'multi';
    const p = (activePlatformFilter || '').toLowerCase();
    if (p.startsWith('go')) pType = 'gofood';
    else if (p.startsWith('grab')) pType = 'grab';
    else if (p.startsWith('shopee')) pType = 'shopee';
    return `<span class="ofd-badge ofd-${pType}" style="font-size: 10px; padding: 2px 7px;" title="Aplikator: ${platformLabel}"><span class="ofd-dot"></span><span>${platformLabel}</span></span>`;
  }

  const badgeText = opt.platform_badge || 'Multi-Aplikator';
  let pType = 'multi';
  const b = badgeText.toLowerCase();
  const t = (opt.platform_badge_type || '').toLowerCase();
  if (t === 'gofood' || (b.startsWith('go') && !b.includes('grab') && !b.includes('shopee'))) pType = 'gofood';
  else if (t === 'grabfood' || t === 'grab' || (b.startsWith('grab') && !b.includes('shopee') && !b.includes('go'))) pType = 'grab';
  else if (t === 'shopeefood' || t === 'shopee' || (b.startsWith('shopee') && !b.includes('grab') && !b.includes('go'))) pType = 'shopee';
  else pType = 'multi';

  return `<span class="ofd-badge ofd-${pType}" style="font-size: 10px; padding: 2px 7px;" title="Aplikator OFD: ${badgeText}"><span class="ofd-dot"></span><span>${badgeText}</span></span>`;
}

function getFlatModifierListings(sourceOpts) {
  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const result = [];
  (sourceOpts || []).forEach(opt => {
    const listings = opt.listings || [];
    listings.forEach(l => {
      if (isSpecificPlatform && l.platform !== activePlatformFilter) return;
      if ((activeStatusFilter === 'ON' || activeStatusFilter === 'OFF') && l.status !== activeStatusFilter) return;
      result.push({ opt, listing: l });
    });
  });
  result.sort((a, b) => {
    const ordA = getPlatformSortOrder(a.listing.platform);
    const ordB = getPlatformSortOrder(b.listing.platform);
    if (ordA !== ordB) return ordA - ordB;
    const platCmp = (a.listing.platform || '').localeCompare(b.listing.platform || '', 'id', { numeric: true, sensitivity: 'base' });
    if (platCmp !== 0) return platCmp;
    const nameA = (a.listing.custom_name || a.opt.name || '').trim();
    const nameB = (b.listing.custom_name || b.opt.name || '').trim();
    return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' });
  });
  return result;
}

function renderFlatModifierListingCardHtml(opt, l) {
  const optGroup = variationGroups.find(g => (selectedOutletId === 0 || g.outlet_id === selectedOutletId) && getManualGroupMatchedItems(g, [opt]).length > 0);
  const platName = l.platform_name || getPlatformDisplayName(l.platform);
  const lStatus = l.status || 'OFF';
  const lPrice = (l.price !== null && l.price !== undefined) ? l.price : (opt.price || 0);
  const optionDisplayName = l.custom_name || opt.name;
  const brandLine = selectedOutletId === 0 && opt.outlet_name ? `<div>${opt.outlet_name}</div>` : '';
  const groupLine = opt.parent_group_name ? `<div>${opt.parent_group_name}</div>` : '';
  return `
        <div class="item-card ${lStatus === 'OFF' ? 'is-off' : ''}" style="padding: 12px 16px;">
          <div class="d-flex align-items-center justify-content-between gap-3">
            <div class="channel-brand-badge">
              ${getPlatformLogoHtml(l.platform)}
              <div>
                <div class="channel-brand-title fw-bold text-dark d-flex align-items-center flex-wrap gap-2" style="font-size: 13.5px;">
                  <span>${optionDisplayName}</span>
                  ${optGroup ? `
                    <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(optGroup.name)}">
                      <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${optGroup.name}</strong>
                    </span>
                  ` : ''}
                </div>
                <div class="channel-sub-meta text-muted" style="font-size: 12px; line-height: 1.4;">
                  ${brandLine}
                  ${groupLine}
                  <div>${platName}</div>
                  <div>${formatPriceHtml(lPrice, l.fake_price)}</div>
                </div>
              </div>
            </div>
            <div class="channel-row-actions">
              <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                <i class="bi bi-box-arrow-up-right"></i>
              </button>
              <label class="modern-toggle-switch" title="Ubah status ${escapeAttr(platName)} ${escapeAttr(optionDisplayName)}">
                <input type="checkbox" ${lStatus === 'ON' ? 'checked' : ''}
                  onchange="handleModifierOptionChannelToggle(${opt.id}, '${l.platform}', this.checked)">
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>
      `;
}

function renderSingleModifierOptionCardHtml(opt, group, isInsideGroup = false, parentGroupId = null, isInsideSystemGroup = false, subItems = []) {
  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const platformLabel = getPlatformDisplayName(activePlatformFilter);
  const isExpanded = !!expandedModOptionMap[opt.id];
  const optListings = opt.listings || [];
  const optGroup = (!isInsideGroup && !isInsideSystemGroup)
    ? variationGroups.find(g => (selectedOutletId === 0 || g.outlet_id === selectedOutletId) && getManualGroupMatchedItems(g, [opt]).length > 0)
    : null;

  if ((!subItems || subItems.length === 0) && systemModifierGroupManualAdditions[String(opt.id)]) {
    const allFlat = getFlattenedModifierOptions();
    const manualAddedIds = systemModifierGroupManualAdditions[String(opt.id)] || [];
    subItems = allFlat.filter(o => manualAddedIds.includes(o.id));
  }

  const curListing = isSpecificPlatform
    ? optListings.find(l => l.platform === activePlatformFilter)
    : null;

  // Direct compact card for standalone single-listing variations (Variasi Satuan) or single-platform filter
  if (!isInsideGroup && !isInsideSystemGroup && ((!isSpecificPlatform && optListings.length === 1 && (!subItems || subItems.length === 0)) || (isSpecificPlatform && curListing))) {
    const l = (isSpecificPlatform && curListing) ? curListing : optListings[0];
    const platName = l.platform_name || getPlatformDisplayName(l.platform);
    const lStatus = l.status || 'OFF';
    const lPrice = (l.price !== null && l.price !== undefined) ? l.price : (opt.price || 0);
    const optionDisplayName = l.custom_name || opt.name;
    return `
          <div class="item-card ${lStatus === 'OFF' ? 'is-off' : ''}" style="padding: 12px 16px;">
            <div class="d-flex align-items-center justify-content-between gap-3">
              <div class="channel-brand-badge">
                ${getPlatformLogoHtml(l.platform)}
                <div>
                  <div class="channel-brand-title fw-bold text-dark d-flex align-items-center flex-wrap gap-2" style="font-size: 13.5px;">
                    <span>${optionDisplayName}</span>
                    ${optGroup ? `
                      <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(optGroup.name)}">
                        <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${optGroup.name}</strong>
                      </span>
                    ` : ''}
                  </div>
                  <div class="channel-sub-meta text-muted" style="font-size: 12px; line-height: 1.4;">
                    <div>${platName}</div>
                    <div>${formatPriceHtml(lPrice, l.fake_price)}</div>
                  </div>
                </div>
              </div>
              <div class="channel-row-actions">
                <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                  <i class="bi bi-box-arrow-up-right"></i>
                </button>
                <label class="modern-toggle-switch" title="Ubah status ${escapeAttr(platName)} ${escapeAttr(optionDisplayName)}">
                  <input type="checkbox" id="switch-opt-${opt.id}" ${lStatus === 'ON' ? 'checked' : ''}
                    onchange="handleModifierOptionChannelToggle(${opt.id}, '${l.platform}', this.checked)">
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>
        `;
  }

  const cardStatus = curListing ? curListing.status : (opt.aggregate_status || getOptionEffectiveStatus(opt) || 'ON');
  const isOn = cardStatus === 'ON';
  const isOff = cardStatus === 'OFF';
  const isPartial = !isSpecificPlatform && cardStatus === 'PARTIAL';

  // Price calculation
  let priceDisplay = '';
  if (isSpecificPlatform && curListing) {
    const p = (curListing.price !== null && curListing.price !== undefined) ? curListing.price : (opt.price || 0);
    const fp = curListing.fake_price;
    priceDisplay = fp && fp > p
      ? `<s style="color:#94a3b8;font-size:10px;"><span class="rp-prefix">Rp</span>${Number(fp).toLocaleString('id-ID')}</s> <span class="rp-prefix">Rp</span>${Number(p).toLocaleString('id-ID')}`
      : `<span class="rp-prefix">Rp</span>${Number(p).toLocaleString('id-ID')}`;
  } else {
    const listingPrices = optListings.map(l => (l.price !== null && l.price !== undefined) ? l.price : opt.price).filter(p => p !== undefined && p !== null);
    const minPrice = listingPrices.length ? Math.min(...listingPrices) : (opt.price || 0);
    const maxPrice = listingPrices.length ? Math.max(...listingPrices) : (opt.price || 0);

    if (minPrice === maxPrice) {
      priceDisplay = `<span class="rp-prefix">Rp</span>${Number(minPrice).toLocaleString('id-ID')}`;
    } else {
      priceDisplay = `<span class="rp-prefix">Rp</span>${Number(minPrice).toLocaleString('id-ID')} - <span class="rp-prefix">Rp</span>${Number(maxPrice).toLocaleString('id-ID')}`;
    }
  }

  const displayName = (curListing && curListing.custom_name) ? curListing.custom_name : opt.name;

  // Exclusive OFD badge only if option belongs exclusively to 1 platform family
  let exclusiveBadgeHtml = '';
  if (!isSpecificPlatform && optListings.length > 0) {
    const families = [...new Set(optListings.map(l => getPlatformFamilyName(l.platform)))];
    if (families.length === 1) {
      const p = (optListings[0].platform || '').toLowerCase();
      let pType = 'multi';
      if (p.startsWith('go')) pType = 'gofood';
      else if (p.startsWith('grab')) pType = 'grab';
      else if (p.startsWith('shopee')) pType = 'shopee';
      const platLabel = families[0];
      exclusiveBadgeHtml = `<span class="ofd-badge ofd-${pType}" title="Aplikator OFD: ${platLabel}"><span class="ofd-dot"></span><span>${platLabel}</span></span>`;
    }
  }

  const subChannelsCount = (subItems || []).reduce((acc, sub) => acc + (sub.listings && sub.listings.length > 0 ? sub.listings.length : 1), 0);
  const totalAplikatorCount = optListings.length + subChannelsCount;

  return `
        <div class="item-card ${isOff ? 'is-off' : ''}">
          <div class="item-top-row">
            <div class="item-info-col">
              <div class="item-name-heading d-flex align-items-center flex-wrap gap-2">
                <span>${displayName}</span>
                ${isInsideSystemGroup ? (() => {
                  const isHybridSys = subItems && subItems.length > 0;
                  const bg = isHybridSys ? '#FFF7ED' : '#EEF2FF';
                  const color = isHybridSys ? '#EA580C' : '#4F46E5';
                  const label = isHybridSys ? 'Hybrid' : 'Auto';
                  return `<span class="badge px-2 py-0.5" style="font-size: 10px; font-weight: 700; border-radius: 5px; background:${bg}; color:${color};">${label}</span>`;
                })() : (optGroup ? `
                  <span class="group-pill-badge" style="cursor: default;" title="Grup Manual: ${escapeAttr(optGroup.name)}">
                    <i class="bi bi-collection-fill me-1"></i> Grup: <strong>${optGroup.name}</strong>
                  </span>
                ` : '')}
                ${isSpecificPlatform && displayName !== opt.name ? `
                  <span class="badge bg-light text-muted border" style="font-size: 10px; padding: 1px 5px;">
                    Katalog: ${opt.name}
                  </span>
                ` : ''}
              </div>
              <div class="item-meta-outlet text-muted mt-1" style="font-size: 12px; font-weight: 500;">
                <i class="bi bi-geo-alt-fill text-danger me-1"></i>${group.outlet_name || 'Outlet'}${group.name ? ` &bull; ${group.name}` : ''}${!isSpecificPlatform && optListings.length === 1 ? ` &bull; OFD: <strong>${getPlatformOfdBrand(optListings[0].platform)}</strong> &bull; Listing: <strong>${optListings[0].platform_name || optListings[0].platform}</strong>` : (isSpecificPlatform ? ` &bull; OFD: <strong>${getPlatformOfdBrand(activePlatformFilter)}</strong> &bull; Listing: <strong>${platformLabel}</strong>` : '')}
              </div>
            </div>

            <div class="item-actions-col">
              <div class="price-box">
                ${priceDisplay}
              </div>

              <!-- Modern ON/OFF Toggle Switch -->
              <label class="modern-toggle-switch" title="Ubah status ${displayName}">
                <input type="checkbox" id="switch-opt-${opt.id}" ${isOn || isPartial ? 'checked' : ''}
                  onchange="handleModifierOptionToggleSwitch(${opt.id}, '${activePlatformFilter}', this.checked)">
                <span class="toggle-slider ${isPartial ? 'is-partial' : ''}"></span>
              </label>
            </div>
          </div>

          <!-- Drawer Trigger -->
          ${!isSpecificPlatform ? `
            <div class="channel-expand-trigger" onclick="toggleModOptionExpand(${opt.id})">
              <i class="bi bi-sliders"></i>
              <span>${isExpanded ? 'Tutup Detail' : 'Lihat Detail'}</span>
              <i class="bi ${isExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}" style="font-size: 11px;"></i>
            </div>

            <!-- Expandable Platform Box -->
            ${isExpanded ? `
              <div class="channels-subcard-box">
                <div class="channels-subcard-header d-flex justify-content-end align-items-center flex-wrap gap-2">
                  <div class="channel-quick-actions d-flex align-items-center gap-1 flex-wrap">
                    ${isInsideGroup && parentGroupId ? `
                      <button type="button" class="btn btn-sm btn-light border text-primary fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openGroupDetailModal(${parentGroupId})" title="Edit nama &amp; anggota grup ini">
                        <i class="bi bi-pencil-square"></i>
                        <span>Edit Grup</span>
                      </button>
                      <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupModal(${parentGroupId})" title="Tambah variasi satuan ke grup ini">
                        <i class="bi bi-plus-circle"></i>
                        <span>Tambah Variasi</span>
                      </button>
                      <button type="button" class="btn btn-sm btn-light border text-danger fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="removeMenuItemFromGroupDirect(${parentGroupId}, ${opt.id}, '${escapeJsAttr(opt.name)}')" title="Keluarkan ${escapeAttr(opt.name)} dari Grup Manual">
                        <i class="bi bi-scissors text-danger"></i>
                        <span>Pisahkan dari Grup</span>
                      </button>
                    ` : (isInsideSystemGroup ? `
                      <button type="button" class="btn btn-sm btn-success fw-semibold d-inline-flex align-items-center gap-1" style="font-size: 11px; border-radius: 6px;" onclick="openAddMenuToGroupFromSystem(${opt.id}, '${escapeJsAttr(opt.name)}')" title="Tambah variasi satuan ke Grup Sistem ini">
                        <i class="bi bi-plus-circle"></i>
                        <span>Tambah Variasi</span>
                      </button>
                    ` : '')}
                  </div>
                </div>

                <div class="border rounded-3 p-2 mb-2 bg-white">
                  ${optListings.map(l => {
          const platName = l.platform_name || getPlatformDisplayName(l.platform);
          const lStatus = l.status || 'OFF';
          const lPrice = (l.price !== null && l.price !== undefined) ? l.price : (opt.price || 0);
          const optionDisplayName = l.custom_name || opt.name;

          return `
                    <div class="channel-sub-row">
                      <div class="channel-brand-badge">
                        ${getPlatformLogoHtml(l.platform)}
                        <div>
                          <div class="channel-brand-title fw-bold text-dark">${optionDisplayName}</div>
                          <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                            <div>${platName}</div>
                            <div>${formatPriceHtml(lPrice, l.fake_price, { small: true })}</div>
                          </div>
                        </div>
                      </div>
                      <div class="channel-row-actions">
                        <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                          <i class="bi bi-box-arrow-up-right"></i>
                        </button>
                        <label class="modern-toggle-switch">
                          <input type="checkbox" id="switch-opt-chan-${opt.id}-${l.platform}" ${lStatus === 'ON' ? 'checked' : ''}
                            onchange="handleModifierOptionChannelToggle(${opt.id}, '${l.platform}', this.checked)">
                          <span class="toggle-slider"></span>
                        </label>
                      </div>
                    </div>
                  `;
        }).join('')}
                </div>
                ${(subItems || []).length > 0 ? `
                  <div style="border-top: 1px dashed #dee2e6; margin: 8px 0 4px; padding-top: 8px;">
                    <div class="text-muted" style="font-size: 11.5px; font-weight: 600; padding: 0 4px 6px; letter-spacing: 0.2px;">
                      <i class="bi bi-link-45deg me-1"></i>Variasi Tergabung
                    </div>
                    ${subItems.map(sub => {
          const subStatus = getOptionEffectiveStatus(sub) || 'OFF';
          const subListings = sub.listings || [];
          const subPrice = (subListings.length > 0 && subListings[0].price !== undefined) ? subListings[0].price : (sub.price || 0);
          let logoHtml = `<div class="ofd-logo-badge ofd-logo-other" style="background:#6c757d; color:white; font-size:10px; display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:50%; flex-shrink:0;"><i class="bi bi-layers-fill"></i></div>`;
          let platLine = '';
          let openOfdBtnHtml = '';

          if (subListings.length === 1) {
            const l = subListings[0];
            logoHtml = getPlatformLogoHtml(l.platform);
            const platName = l.platform_name || getPlatformDisplayName(l.platform);
            platLine = platName;
            openOfdBtnHtml = `
                          <button type="button" class="btn btn-sm btn-light border btn-buka-ofd" onclick="openExternalOfd('${l.platform}', event)" title="Buka aplikasi/portal ${platName}">
                            <i class="bi bi-box-arrow-up-right"></i>
                          </button>
                        `;
          } else if (subListings.length > 1) {
            logoHtml = getPlatformLogoHtml(subListings[0].platform);
            platLine = `${subListings.length} aplikator`;
          }

          return `
                        <div class="channel-sub-row">
                          <div class="channel-brand-badge">
                            ${logoHtml}
                            <div>
                              <div class="channel-brand-title fw-bold text-dark">${sub.name}</div>
                              <div class="channel-sub-meta text-muted" style="font-size: 11.5px; line-height: 1.35;">
                                ${platLine ? `<div>${platLine}</div>` : ''}
                                <div>Rp ${Number(subPrice).toLocaleString('id-ID')}</div>
                              </div>
                            </div>
                          </div>
                          <div class="channel-row-actions">
                            ${openOfdBtnHtml}
                            <button type="button" class="btn btn-sm btn-light border btn-buka-ofd text-danger" onclick="removeMenuFromSystemGroupManual(${opt.id}, ${sub.id}, '${escapeJsAttr(sub.name)}')" title="Keluarkan dari grup ini">
                              <i class="bi bi-scissors"></i>
                            </button>
                            <label class="modern-toggle-switch">
                              <input type="checkbox" id="switch-sub-mod-${opt.id}-${sub.id}" ${subStatus === 'ON' || subStatus === 'PARTIAL' ? 'checked' : ''}
                                onchange="handleModifierOptionToggleSwitch(${sub.id}, 'all', this.checked)">
                              <span class="toggle-slider"></span>
                            </label>
                          </div>
                        </div>
                      `;
        }).join('')}
                  </div>
                ` : ''}
              </div>
            ` : ''}
          ` : ''}
        </div>
      `;
}

function switchModifierListTab(tabName) {
  activeModifierListTab = tabName;
  localStorage.setItem('foodmaster_modifier_list_tab', tabName);
  renderContent();
}

function toggleSystemModGroupExpand() {
  isSystemModGroupExpanded = !isSystemModGroupExpanded;
  renderContent();
}

function toggleManualModGroupExpand(groupId) {
  expandedManualModGroupMap[groupId] = !expandedManualModGroupMap[groupId];
  renderContent();
}

async function handleManualModGroupMasterToggle(groupId, isChecked) {
  const group = variationGroups.find(g => g.id === groupId);
  if (!group) return;

  const sourceModList = (allOutletsModifierList && allOutletsModifierList.length > 0) ? allOutletsModifierList : modifierList;
  const allFlat = getFlattenedModifierOptions(sourceModList);
  const matchedOpts = getManualGroupMatchedItems(group, allFlat);
  const optionIdSet = new Set(matchedOpts.map(o => o.id));
  (group.members || []).forEach(m => {
    if (m.menu_id) optionIdSet.add(m.menu_id);
  });

  // Also include any sub-options manually joined into member system groups (Variasi Tergabung)
  [...optionIdSet].forEach(optId => {
    const joinedSubIds = systemModifierGroupManualAdditions[String(optId)] || [];
    joinedSubIds.forEach(subId => optionIdSet.add(subId));
  });

  const targetPlatform = (activePlatformFilter && activePlatformFilter !== 'all') ? activePlatformFilter : 'all';
  const optionIds = (targetPlatform !== 'all')
    ? [...optionIdSet].filter(optId => {
        const o = allFlat.find(x => x.id === optId);
        return !o || (o.listings || []).some(l => l.platform === targetPlatform);
      })
    : [...optionIdSet];
  const newStatus = isChecked ? 'ON' : 'OFF';

  const applyLocalStatus = (list) => {
    (list || []).forEach(grp => {
      (grp.options || []).forEach(opt => {
        if (optionIdSet.has(opt.id)) {
          if (targetPlatform === 'all') {
            opt.status = newStatus;
            opt.aggregate_status = newStatus;
            (opt.listings || []).forEach(l => { l.status = newStatus; });
          } else {
            const listings = opt.listings || [];
            const l = listings.find(x => x.platform === targetPlatform);
            if (l) l.status = newStatus;
            if (listings.length > 0) {
              const allOn = listings.every(x => x.status === 'ON');
              const allOff = listings.every(x => x.status === 'OFF');
              opt.status = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
              opt.aggregate_status = opt.status;
            } else {
              opt.status = newStatus;
              opt.aggregate_status = newStatus;
            }
          }
        }
      });
    });
  };
  applyLocalStatus(modifierList);
  applyLocalStatus(allOutletsModifierList);

  group.members.forEach(m => {
    if (targetPlatform === 'all') {
      m.status = newStatus;
      (m.listings || []).forEach(l => { l.status = newStatus; });
    } else {
      const l = (m.listings || []).find(x => x.platform === targetPlatform);
      if (l) l.status = newStatus;
    }
  });
  updateKpiCards();
  renderPlatformPills(lastOverviewData, menuList);
  renderQuickOutletButtons();
  renderContent();

  // Execute toggles sequentially so SQLite never hits concurrent write contention
  const failedIds = [];
  for (const optId of optionIds) {
    try {
      const res = await fetch(`/api/modifiers/options/${optId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, platform: targetPlatform })
      });
      if (!res.ok) failedIds.push(optId);
    } catch (e) {
      failedIds.push(optId);
    }
  }
  if (failedIds.length > 0) {
    for (const optId of failedIds) {
      await fetch(`/api/modifiers/options/${optId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, platform: targetPlatform })
      }).catch(() => { });
    }
  }
  await fetchData();
  showToast(`Seluruh variasi di grup "${group.name}" diubah menjadi ${newStatus}.`, 'success');
}

function renderModifierCards(container) {
  if (!modifierList || modifierList.length === 0) {
    container.innerHTML = '<div class="text-center py-5 bg-white rounded-3 border">Tidak ada variasi yang cocok.</div>';
    return;
  }

  const isSpecificPlatform = activePlatformFilter && activePlatformFilter !== 'all';
  const platformLabel = getPlatformDisplayName(activePlatformFilter);

  let allOpts = getFlattenedModifierOptions();
  if (activeStatusFilter === 'ON') {
    allOpts = allOpts.filter(o => {
      const listings = o.listings || [];
      if (isSpecificPlatform) {
        const l = listings.find(x => x.platform === activePlatformFilter);
        return l ? l.status === 'ON' : false;
      }
      return listings.length > 0 ? listings.some(l => l.status === 'ON') : getOptionEffectiveStatus(o) === 'ON';
    });
  } else if (activeStatusFilter === 'OFF') {
    allOpts = allOpts.filter(o => {
      const listings = o.listings || [];
      if (isSpecificPlatform) {
        const l = listings.find(x => x.platform === activePlatformFilter);
        return l ? l.status === 'OFF' : false;
      }
      return listings.length > 0 ? listings.some(l => l.status === 'OFF') : getOptionEffectiveStatus(o) === 'OFF';
    });
  }

  if (allOpts.length === 0) {
    if (activeStatusFilter === 'OFF') {
      container.innerHTML = `
            <div class="text-center py-5 bg-white rounded-4 border p-4 shadow-sm mb-4">
              <i class="bi bi-check-circle-fill text-success" style="font-size: 38px;"></i>
              <div class="fw-bold text-dark fs-6 mt-2">Semua Variasi Sedang Aktif (Nyala)</div>
              <div class="text-muted small mt-1">Tidak ada variasi yang sedang nonaktif (mati) pada outlet ini.</div>
              <button type="button" class="btn btn-sm btn-outline-secondary mt-3 rounded-pill px-3 fw-semibold" onclick="filterByStatusSummary('ALL')">
                <i class="bi bi-arrow-clockwise me-1"></i> Tampilkan Semua Variasi
              </button>
            </div>
          `;
      return;
    } else if (activeStatusFilter === 'ON') {
      container.innerHTML = `
            <div class="text-center py-5 bg-white rounded-4 border p-4 shadow-sm mb-4">
              <i class="bi bi-exclamation-circle text-muted" style="font-size: 38px;"></i>
              <div class="fw-bold text-dark fs-6 mt-2">Tidak Ada Variasi Aktif</div>
              <div class="text-muted small mt-1">Semua variasi pada outlet ini sedang nonaktif (mati).</div>
              <button type="button" class="btn btn-sm btn-outline-secondary mt-3 rounded-pill px-3 fw-semibold" onclick="filterByStatusSummary('ALL')">
                <i class="bi bi-arrow-clockwise me-1"></i> Tampilkan Semua Variasi
              </button>
            </div>
          `;
      return;
    }
    container.innerHTML = '<div class="text-center py-5 bg-white rounded-3 border">Tidak ada variasi yang ditemukan.</div>';
    return;
  }

  // 1. Match Manual Modifier Groups (when 1 outlet is selected, exclude 'Semua Outlet' groups)
  const relevantGroups = variationGroups.filter(g => selectedOutletId === 0 ? true : g.outlet_id === selectedOutletId);
  const groupedOptIds = new Set();
  const groupsWithOpts = [];

  relevantGroups.forEach(grp => {
    const optsInGroup = getManualGroupMatchedItems(grp, allOpts);

    if (optsInGroup.length >= 1) {
      optsInGroup.forEach(o => groupedOptIds.add(o.id));
      groupsWithOpts.push({ group: grp, items: optsInGroup });
    }
  });

  // 2. Remaining options not in manual groups
  const remainingOpts = allOpts.filter(o => !groupedOptIds.has(o.id));
  const systemGroupedOpts = !isSpecificPlatform
    ? remainingOpts.filter(o => o.listings && o.listings.length > 1 && !systemModifierExcludedOptionIds.includes(o.id))
    : [];
  const visibleModAnchorIds = new Set(systemGroupedOpts.map(o => o.id));
  const allManuallyAddedIds = new Set(
    Object.entries(systemModifierGroupManualAdditions)
      .filter(([anchorId]) => visibleModAnchorIds.has(parseInt(anchorId)))
      .flatMap(([, ids]) => ids)
      .filter(id => remainingOpts.some(o => o.id === id))
  );
  const systemGroupedIds = new Set(systemGroupedOpts.map(o => o.id));
  allManuallyAddedIds.forEach(id => systemGroupedIds.add(id));
  const ungroupedOpts = allOpts.filter(o => !groupedOptIds.has(o.id) && !systemGroupedIds.has(o.id));
  const flatUngroupedModListings = getFlatModifierListings(ungroupedOpts);

  const hasSystem = systemGroupedOpts.length > 0;
  const hasManual = groupsWithOpts.length > 0;

  let finalHtml = '';

  // ─── SECTION 1: Grup Auto ───────────────────────────────────
  const sistCollapsed = menuSectionSistemCollapsed;
  const sistCount = systemGroupedOpts.length + allManuallyAddedIds.size;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('sistem')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-diagram-3-fill" style="color:#6366F1; font-size:13px;"></i>
              <span class="menu-section-title">Grup Auto</span>
              <span class="tab-count-badge">${sistCount} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${sistCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!sistCollapsed && hasSystem ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${systemGroupedOpts.map(opt => {
        const addedIds = systemModifierGroupManualAdditions[String(opt.id)] || [];
        const addedItems = allOpts.filter(o => addedIds.includes(o.id));
        return renderSingleModifierOptionCardHtml(opt, { id: opt.parent_group_id, name: opt.parent_group_name, outlet_id: opt.outlet_id, outlet_name: opt.outlet_name }, false, null, true, addedItems);
      }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 2: Grup Manual ──────────────────────────────────
  const manCollapsed = menuSectionManualCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('manual')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-collection-fill" style="color:#16A34A; font-size:13px;"></i>
              <span class="menu-section-title">Grup Manual</span>
              <span class="tab-count-badge">${groupsWithOpts.length} Grup</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${manCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!manCollapsed && hasManual ? `
            <div class="menu-section-body">
              <div class="standalone-menus-wrapper mb-2">
                ${groupsWithOpts.map(({ group, items }) => renderManualGroupCardHtml(group, items, true)).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

  finalHtml += `<div class="menu-section-divider"></div>`;

  // ─── SECTION 3: Variasi Satuan ───────────────────────────────────────────
  const ungCollapsed = menuSectionUngroupedCollapsed;
  finalHtml += `
        <div class="menu-section-block">
          <div class="menu-section-row" onclick="toggleMenuSection('ungrouped')">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-grid-fill" style="color:#64748B; font-size:13px;"></i>
              <span class="menu-section-title">Variasi Satuan</span>
              <span class="tab-count-badge">${flatUngroupedModListings.length}</span>
            </div>
            <i class="bi bi-chevron-down menu-section-chevron ${ungCollapsed ? 'is-collapsed' : ''}"></i>
          </div>
          ${!ungCollapsed ? `<div class="menu-section-body">` : ''}
      `;

  if (!ungCollapsed) {
    if (flatUngroupedModListings.length > 0) {
      finalHtml += `
            <div class="standalone-menus-wrapper mb-2">
              ${flatUngroupedModListings.map(({ opt, listing }) => renderFlatModifierListingCardHtml(opt, listing)).join('')}
            </div>
          `;
    } else {
      finalHtml += `<div class="text-center py-4 text-muted" style="font-size:13px; font-style:italic;">Semua variasi sudah masuk grup</div>`;
    }
    finalHtml += `</div>`;
  }

  finalHtml += `</div>`;

  container.innerHTML = finalHtml;
}

function toggleModGroupExpand(id) {
  const current = expandedModGroupMap[id] !== undefined ? !!expandedModGroupMap[id] : true;
  expandedModGroupMap[id] = !current;
  renderContent();
}

function toggleModOptionExpand(optId) {
  expandedModOptionMap[optId] = !expandedModOptionMap[optId];
  renderContent();
}

function toggleSystemGroupExpand() {
  isSystemGroupExpanded = !isSystemGroupExpanded;
  renderContent();
}

function toggleManualGroupExpand(id) {
  const isSpecific = activePlatformFilter && activePlatformFilter !== 'all';
  const defaultExp = isSpecific;
  const currentExp = expandedManualGroupMap[id] !== undefined ? !!expandedManualGroupMap[id] : defaultExp;
  expandedManualGroupMap[id] = !currentExp;
  renderContent();
}

function toggleAllManualGroups() {
  const ctxGroups = getActiveGroupingContext().getGroups();
  const anyClosed = ctxGroups.some(g => !expandedManualGroupMap[g.id]);
  ctxGroups.forEach(g => {
    expandedManualGroupMap[g.id] = anyClosed;
  });
  renderContent();
}

async function directModGroupToggle(groupId, status) {
  const group = modifierList.find(g => g.id === groupId);
  if (!group) return;
  for (const opt of group.options) {
    const curOptStatus = (activePlatformFilter && activePlatformFilter !== 'all')
      ? (opt.platform_status || opt.status)
      : (opt.aggregate_status || opt.status);
    if (curOptStatus !== status) {
      await toggleModifierOption(opt.id, status, activePlatformFilter, true, true);
    }
  }
  await fetchData();
  showToast(`Grup modifier "${group.name}" berhasil diubah menjadi ${status}.`, 'success');
}

function handleModifierGroupToggleSwitch(groupId, isChecked, groupName) {
  directModGroupToggle(groupId, isChecked ? 'ON' : 'OFF');
}

function handleModifierToggleSwitch(optionId, isChecked) {
  const targetStatus = isChecked ? 'ON' : 'OFF';
  toggleModifierOption(optionId, targetStatus, activePlatformFilter);
}

function handleModifierOptionToggleSwitch(optionId, platform, isChecked) {
  const targetStatus = isChecked ? 'ON' : 'OFF';
  toggleModifierOption(optionId, targetStatus, platform || 'all');
}

function handleModifierOptionChannelToggle(optionId, platform, isChecked) {
  const targetStatus = isChecked ? 'ON' : 'OFF';
  toggleModifierOption(optionId, targetStatus, platform);
}

// Toggle Switch Handlers
let onCancelCallback = null;

function handleMainToggleSwitch(menuId, isChecked, menuName) {
  const item = menuList.find(m => m.id === menuId);
  let targetStatus = isChecked ? 'ON' : 'OFF';
  // If menu is partial (some channels OFF), clicking the switch activates all channels to ON
  if (item && item.aggregate_status === 'PARTIAL') {
    targetStatus = 'ON';
  }

  // Optimistic update on local data model
  if (item && item.listings) {
    item.listings.forEach(l => l.status = targetStatus);
    item.aggregate_status = targetStatus;
  }

  // Optimistic UI updates
  const mainCb = document.getElementById(`switch-menu-${menuId}`);
  if (mainCb) {
    mainCb.checked = (targetStatus === 'ON');
    const slider = mainCb.parentElement?.querySelector('.toggle-slider');
    if (slider) slider.classList.remove('is-partial');
  }

  // Also update any manually joined sub-items in system group
  const joinedSubIds = systemGroupManualAdditions[String(menuId)] || [];
  joinedSubIds.forEach(subId => {
    const sub = menuList.find(m => m.id === subId);
    if (sub) {
      if (sub.listings) sub.listings.forEach(l => l.status = targetStatus);
      sub.aggregate_status = targetStatus;
    }
    const subCb = document.getElementById(`switch-sub-${menuId}-${subId}`);
    if (subCb) {
      subCb.checked = (targetStatus === 'ON');
    }
    directPlatformToggle(subId, 'all', targetStatus, null, 1, true);
  });

  // Also if this menuId itself is joined into an anchor, update anchor's state
  Object.entries(systemGroupManualAdditions).forEach(([anchorId, subs]) => {
    if (subs.includes(menuId)) {
      const anchorItem = menuList.find(m => m.id === Number(anchorId));
      if (anchorItem) {
        const anchorSubs = menuList.filter(m => subs.includes(m.id));
        let allStatuses = [...(anchorItem.listings || []).map(l => l.status)];
        anchorSubs.forEach(s => {
          if (s.listings && s.listings.length > 0) {
            allStatuses.push(...s.listings.map(l => l.status));
          } else {
            allStatuses.push(s.aggregate_status || 'OFF');
          }
        });
        const allOn = allStatuses.length > 0 && allStatuses.every(s => s === 'ON');
        const allOff = allStatuses.length > 0 && allStatuses.every(s => s === 'OFF');
        anchorItem.aggregate_status = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');

        const anchorCb = document.getElementById(`switch-menu-${anchorId}`);
        if (anchorCb) {
          anchorCb.checked = (anchorItem.aggregate_status === 'ON' || anchorItem.aggregate_status === 'PARTIAL');
          const slider = anchorCb.parentElement?.querySelector('.toggle-slider');
          if (slider) {
            if (anchorItem.aggregate_status === 'PARTIAL') slider.classList.add('is-partial');
            else slider.classList.remove('is-partial');
          }
        }
      }
    }
  });

  directPlatformToggle(menuId, 'all', targetStatus).then(ok => {
    if (!ok) {
      if (mainCb) mainCb.checked = !isChecked;
      fetchData();
    }
  });
}

function handleChannelToggleSwitch(menuId, platform, isChecked, menuName) {
  const targetStatus = isChecked ? 'ON' : 'OFF';

  // Optimistic update on local data model
  const item = menuList.find(m => m.id === menuId);
  if (item && item.listings) {
    const l = item.listings.find(x => x.platform === platform);
    if (l) l.status = targetStatus;
    const allOn = item.listings.every(x => x.status === 'ON');
    const allOff = item.listings.every(x => x.status === 'OFF');
    item.aggregate_status = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');

    // Optimistic update of main switch on card
    const mainCb = document.getElementById(`switch-menu-${menuId}`);
    if (mainCb) {
      mainCb.checked = (item.aggregate_status === 'ON' || item.aggregate_status === 'PARTIAL');
      const slider = mainCb.parentElement?.querySelector('.toggle-slider');
      if (slider) {
        if (item.aggregate_status === 'PARTIAL') {
          slider.classList.add('is-partial');
        } else {
          slider.classList.remove('is-partial');
        }
      }
    }
  }

  // Update the channel switch itself immediately
  const channelCb = document.getElementById(`switch-channel-${menuId}-${platform}`);
  if (channelCb) channelCb.checked = (targetStatus === 'ON');

  directPlatformToggle(menuId, platform, targetStatus).then(ok => {
    if (!ok) {
      if (channelCb) channelCb.checked = !isChecked;
      fetchData();
    }
  });
}

function openTurnOffPrompt(menuId, platform, menuName, channelLabel, onCancel = null) {
  directPlatformToggle(menuId, platform, 'OFF');
}

let targetStatusChange = { menuId: null, platform: 'all', menuName: '' };
let bsChangeStatusModal = null;

function openChangeStatusModal(menuId, platform, currentStatus, menuName) {
  const item = menuList.find(m => m.id === menuId);
  const name = menuName || (item ? item.name : 'Menu');
  targetStatusChange = { menuId, platform, menuName: name };
  document.getElementById('changeStatusMenuName').innerText = name;
  document.getElementById('changeStatusPlatformText').innerText = platform === 'all' ? 'Semua Aplikator OFD' : platform.toUpperCase();

  const radio = document.getElementById(`statusChoice${currentStatus}`) || document.getElementById('statusChoiceON');
  if (radio) radio.checked = true;
  handleStatusRadioChange(radio ? radio.value : currentStatus);

  if (!bsChangeStatusModal) {
    const el = document.getElementById('modalChangeStatus');
    if (el) bsChangeStatusModal = new bootstrap.Modal(el);
  }
  if (bsChangeStatusModal) bsChangeStatusModal.show();
}

function handleStatusRadioChange(val) {
  const input = document.getElementById('inputStatusReason');
  const label = document.getElementById('labelStatusReason');

  if (val === 'OFF') {
    if (label) label.innerText = 'Alasan Penonaktifan';
    if (input) input.value = 'Bahan baku / stok habis';
  } else {
    if (label) label.innerText = 'Catatan Pengaktifan';
    if (input) input.value = 'Diaktifkan kembali dari dashboard';
  }
}

async function submitStatusChangeFromModal() {
  const choice = document.querySelector('input[name="menuStatusChoice"]:checked');
  const newStatus = choice ? choice.value : 'ON';
  const reason = document.getElementById('inputStatusReason').value.trim();

  const ok = await directPlatformToggle(targetStatusChange.menuId, targetStatusChange.platform, newStatus, reason, 1);
  if (ok && bsChangeStatusModal) {
    bsChangeStatusModal.hide();
    showToast(`Status "${targetStatusChange.menuName}" berhasil diubah menjadi ${newStatus}!`, 'success');
  }
}

async function directPlatformToggle(menuId, platform, status, reason = null, reminderHours = 1, skipFetch = false) {
  try {
    const res = await fetch(`/api/menus/${menuId}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: platform,
        status: status,
        reason: reason || (status === 'ON' ? 'Diaktifkan kembali dari dashboard' : 'Stok habis'),
        reminder_hours: reminderHours,
        actor_name: 'Rian Pratama',
        actor_type: 'Owner'
      })
    });
    const data = await res.json();
    if (data.success) {
      if (!skipFetch) {
        showToast(data.message || `Status menu "${data.name || 'Menu'}" berhasil diubah menjadi ${status}.`, 'success');
        fetchData();
      }
      return true;
    } else {
      showToast('Gagal: ' + (data.error || 'Terjadi kesalahan'), 'error');
      return false;
    }
  } catch (err) {
    console.error(err);
    return false;
  }
}

async function toggleModifierOption(optionId, targetStatus, platform = 'all', skipToast = false, skipFetch = false) {
  try {
    const res = await fetch(`/api/modifiers/options/${optionId}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: targetStatus,
        platform: platform || 'all',
        reason: null,
        actor_name: 'Rian Pratama',
        actor_type: 'Owner'
      })
    });
    const data = await res.json();
    if (data.success) {
      allOutletsModifierList.forEach(g => {
        (g.options || []).forEach(o => {
          if (o.id === optionId) {
            if (platform === 'all') {
              o.status = targetStatus;
              o.aggregate_status = targetStatus;
              if (o.listings) o.listings.forEach(l => l.status = targetStatus);
            } else {
              if (o.listings) {
                const l = o.listings.find(x => x.platform === platform);
                if (l) l.status = targetStatus;
                const allOn = o.listings.every(x => x.status === 'ON');
                const allOff = o.listings.every(x => x.status === 'OFF');
                o.aggregate_status = allOn ? 'ON' : (allOff ? 'OFF' : 'PARTIAL');
              }
            }
          }
        });
      });
      if (!skipToast) {
        showToast(data.message || `Modifier berhasil diubah ke ${targetStatus}`);
      }
      if (!skipFetch) {
        fetchData();
      }
    } else {
      showToast(data.message || 'Gagal mengubah status modifier', 'danger');
    }
  } catch (err) {
    console.error(err);
    showToast('Terjadi kesalahan jaringan.', 'danger');
  }
}

function openBulkModal() {
  const selOutlet = loadedOutlets.find(o => parseInt(o.id) === selectedOutletId);
  document.getElementById('bulkOutletName').innerText = selOutlet
    ? (selOutlet.outlet_name || selOutlet.name)
    : 'Outlet';
  bsBulkModal.show();
}

async function submitBulkAction() {
  const targetStatus = document.getElementById('bulkTargetAction').value;
  const reason = document.getElementById('bulkReasonText').value;

  const menuIds = menuList.map(m => m.id);
  if (menuIds.length === 0) {
    showToast('Tidak ada menu pada outlet ini.', 'warning');
    return;
  }

  try {
    const res = await fetch('/api/menus/bulk-toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        menu_ids: menuIds,
        outlet_id: selectedOutletId,
        status: targetStatus,
        reason: reason,
        reminder_hours: 1
      })
    });
    const data = await res.json();
    bsBulkModal.hide();
    if (data.success) {
      showToast(`Aksi Massal Berhasil! ${data.total_updated} menu diubah menjadi ${targetStatus}.`, 'success');
      fetchData();
    } else {
      showToast('Gagal: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Gagal: ' + err.message, 'error');
  }
}

function triggerRefresh() {
  fetchData();
  showToast('Sinkronisasi status GoFood, GrabFood, dan ShopeeFood berhasil diperbarui.', 'success');
}
