# Panduan Migrasi ke Laravel Blade (FoodMaster PRD v2.0)

Dokumen ini disusun sebagai panduan bagi tim engineering untuk memindahkan seluruh rancangan UI/UX dan komponen frontend prototype ini ke dalam framework **Laravel (Blade Engine)** pada fase pengembangan backend berikutnya.

---

## 1. Pemetaan Modul PRD v2.0 ke Struktur Views Laravel

```
resources/views/
├── layouts/
│   ├── app.blade.php                     # Master layout (Sidebar, Topbar, Toast Container, Vite assets)
│   └── guest.blade.php                   # Layout minimalis jika diperlukan
│
├── components/                           # Reusable Blade Components
│   ├── sidebar.blade.php                 # <x-sidebar :active="$activeModule" />
│   ├── topbar.blade.php                  # <x-topbar :outlets="$outlets" :currentOutlet="$currentOutlet" />
│   ├── status-badge.blade.php            # <x-status-badge :status="$status" /> (ON, OFF, PARTIAL, SCHEDULED, UNKNOWN)
│   ├── platform-pills.blade.php          # <x-platform-pills :channels="$channels" />
│   ├── partial-control-box.blade.php     # Kontrol khusus status PARTIAL (Aktifkan Semua / Nonaktifkan / Individual)
│   ├── reminder-modal.blade.php          # Modal konfirmasi OFF & pengaturan reminder WhatsApp Owner
│   ├── mandatory-warning.blade.php       # Banner peringatan validasi modifier wajib
│   └── bulk-action-bar.blade.php         # Bilah aksi massal melayang
│
└── pages/
    ├── overview/
    │   └── index.blade.php               # Modul 1: Overview Dashboard
    ├── menu-monitoring/
    │   └── index.blade.php               # Modul 2: Menu Monitoring (Prioritas 1)
    ├── modifier-monitoring/
    │   └── index.blade.php               # Modul 3: Modifier Monitoring & Relasi Shared
    ├── audit-log/
    │   └── index.blade.php               # Modul 4: Riwayat Audit Log Lengkap
    ├── staff-management/
    │   └── index.blade.php               # Modul 5: Pengelolaan Staff & Penugasan Listing
    └── settings/
        └── index.blade.php               # Modul 6: Pengaturan Aplikasi & Integrasi OFD
```

---

## 2. Master Layout Laravel Blade (`resources/views/layouts/app.blade.php`)

```html
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $title ?? 'Monitoring' }} - FoodMaster OFD System</title>

    <!-- Bootstrap 5 & Bootstrap Icons -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
    
    @vite(['resources/css/style.css', 'resources/css/components.css'])
    @stack('styles')
</head>
<body class="bg-light">

    <div class="app-wrapper">
        <!-- Reusable Component: Sidebar Navigasi -->
        <x-sidebar :active="$activeModule ?? 'overview'" />

        <div class="app-main">
            <!-- Reusable Component: Topbar Outlet Scope -->
            <x-topbar />

            <!-- Main Content Slot -->
            <main class="page-content">
                {{ $slot }}
            </main>
        </div>
    </div>

    <!-- Reusable Global Toast Container -->
    <div class="custom-toast-container"></div>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    @vite(['resources/js/app.js'])
    @stack('scripts')
</body>
</html>
```

---

## 3. Komponen Blade Spesifik Sesuai Ketentuan PRD v2.0

### A. Komponen Status Badge (`<x-status-badge>`)
Sesuai **PRD Section 9.4**, terdapat 5 status resmi:
```html
<!-- resources/views/components/status-badge.blade.php -->
@props(['status' => 'UNKNOWN'])

@switch($status)
    @case('ON')
        <span class="badge-status badge-status-on">
            <span class="dot"></span>ON (Terverifikasi)
        </span>
        @break

    @case('OFF')
        <span class="badge-status badge-status-off">
            <span class="dot"></span>OFF (Nonaktif)
        </span>
        @break

    @case('PARTIAL')
        <span class="badge-status badge-status-partial">
            <span class="dot"></span>PARTIAL (Sebagian)
        </span>
        @break

    @case('SCHEDULED')
        <span class="badge-status badge-status-scheduled">
            <span class="dot"></span>SCHEDULED (Jadwal)
        </span>
        @break

    @default
        <span class="badge-status badge-status-unknown">
            <span class="dot"></span>UNKNOWN (Belum Terverifikasi)
        </span>
@endswitch
```

