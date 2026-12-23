/**
 * MOCK DATA SYSTEM - FOODMASTER PRD v2.0 SPECIFICATION
 * Aligned with PRD v2.0:
 * - Outlets: Sambikerep, Gwalk, Northwest, All Outlet
 * - Platforms: GoFood, GrabFood, ShopeeFood
 * - Statuses: ON, OFF, PARTIAL, SCHEDULED, UNKNOWN
 * - Roles: Owner, Staff, FoodMaster System Bot
 * - Mandatory Modifier Validation & Reminder WhatsApp settings
 */

const DEFAULT_OUTLETS = [
  {
    id: 'out-all',
    name: 'All Outlet (Semua Cabang)',
    shortName: 'All Outlet',
    city: 'Surabaya & Sekitarnya',
    address: 'Monitoring Gabungan',
    phone: '-',
    status: 'Buka',
    manager: 'Owner (Rian Pratama)',
    isAll: true
  },
  {
    id: 'out-sambikerep',
    name: 'Outlet Sambikerep',
    shortName: 'Sambikerep',
    city: 'Surabaya Barat',
    address: 'Jl. Raya Sambikerep No. 15, Sambikerep',
    phone: '0812-3344-001',
    status: 'Buka',
    manager: 'Dimas Anggara (Staff PIC)'
  },
  {
    id: 'out-gwalk',
    name: 'Outlet Gwalk',
    shortName: 'Gwalk',
    city: 'Surabaya Barat',
    address: 'Kompleks Gwalk CitraLand Ruko Blok W1 No. 8',
    phone: '0812-3344-002',
    status: 'Buka',
    manager: 'Siti Aminah (Staff PIC)'
  },
  {
    id: 'out-northwest',
    name: 'Outlet Northwest',
    shortName: 'Northwest',
    city: 'Surabaya Barat',
    address: 'Northwest Boulevard No. 22, CitraLand',
    phone: '0812-3344-003',
    status: 'Buka',
    manager: 'Budi Santoso (Staff PIC)'
  }
];

const PLATFORMS = [
  { id: 'gofood', name: 'GoFood', color: '#e02424', badgeClass: 'bg-danger' },
  { id: 'grabfood', name: 'GrabFood', color: '#16a34a', badgeClass: 'bg-success' },
  { id: 'shopeefood', name: 'ShopeeFood', color: '#ea580c', badgeClass: 'bg-warning text-dark' }
];

