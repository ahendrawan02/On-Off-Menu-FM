# FoodMaster Backend Documentation (PHP 8.4 & SQLite)

Backend untuk **FoodMaster OFD Menu & Modifier Monitoring, Notification, and Remote Control System** (PRD v2.0).

---

## 1. Arsitektur & Teknologi

- **Bahasa & Runtime:** PHP 8.4+ (mendukung Laravel Herd & PHP Built-in Server).
- **Database:** SQLite 3 via `PDO_SQLITE` (`backend/database/foodmaster.sqlite`).
- **Pola Arsitektur:** RESTful API Controller-Service-Model dengan struktur bersih yang siap dimigrasikan ke Laravel standard (Eloquent & Controllers).
- **Frontend Integration:** Terintegrasi penuh dengan seluruh prototipe visual (SaaS Desktop & 5 Layar Mobile).

---

## 2. Struktur Direktori Backend

```
backend/
├── app/
│   ├── Config/
│   │   └── Database.php              # Singleton PDO SQLite Connection
│   ├── Controllers/
│   │   ├── ApiController.php         # Base Controller (JSON response helper & error handling)
│   │   ├── OverviewController.php    # Modul Overview & statistik agregat
│   │   ├── MenuController.php        # Modul Menu Monitoring & Remote Toggle
│   │   ├── ModifierController.php    # Modul Modifier Monitoring & Shared Impact
│   │   ├── AuditLogController.php    # Modul Audit Log dengan filter PRD 14.1
│   │   ├── StaffController.php       # Modul Staff & Revoke Access instan
│   │   ├── SettingsController.php    # Modul Pengaturan & integrasi platform
│   │   └── OfflinePriceController.php# Workflow Mobile Pengumpulan Harga Offline (Layar 1-5)
│   └── Services/
│       ├── MandatoryModifierValidator.php # Validasi kritis modifier wajib (PRD 10.4)
│       ├── WhatsAppNotificationService.php# Simulator notifikasi WhatsApp ke Owner (PRD 12)
│       └── AuditLoggerService.php         # Pencatatan audit trail otomatis (PRD 14.1)
├── database/
│   ├── schema.sql                    # Skema tabel SQLite
│   ├── seed.sql                      # Seed data lengkap (Sambikerep, Gwalk, Northwest, Fatmawati)
│   ├── migrate.php                   # Script inisialisasi / reset database
│   └── foodmaster.sqlite             # File database SQLite aktif
└── router.php                        # Unified Router (API dispatcher + static server)
```

---

## 3. Menjalankan Backend Server

### Melalui PHP Built-in Server:
```bash
# Jalankan pada port 8080 (root project)
php -S 127.0.0.1:8080 backend/router.php
```

### Melalui Laravel Herd:
Project ini kompatibel dengan direktori Herd di macOS. Arahkan Herd ke project ini atau gunakan port default.

### Me-reset / Menginisialisasi Ulang Database:
```bash
php backend/database/migrate.php
```

---

## 4. Daftar Endpoint REST API

### A. Modul Overview
- **`GET /api/overview`**
  - Mengembalikan statistik agregat (total menu, ON, OFF, PARTIAL, SCHEDULED, UNKNOWN).
  - Ringkasan outlet (Sambikerep, Gwalk, Northwest).
  - Peringatan kritis (*Critical Warnings*) jika ada modifier wajib yang nonaktif.
  - 5 audit log terbaru dan status platform OFD.

### B. Modul Menu Monitoring (PRD Seksi 9)
- **`GET /api/menus`**
  - Parameter Query: `outlet_id`, `status` (ON|OFF|PARTIAL|SCHEDULED|UNKNOWN), `platform`, `search`.
  - Mengembalikan daftar menu per outlet dengan status gabungan (*aggregate status*) dan status per saluran (GoFood, GrabFood, ShopeeFood).
- **`POST /api/menus/{id}/toggle`**
  - Request Body:
    ```json
    {
      "platform": "all | gofood | grabfood | shopeefood",
      "status": "ON | OFF | SCHEDULED",
      "reason": "Alasan penonaktifan",
      "reminder_hours": 2,
      "actor_name": "Rian Pratama",
      "actor_type": "Owner"
    }
    ```
  - Menghitung ulang *aggregate status*, mencatat ke `audit_logs`, dan mengirim simulasi WhatsApp ke Owner.
- **`POST /api/menus/bulk-toggle`**
  - Menjalankan aksi massal ON/OFF dengan validasi ketat batas outlet (*Strict Outlet Scope* PRD Seksi 8).

### C. Modul Modifier Monitoring & Shared Impact (PRD Seksi 10)
- **`GET /api/modifiers`**
  - Parameter Query: `outlet_id`, `search`.
  - Mengembalikan grup modifier, daftar varian, dan relasi menu yang menggunakan modifier tersebut (*Shared Modifier Impact*).
- **`POST /api/modifiers/options/{id}/toggle`**
  - Mengubah status varian menjadi ON/OFF.
  - Menjalankan **Mandatory Modifier Validation**: jika seluruh varian dalam grup wajib berstatus OFF, sistem otomatis memicu peringatan kritis dan mencatatnya ke audit log.

### D. Modul Audit Log (PRD Seksi 14)
- **`GET /api/audit-logs`**
  - Parameter Query: `search`, `outlet`, `platform`, `actor`, `action_type`, `result`, `limit`, `offset`.
  - Memuat field audit: Waktu, Outlet, Saluran, Item, Jenis Objek, Status Sebelum, Status Diminta, Status Aktual, Aktor, Aksi, Hasil, Alasan, dan Catatan Reminder.

### E. Modul Staff Management (PRD Seksi 15)
- **`GET /api/staff`**
  - Menampilkan daftar staff, peran (*Owner, Store Manager, Supervisor, Cashier*), dan outlet yang ditugaskan.
- **`POST /api/staff`**
  - Menambahkan staff baru dan penugasan listing.
- **`POST /api/staff/{id}/revoke`**
  - **Pencabutan Akses Instan** (PRD Seksi 5.4): langsung mengubah status menjadi `revoked` dan membatalkan semua hak akses toggle.
- **`POST /api/staff/{id}/restore`**
  - Memulihkan hak akses staff.

### F. Modul Pengumpulan Harga Offline (Layar Mobile 1–5)
- **`GET /api/offline-price/session?token=...`**
  - Mengambil data sesi pengumpulan harga offline (Selesai 42 / 120, Sisa 78, pill platform, daftar baris menu).
- **`POST /api/offline-price/save-draft`**
  - Autosave draft pengisian harga ke database SQLite.
- **`POST /api/offline-price/submit`**
  - Finalisasi pengiriman harga (transisi ke Layar 3 Pengisian Berhasil), mencatat riwayat audit, dan mengunci sesi.
- **`GET /api/offline-price/pdf-summary`**
  - Mengunduh / mencetak dokumen resmi **Ringkasan Audit Harga Offline PDF** dengan stempel terverifikasi FoodMaster.