### B. Komponen Kontrol Status PARTIAL (`<x-partial-control-box>`)
Sesuai **PRD Section 9.5**, jangan gunakan satu toggle tunggal untuk status PARTIAL:
```html
<!-- resources/views/components/partial-control-box.blade.php -->
@props(['item'])

<div class="p-2.5 rounded-3 bg-warning-subtle border border-warning-subtle mb-2">
    <div class="d-flex align-items-center justify-content-between mb-2">
        <span class="small fw-bold text-warning-emphasis">
            <i class="bi bi-exclamation-triangle-fill me-1"></i>Status Parsial Lintas Platform
        </span>
        <div class="btn-group btn-group-sm">
            <button type="button" wire:click="activateAllPlatforms('{{ $item->id }}')" class="btn btn-sm btn-outline-success">
                Aktifkan Semua
            </button>
            <button type="button" wire:click="deactivateAllPlatforms('{{ $item->id }}')" class="btn btn-sm btn-outline-danger">
                Nonaktifkan Semua
            </button>
        </div>
    </div>
    <div class="d-flex gap-2">
        @foreach(['gofood' => 'GoFood', 'grabfood' => 'GrabFood', 'shopeefood' => 'ShopeeFood'] as $key => $label)
            <div class="form-check form-switch small">
                <input class="form-check-input" type="checkbox" id="switch-{{ $item->id }}-{{ $key }}"
                    wire:change="togglePlatform('{{ $item->id }}', '{{ $key }}', $event.target.checked)"
                    {{ $item->platforms[$key] ?? false ? 'checked' : '' }}>
                <label class="form-check-label" for="switch-{{ $item->id }}-{{ $key }}">{{ $label }}</label>
            </div>
        @endforeach
    </div>
</div>
```

### C. Komponen Peringatan Mandatory Modifier (`<x-mandatory-warning>`)
Sesuai **PRD Section 10.4**:
```html
<!-- resources/views/components/mandatory-warning.blade.php -->
@props(['groupName' => 'Pilihan Wajib'])

<div class="alert alert-warning py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-2">
    <i class="bi bi-exclamation-octagon-fill fs-5 text-warning"></i>
    <div>
        <strong>Peringatan Mandatory Modifier:</strong> Menu ini membutuhkan minimal 1 pilihan aktif dalam grup <em>"{{ $groupName }}"</em> agar dapat dipesan di aplikasi OFD.
    </div>
</div>
```

---

## 4. Pemetaan Mock Data ke Eloquent Models (Tahap Backend)

Mock data yang saat ini ada di `assets/js/mock-data.js` telah terstruktur dan siap dipetakan ke relasi database Laravel:

```
[ Outlets: Sambikerep, Gwalk, Northwest ]
       │ 1
       │ hasMany
       ▼ *
[ Listings: GoFood, GrabFood, ShopeeFood ]
       │ 1
       │ hasMany
       ▼ *
[ MenuItems ] ◄──hasMany──► [ ModifierGroups ]
       │                           │
       ▼ (Actual vs Desired)       ▼
[ MenuItemListingStatus ]   [ ModifierOptionListingStatus ]
       │                           │
       └──────────────┬────────────┘
                      ▼
               [ AuditLogs ]
               (actor, requested, actual, timestamp, result)
```

---

## 5. Ringkasan Implementasi Developer

1. **Routing Laravel (`routes/web.php`):**
   ```php
   Route::middleware(['auth'])->group(function () {
       Route::get('/', [OverviewController::class, 'index'])->name('overview');
       Route::get('/menu-monitoring', [MenuMonitoringController::class, 'index'])->name('menu.monitoring');
       Route::get('/modifier-monitoring', [ModifierMonitoringController::class, 'index'])->name('modifier.monitoring');
       Route::get('/audit-log', [AuditLogController::class, 'index'])->name('audit.log');
       Route::get('/staff-management', [StaffManagementController::class, 'index'])->name('staff.management');
       Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
   });
   ```

2. **Dukungan State Dinamis:**
   Struktur komponen Bootstrap 5 yang ada dalam prototype ini dirancang agar dapat langsung digabungkan dengan **Laravel Livewire v3** atau **Alpine.js** untuk sinkronisasi state tanpa reload halaman secara mulus.