const DEFAULT_MENUS = [
  {
    id: 'mnu-1',
    name: 'Ayam Pop Minang',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    category: 'Makanan Utama',
    price: 29000,
    status: 'ON', // All platforms ON
    lastSync: '10 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'ON', lastSync: '10 mnt lalu' },
      grabfood: { status: 'ON', lastSync: '10 mnt lalu' },
      shopeefood: { status: 'ON', lastSync: '10 mnt lalu' }
    },
    offDuration: null,
    reminderHours: null,
    mandatoryModifierGroupId: 'mod-sambal',
    image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-2',
    name: 'Dendeng Batokok',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    category: 'Makanan Utama',
    price: 36000,
    status: 'PARTIAL', // Sebagian ON, sebagian OFF
    lastSync: '5 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'ON', lastSync: '5 mnt lalu' },
      grabfood: { status: 'ON', lastSync: '5 mnt lalu' },
      shopeefood: { status: 'OFF', lastSync: '5 mnt lalu', offReason: 'Antrean Driver Overload' }
    },
    offDuration: 'Sementara 1 Jam',
    reminderHours: 1,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-3',
    name: 'Gulai Tunjang Sapi',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    category: 'Makanan Utama',
    price: 38000,
    status: 'OFF', // All platforms OFF
    lastSync: '12 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'OFF', lastSync: '12 mnt lalu' },
      grabfood: { status: 'OFF', lastSync: '12 mnt lalu' },
      shopeefood: { status: 'OFF', lastSync: '12 mnt lalu' }
    },
    offReason: 'Stok Tunjang Sapi Habis Pukul 14:00',
    offDuration: 'Otomatis Reset Besok Pagi 06:00 WIB',
    reminderHours: 1,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-4',
    name: 'Paket Nasi Padang Rendang Komplit',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    category: 'Makanan Utama',
    price: 35000,
    status: 'SCHEDULED', // OFF karena jadwal operasional/ketersediaan platform
    lastSync: '15 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'SCHEDULED', scheduleDetail: 'Tersedia Pukul 10:00 - 15:00' },
      grabfood: { status: 'SCHEDULED', scheduleDetail: 'Tersedia Pukul 10:00 - 15:00' },
      shopeefood: { status: 'SCHEDULED', scheduleDetail: 'Tersedia Pukul 10:00 - 15:00' }
    },
    offReason: 'OFF karena Jadwal Ketersediaan Platform (Bukan Stock-Out)',
    offDuration: 'Sesuai Jadwal Platform',
    reminderHours: null,
    mandatoryModifierGroupId: 'mod-sambal',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-5',
    name: 'Soto Padang Kuah Bening',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    category: 'Makanan Utama',
    price: 32000,
    status: 'UNKNOWN', // Status belum dapat diverifikasi / sinkronisasi pending
    lastSync: 'Gagal verifikasi (Koneksi timeout)',
    platforms: {
      gofood: { status: 'UNKNOWN', error: 'Sinkronisasi tertunda' },
      grabfood: { status: 'ON', lastSync: '15 mnt lalu' },
      shopeefood: { status: 'UNKNOWN', error: 'API Timeout' }
    },
    offReason: 'Status aktual belum dapat diverifikasi pada platform',
    offDuration: '-',
    reminderHours: null,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1572656631137-7935297eff55?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-6',
    name: 'Es Teh Manis Jumbo',
    outletId: 'out-gwalk',
    outletName: 'Gwalk',
    category: 'Minuman',
    price: 8000,
    status: 'ON',
    lastSync: '2 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'ON', lastSync: '2 mnt lalu' },
      grabfood: { status: 'ON', lastSync: '2 mnt lalu' },
      shopeefood: { status: 'ON', lastSync: '2 mnt lalu' }
    },
    offDuration: null,
    reminderHours: null,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-7',
    name: 'Jus Alpukat Kocok Kental',
    outletId: 'out-gwalk',
    outletName: 'Gwalk',
    category: 'Minuman',
    price: 22000,
    status: 'OFF',
    lastSync: '3 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'OFF', lastSync: '3 mnt lalu' },
      grabfood: { status: 'OFF', lastSync: '3 mnt lalu' },
      shopeefood: { status: 'OFF', lastSync: '3 mnt lalu' }
    },
    offReason: 'Stok Buah Alpukat Mentah Belum Matang',
    offDuration: 'Manual',
    reminderHours: 1,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=80'
  },
  {
    id: 'mnu-8',
    name: 'Telur Dadar Barendo Gurih',
    outletId: 'out-northwest',
    outletName: 'Northwest',
    category: 'Makanan Utama',
    price: 16000,
    status: 'ON',
    lastSync: '8 menit lalu (Terverifikasi)',
    platforms: {
      gofood: { status: 'ON', lastSync: '8 mnt lalu' },
      grabfood: { status: 'ON', lastSync: '8 mnt lalu' },
      shopeefood: { status: 'ON', lastSync: '8 mnt lalu' }
    },
    offDuration: null,
    reminderHours: null,
    mandatoryModifierGroupId: null,
    image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=500&auto=format&fit=crop&q=80'
  }
];

const DEFAULT_MODIFIER_GROUPS = [
  {
    id: 'mod-sambal',
    name: 'Pilihan Sambal Minang',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    isMandatory: true, // WAJIB DIPILIH
    description: 'Pilihan sambal wajib untuk menu nasi dan lauk.',
    options: [
      { id: 'opt-sambal-ijo', name: 'Sambal Ijo Lado Mudo', status: 'OFF', offReason: 'Cabai Hijau Besar Habis' },
      { id: 'opt-sambal-merah', name: 'Sambal Merah Balado', status: 'OFF', offReason: 'Cabai Merah Keriting Habis' }
    ],
    connectedMenuIds: ['mnu-1', 'mnu-4'] // Notice: All options are OFF! Triggering Mandatory Modifier Validation Warning!
  },
  {
    id: 'mod-telur',
    name: 'Tambahan Olahan Telur',
    outletId: 'out-sambikerep',
    outletName: 'Sambikerep',
    isMandatory: false,
    description: 'Pelengkap lauk pauk tambahan.',
    options: [
      { id: 'opt-telur-dadar', name: 'Telur Dadar Barendo', status: 'ON', offReason: null },
      { id: 'opt-telur-bulat', name: 'Telur Balado Bulat', status: 'ON', offReason: null },
      { id: 'opt-telur-asin', name: 'Telur Asin Brebes', status: 'OFF', offReason: 'Stok Telur Asin Habis' }
    ],
    connectedMenuIds: ['mnu-1', 'mnu-2', 'mnu-3']
  },
  {
    id: 'mod-kuah',
    name: 'Pilihan Siraman Kuah Gulai',
    outletId: 'out-gwalk',
    outletName: 'Gwalk',
    isMandatory: false,
    description: 'Varian kuah rempah gulai.',
    options: [
      { id: 'opt-kuah-sedang', name: 'Kuah Gulai Sedang', status: 'ON', offReason: null },
      { id: 'opt-kuah-banjir', name: 'Kuah Gulai Banjir Rempah', status: 'ON', offReason: null }
    ],
    connectedMenuIds: ['mnu-6']
  }
];

