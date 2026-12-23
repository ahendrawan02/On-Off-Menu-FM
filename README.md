# FoodMaster OFD Menu & Modifier Monitoring, Notification, and Remote Control System

**Versi:** 2.0 (PRD Konsolidasi)  
**Tipe Proyek:** Fullstack System (Frontend UI/UX Prototype + Backend PHP 8.4 REST API & SQLite)  
**Frontend:** Bootstrap 5, HTML5, CSS3, JavaScript (Vanilla JS)  
**Backend:** PHP 8.4 (kompatibel Laravel Herd), SQLite PDO, Controller-Service Pattern, RESTful API  
**Dokumentasi Backend Lengkap:** [BACKEND.md](BACKEND.md)  
**Panduan Migrasi Laravel Blade:** [BLADE_MIGRATION_GUIDE.md](BLADE_MIGRATION_GUIDE.md)  

---

## 📌 Ringkasan Eksekutif Produk

FoodMaster adalah sistem terpusat berbasis web untuk membantu pemilik bisnis F&B (*Owner*) dan tim operasional (*Staff*) memantau serta mengelola ketersediaan status menu dan modifier pada 3 platform Online Food Delivery (OFD) terkemuka: **GoFood**, **GrabFood**, dan **ShopeeFood**.

Produk menggabungkan tiga pilar kemampuan:
1. **Full Monitoring:** Memantau status aktual menu dan modifier per outlet dan platform secara *real-time*.
2. **Notification & Reminders:** Mengirimkan notifikasi dan pengingat WhatsApp kepada Owner ketika menu dinonaktifkan atau terjadi perubahan oleh staff/aplikasi OFD.
3. **Remote Control:** Memungkinkan Owner dan Staff berizin menyalakan (*ON*) atau mematikan (*OFF*) menu/modifier secara terpusat dari dashboard.

---

## 🎯 6 Modul Navigasi Utama (Sesuai PRD v2.0)

| No | Modul | File Prototype | Deskripsi & Fitur Utama Sesuai PRD |
| :---: | :--- | :--- | :--- |
| **1** | **Overview** | [`index.html`](index.html) | Dashboard eksekutif yang merangkum kondisi operasional seluruh outlet (Sambikerep, Gwalk, Northwest). Menampilkan metrik menu ON/OFF/PARTIAL, ketersediaan per platform (GoFood, GrabFood, ShopeeFood), dan status sinkronisasi aktual. |
| **2** | **Menu Monitoring** *(Prioritas 1)* | [`menu-monitoring.html`](menu-monitoring.html) | Pusat kontrol utama pemantauan menu. Pengelompokan lintas platform dalam outlet yang sama, penandaan status 5 tingkat (**ON, OFF, PARTIAL, SCHEDULED, UNKNOWN**), kontrol individual per platform, bulk action, dan modal setting reminder WhatsApp saat mematikan menu. |
| **3** | **Modifier Monitoring** | [`modifier-monitoring.html`](modifier-monitoring.html) | Pemantauan varian/topping, relasi *shared modifier* ke menu yang terdampak, serta peringatan validasi: *"Menu membutuhkan minimal 1 modifier aktif agar dapat dipesan."* (*Mandatory Modifier Validation*). |
| **4** | **Audit Log** | [`audit-log.html`](audit-log.html) | Riwayat kronologis lengkap pencatatan perubahan dengan kolom minimum: Waktu, Outlet, Platform, Objek, Status Sebelum, Status Diminta, Status Aktual, Aktor (*Owner, Staff, FoodMaster System Bot, atau Platform Langsung*), dan Hasil tindakan. |
| **5** | **Staff Management** | [`staff-management.html`](staff-management.html) | Pengelolaan staff, penugasan akses multi-outlet/listing, serta simulasi pencabutan akses instan (*revoke access*). |
| **6** | **Settings** | [`settings.html`](settings.html) | Pengaturan preferensi notifikasi WhatsApp Owner, interval reminder, dan konfigurasi integrasi platform OFD. |

---

## 🚦 Aturan Status & Logika Bisnis (PRD Section 9.4 & 9.5)

Sistem membedakan status ketersediaan secara tegas tanpa ambiguitas:

| Status | Indikator | Makna & Perilaku UX |
| :--- | :---: | :--- |
| **ON** | 🟢 Hijau | Semua listing menu pada platform dalam outlet terverifikasi **aktif**. |
| **OFF** | 🔴 Merah | Semua listing menu pada platform dalam outlet terverifikasi **nonaktif/habis**. |
| **PARTIAL** | 🟡 Kuning | Sebagian platform aktif dan sebagian nonaktif. **Tidak menggunakan toggle agregat tunggal yang ambigu**, melainkan tombol **[Aktifkan Semua]**, **[Nonaktifkan Semua]**, dan kontrol per-platform (*GoFood / GrabFood / ShopeeFood*). |
| **SCHEDULED** | 🟣 Ungu | Menu berstatus OFF karena jadwal operasional/ketersediaan platform (bukan karena kehabisan bahan atau lupa dinyalakan). |
| **UNKNOWN** | ⚪ Abu-abu | Status aktual belum dapat diverifikasi atau sinkronisasi platform gagal/tertunda. |

---

## 🏢 Isolasi Outlet & Batasan Scope (PRD Section 8)

1. **Outlet Scope:**
   - Outlet default mock data: **Sambikerep**, **Gwalk**, dan **Northwest** (serta opsi **All Outlet** untuk pemantauan agregat).
2. **Aturan Isolasi Ketat:**
   - Tindakan ON/OFF di Sambikerep **tidak boleh** memengaruhi Gwalk atau Northwest.
   - Kesamaan nama menu di outlet berbeda tidak menjadikan item tersebut satu objek.
   - Bulk action terisolasi di dalam outlet yang sedang dipilih.

---

## 🔔 Sistem Reminder WhatsApp (PRD Section 13)

Saat menu dimatikan (*OFF*), sistem menyediakan opsi reminder WhatsApp yang dikirimkan kepada Owner:
- **Default:** Reminder pertama setelah **1 jam**, lalu berulang setiap **1 jam** selama menu masih berstatus OFF.
- **Pilihan Kustom:** Reminder pertama setelah durasi yang dipilih (contoh: *2 jam, 4 jam, atau Besok Pagi 06:00 WIB*), lalu setiap 1 jam jika belum aktif.
- **Auto-Cancel:** Jika menu dinyalakan (*ON*) kembali sebelum jadwal tiba, reminder otomatis dibatalkan.

---

## 💻 Batasan Scope Pengembangan Saat Ini (PRD Section 21)

### ✅ WAJIB DIKERJAKAN PADA PROTOTYPE SAAT INI:
- Desain UI/UX berkualitas tinggi, profesional, dan bergaya *Desktop-first SaaS dashboard* menggunakan Bootstrap 5.
- Demonstrasi interaksi frontend lengkap menggunakan JavaScript dan `localStorage` (pencarian, filter, modal reminder, bulk actions, switch toggle).
- Struktur kode HTML terpisah rapi dengan komentar penanda komponen Blade.
- Mock data representatif untuk seluruh outlet, platform, menu, modifier, staff, dan audit log.

### 🚫 JANGAN DIKERJAKAN PADA TAHAP INI:
- Backend Laravel, Controller, Middleware, atau Service.
- Database SQL, Migration, atau Seeder.
- REST API atau endpoint server-side.
- Autentikasi / sesi login sungguhan.
- Integrasi API produksi GoFood, GrabFood, ShopeeFood.
- Integrasi WhatsApp gateway sungguhan.

---

## 🚀 Cara Menjalankan Prototype

1. **Jalankan via Browser Langsung:**
   Buka file [`index.html`](index.html) langsung dengan browser favorit Anda (Chrome, Safari, Edge, Firefox).

2. **Jalankan via Local HTTP Server:**
   ```bash
   python3 -m http.server 8080
   ```
   Buka browser di: **[http://localhost:8080](http://localhost:8080)**

---

## 📖 Dokumentasi Terkait
- **Dokumen PRD Lengkap (v2.0):** [`PRD.md`](PRD.md)
- **Panduan Migrasi ke Laravel Blade:** [`BLADE_MIGRATION_GUIDE.md`](BLADE_MIGRATION_GUIDE.md)