const DEFAULT_STAFF = [
  {
    id: 'stf-1',
    name: 'Rian Pratama',
    role: 'Owner',
    phone: '0812-9988-7711',
    assignedListings: ['Sambikerep (All OFD)', 'Gwalk (All OFD)', 'Northwest (All OFD)'],
    whatsappNotification: true,
    status: 'Aktif'
  },
  {
    id: 'stf-2',
    name: 'Dimas Anggara',
    role: 'Staff Resto',
    phone: '0812-9988-7722',
    assignedListings: ['Sambikerep (GoFood, GrabFood, ShopeeFood)'],
    whatsappNotification: false,
    status: 'Aktif'
  },
  {
    id: 'stf-3',
    name: 'Siti Aminah',
    role: 'Staff Resto',
    phone: '0812-9988-7733',
    assignedListings: ['Gwalk (GoFood, GrabFood)'],
    whatsappNotification: false,
    status: 'Aktif'
  },
  {
    id: 'stf-4',
    name: 'Budi Santoso',
    role: 'Staff Resto',
    phone: '0812-9988-7744',
    assignedListings: ['Northwest (ShopeeFood)'],
    whatsappNotification: false,
    status: 'Dicabut'
  }
];

const DEFAULT_AUDIT_LOGS = [
  {
    id: 'log-301',
    timestamp: '2026-11-16 16:32:15',
    outlet: 'Sambikerep',
    platform: 'GoFood, GrabFood, ShopeeFood',
    itemName: 'Gulai Tunjang Sapi',
    itemType: 'Menu',
    statusBefore: 'ON',
    statusRequested: 'OFF',
    statusActual: 'OFF',
    actor: 'Dimas Anggara (Staff)',
    actionType: 'REMOTE_OFF',
    result: 'Berhasil (Terverifikasi)',
    reason: 'Stok Tunjang Sapi Habis Pukul 14:00',
    reminder: '1 Jam'
  },
  {
    id: 'log-302',
    timestamp: '2026-11-16 15:45:00',
    outlet: 'Sambikerep',
    platform: 'ShopeeFood',
    itemName: 'Dendeng Batokok',
    itemType: 'Menu',
    statusBefore: 'ON',
    statusRequested: 'OFF',
    statusActual: 'OFF (PARTIAL)',
    actor: 'Dimas Anggara (Staff)',
    actionType: 'CHANNEL_OFF',
    result: 'Berhasil Sebagian (GoFood & GrabFood tetap ON)',
    reason: 'Antrean Driver Overload',
    reminder: '1 Jam'
  },
  {
    id: 'log-303',
    timestamp: '2026-11-16 14:20:10',
    outlet: 'Sambikerep',
    platform: 'GoFood',
    itemName: 'Sambal Ijo Lado Mudo',
    itemType: 'Modifier',
    statusBefore: 'ON',
    statusRequested: 'OFF',
    statusActual: 'OFF',
    actor: 'Perubahan Langsung dari Platform OFD (Aktor Tidak Diketahui)',
    actionType: 'DIRECT_PLATFORM_CHANGE',
    result: 'Terdeteksi Sinkronisasi',
    reason: 'Perubahan terdeteksi via sinkronisasi background OFD',
    reminder: '-'
  },
  {
    id: 'log-304',
    timestamp: '2026-11-16 10:00:00',
    outlet: 'Sambikerep',
    platform: 'GoFood, GrabFood, ShopeeFood',
    itemName: 'Ayam Pop Minang',
    itemType: 'Menu',
    statusBefore: 'OFF',
    statusRequested: 'ON',
    statusActual: 'ON',
    actor: 'FoodMaster System Bot',
    actionType: 'SCHEDULED_AUTO_ON',
    result: 'Berhasil (Terverifikasi)',
    reason: 'Auto-ON Jam Buka Outlet (06:00 / 10:00 WIB)',
    reminder: '-'
  }
];

class FoodMasterStore {
  constructor() {
    this.STORAGE_KEY = 'FOODMASTER_PRD_V2_STATE';
    this.init();
  }

  init() {
    if (!localStorage.getItem(this.STORAGE_KEY)) {
      this.resetToDefaults();
    }
  }

  getState() {
    try {
      const data = localStorage.getItem(this.STORAGE_KEY);
      return data ? JSON.parse(data) : this.getDefaults();
    } catch (e) {
      return this.getDefaults();
    }
  }

  saveState(state) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error(e);
    }
  }

  getDefaults() {
    return {
      outlets: DEFAULT_OUTLETS,
      currentOutletId: 'out-sambikerep',
      menus: DEFAULT_MENUS,
      modifierGroups: DEFAULT_MODIFIER_GROUPS,
      staff: DEFAULT_STAFF,
      auditLogs: DEFAULT_AUDIT_LOGS,
      currentUser: { name: 'Rian Pratama', role: 'Owner', email: 'owner@foodmaster.id' }
    };
  }

  resetToDefaults() {
    const defaults = this.getDefaults();
    this.saveState(defaults);
    return defaults;
  }

  getOutlets() {
    return this.getState().outlets;
  }

  getCurrentOutlet() {
    const state = this.getState();
    return state.outlets.find(o => o.id === state.currentOutletId) || state.outlets[1];
  }

  setCurrentOutlet(outletId) {
    const state = this.getState();
    state.currentOutletId = outletId;
    this.saveState(state);
  }

  getMenus() {
    return this.getState().menus;
  }

  getModifierGroups() {
    return this.getState().modifierGroups;
  }

  getStaff() {
    return this.getState().staff;
  }

  getAuditLogs() {
    return this.getState().auditLogs;
  }

  // --- Remote Control Actions ---
  toggleMenuStatus(menuId, newStatus, reason = null, reminderHours = 1) {
    const state = this.getState();
    const menu = state.menus.find(m => m.id === menuId);
    if (!menu) return null;

    const previousStatus = menu.status;
    menu.status = newStatus;
    menu.lastSync = 'Baru saja (Terverifikasi)';

    if (newStatus === 'OFF') {
      menu.offReason = reason || 'Bahan baku habis / dinonaktifkan oleh staff';
      menu.offDuration = `${reminderHours} Jam (Reminder WhatsApp Aktif)`;
      menu.reminderHours = reminderHours;
      menu.platforms = {
        gofood: { status: 'OFF', lastSync: 'Baru saja' },
        grabfood: { status: 'OFF', lastSync: 'Baru saja' },
        shopeefood: { status: 'OFF', lastSync: 'Baru saja' }
      };
    } else {
      menu.offReason = null;
      menu.offDuration = null;
      menu.reminderHours = null;
      menu.platforms = {
        gofood: { status: 'ON', lastSync: 'Baru saja' },
        grabfood: { status: 'ON', lastSync: 'Baru saja' },
        shopeefood: { status: 'ON', lastSync: 'Baru saja' }
      };
    }

    // Add Audit Log
    const newLog = {
      id: 'log-' + Date.now(),
      timestamp: this.formatCurrentTime(),
      outlet: menu.outletName,
      platform: 'GoFood, GrabFood, ShopeeFood',
      itemName: menu.name,
      itemType: 'Menu',
      statusBefore: previousStatus,
      statusRequested: newStatus,
      statusActual: newStatus,
      actor: `${state.currentUser.name} (${state.currentUser.role})`,
      actionType: newStatus === 'ON' ? 'REMOTE_ON' : 'REMOTE_OFF',
      result: 'Berhasil (Terverifikasi)',
      reason: reason || (newStatus === 'ON' ? 'Menu diaktifkan kembali' : 'Habis'),
      reminder: newStatus === 'OFF' ? `${reminderHours} Jam` : '-'
    };

    // Sync asynchronously with backend API if available
    try {
      const numId = parseInt(menuId.toString().replace(/\D/g, '')) || 1;
      fetch(`/api/menus/${numId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'all',
          status: newStatus,
          reason: newStatus === 'ON' ? 'Menu diaktifkan kembali' : (reason || 'Bahan baku habis'),
          reminder_hours: 1,
          actor_name: state.currentUser.name,
          actor_type: state.currentUser.role
        })
      }).then(r => r.json()).then(data => {
        console.log('[FoodMaster Backend Sync] Menu toggled:', data);
      }).catch(e => console.warn('[FoodMaster API offline]', e));
    } catch(err) {
      console.warn(err);
    }

    state.auditLogs.unshift(newLog);
    this.saveState(state);
    return { menu, log: newLog };
  }

  toggleSinglePlatform(menuId, platformKey, newStatus) {
    const state = this.getState();
    const menu = state.menus.find(m => m.id === menuId);
    if (!menu) return null;

    if (!menu.platforms[platformKey]) {
      menu.platforms[platformKey] = {};
    }
    menu.platforms[platformKey].status = newStatus;
    menu.platforms[platformKey].lastSync = 'Baru saja';

    // Recalculate Aggregate Status (ON, OFF, PARTIAL)
    const platformStatuses = Object.values(menu.platforms).map(p => p.status);
    const allOn = platformStatuses.every(s => s === 'ON');
    const allOff = platformStatuses.every(s => s === 'OFF');

    if (allOn) {
      menu.status = 'ON';
    } else if (allOff) {
      menu.status = 'OFF';
    } else {
      menu.status = 'PARTIAL';
    }

    const newLog = {
      id: 'log-' + Date.now(),
      timestamp: this.formatCurrentTime(),
      outlet: menu.outletName,
      platform: platformKey.toUpperCase(),
      itemName: menu.name,
      itemType: 'Platform Listing',
      statusBefore: newStatus === 'ON' ? 'OFF' : 'ON',
      statusRequested: newStatus,
      statusActual: `${newStatus} (${menu.status})`,
      actor: `${state.currentUser.name} (${state.currentUser.role})`,
      actionType: 'PLATFORM_TOGGLE',
      result: 'Berhasil (Terverifikasi)',
      reason: `Pengubahan manual pada saluran ${platformKey}`,
      reminder: '-'
    };

    // Sync asynchronously with backend API if available
    try {
      const numId = parseInt(menuId.toString().replace(/\D/g, '')) || 1;
      fetch(`/api/menus/${numId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: platformKey,
          status: newStatus,
          reason: `Pengubahan manual pada saluran ${platformKey}`,
          reminder_hours: 1,
          actor_name: state.currentUser.name,
          actor_type: state.currentUser.role
        })
      }).then(r => r.json()).then(data => {
        console.log('[FoodMaster Backend Sync] Platform listing toggled:', data);
      }).catch(e => console.warn('[FoodMaster API offline]', e));
    } catch(err) {
      console.warn(err);
    }

    state.auditLogs.unshift(newLog);
    this.saveState(state);
    return { menu, log: newLog };
  }

  bulkToggleMenus(menuIds, newStatus, reason = null, reminderHours = 1) {
    const state = this.getState();
    let updatedCount = 0;

    menuIds.forEach(id => {
      const menu = state.menus.find(m => m.id === id);
      if (menu) {
        menu.status = newStatus;
        menu.lastSync = 'Baru saja';
        if (newStatus === 'OFF') {
          menu.offReason = reason || 'Aksi Massal Staff';
          menu.offDuration = `${reminderHours} Jam`;
          menu.platforms = {
            gofood: { status: 'OFF' },
            grabfood: { status: 'OFF' },
            shopeefood: { status: 'OFF' }
          };
        } else {
          menu.offReason = null;
          menu.platforms = {
            gofood: { status: 'ON' },
            grabfood: { status: 'ON' },
            shopeefood: { status: 'ON' }
          };
        }
        updatedCount++;
      }
    });

    const currentOutlet = this.getCurrentOutlet();
    const newLog = {
      id: 'log-' + Date.now(),
      timestamp: this.formatCurrentTime(),
      outlet: currentOutlet.shortName,
      platform: 'Semua Platform',
      itemName: `${updatedCount} Menu Terpilih (Bulk Action)`,
      itemType: 'Bulk Action',
      statusBefore: newStatus === 'ON' ? 'OFF' : 'ON',
      statusRequested: newStatus,
      statusActual: newStatus,
      actor: `${state.currentUser.name} (${state.currentUser.role})`,
      actionType: newStatus === 'ON' ? 'BULK_ON' : 'BULK_OFF',
      result: `Berhasil ${updatedCount}/${menuIds.length} item`,
      reason: reason || 'Aksi Massal',
      reminder: newStatus === 'OFF' ? `${reminderHours} Jam` : '-'
    };

    state.auditLogs.unshift(newLog);
    this.saveState(state);
    return updatedCount;
  }

  toggleModifierOption(groupId, optionId, newStatus, reason = null) {
    const state = this.getState();
    const group = state.modifierGroups.find(g => g.id === groupId);
    if (!group) return null;

    const opt = group.options.find(o => o.id === optionId);
    if (!opt) return null;

    opt.status = newStatus;
    opt.offReason = newStatus === 'OFF' ? (reason || 'Bahan baku modifier habis') : null;

    const newLog = {
      id: 'log-' + Date.now(),
      timestamp: this.formatCurrentTime(),
      outlet: group.outletName,
      platform: 'Semua Platform',
      itemName: `${group.name} > ${opt.name}`,
      itemType: 'Modifier',
      statusBefore: newStatus === 'ON' ? 'OFF' : 'ON',
      statusRequested: newStatus,
      statusActual: newStatus,
      actor: `${state.currentUser.name} (${state.currentUser.role})`,
      actionType: 'MODIFIER_TOGGLE',
      result: 'Berhasil (Terverifikasi)',
      reason: reason || (newStatus === 'ON' ? 'Varian tersedia' : 'Bahan kosong'),
      reminder: '-'
    };

    // Sync asynchronously with backend API
    try {
      const numOptId = parseInt(optionId.toString().replace(/\D/g, '')) || 1;
      fetch(`/api/modifiers/options/${numOptId}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          reason: reason || (newStatus === 'ON' ? 'Varian tersedia' : 'Bahan kosong'),
          actor_name: state.currentUser.name,
          actor_type: state.currentUser.role
        })
      }).then(r => r.json()).then(data => {
        console.log('[FoodMaster Backend Sync] Modifier option toggled:', data);
      }).catch(e => console.warn('[FoodMaster API offline]', e));
    } catch(err) {
      console.warn(err);
    }

    state.auditLogs.unshift(newLog);
    this.saveState(state);
    return { option: opt, group, log: newLog };
  }

  revokeStaffAccess(staffId) {
    const state = this.getState();
    const staff = state.staff.find(s => s.id === staffId);
    if (!staff) return null;

    staff.status = 'Dicabut';
    staff.assignedListings = ['Akses Dicabut'];

    const newLog = {
      id: 'log-' + Date.now(),
      timestamp: this.formatCurrentTime(),
      outlet: 'Semua Cabang',
      platform: 'Sistem',
      itemName: `Akses Staff: ${staff.name}`,
      itemType: 'Staff Management',
      statusBefore: 'Aktif',
      statusRequested: 'Dicabut',
      statusActual: 'Dicabut',
      actor: `${state.currentUser.name} (${state.currentUser.role})`,
      actionType: 'REVOKE_STAFF_ACCESS',
      result: 'Segera Berlaku',
      reason: 'Pencabutan wewenang oleh Owner',
      reminder: '-'
    };

    // Sync asynchronously with backend API
    try {
      const numStaffId = parseInt(staffId.toString().replace(/\D/g, '')) || 1;
      fetch(`/api/staff/${numStaffId}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actor_name: state.currentUser.name,
          reason: 'Pencabutan wewenang oleh Owner'
        })
      }).then(r => r.json()).then(data => {
        console.log('[FoodMaster Backend Sync] Staff access revoked:', data);
      }).catch(e => console.warn('[FoodMaster API offline]', e));
    } catch(err) {
      console.warn(err);
    }

    state.auditLogs.unshift(newLog);
    this.saveState(state);
    return staff;
  }

  formatCurrentTime() {
    const now = new Date();
    return now.toISOString().replace('T', ' ').substring(0, 19);
  }

  formatRupiah(amount) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount).replace('IDR', 'Rp').trim();
  }
}

window.mockStore = new FoodMasterStore();
