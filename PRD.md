# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## FoodMaster OFD Menu & Modifier Monitoring, Notification, and Remote Control System

**Versi:** 2.0  
**Status:** Draft — konsolidasi pembahasan produk  
**Fase saat ini:** UI/UX dan frontend prototype saja  
**Frontend:** Bootstrap 5, HTML, CSS, JavaScript  
**Target backend fase berikutnya:** Laravel  

---

## 1. Executive Summary

FoodMaster akan mengembangkan sistem terpusat untuk membantu merchant memantau dan mengelola status menu serta modifier pada GoFood, GrabFood, dan ShopeeFood.

Produk ini ditujukan terutama bagi owner yang memiliki banyak outlet dan tidak dapat memeriksa setiap aplikasi OFD secara terus-menerus. Staff dapat menonaktifkan menu ketika bahan baku habis, tetapi terkadang lupa mengaktifkannya kembali setelah stok tersedia. Modifier yang dinonaktifkan juga dapat menyebabkan menu tidak dapat dipesan atau mengurangi pilihan pelanggan.

Produk menggabungkan tiga kemampuan utama:
1. **Monitoring:** memantau status aktual menu dan modifier.
2. **Notification:** memberi tahu owner ketika terjadi perubahan status atau kondisi yang perlu diperhatikan.
3. **Remote Control:** memungkinkan owner dan staff berizin mengubah status dari dashboard.

**Penting:** Pekerjaan saat ini hanya mencakup UI/UX dan frontend prototype. Tidak ada backend Laravel, database, API, autentikasi sungguhan, integrasi OFD, atau integrasi WhatsApp pada tahap ini.

---

## 2. Latar Belakang dan Problem Statement

Contoh merchant memiliki outlet Sambikerep, Gwalk, dan Northwest, masing-masing dengan listing pada beberapa platform OFD.

Masalah operasional:
- Owner harus memeriksa banyak outlet dan platform secara manual.
- Staff mematikan menu saat bahan baku habis, tetapi dapat lupa mengaktifkannya kembali.
- Owner tidak selalu mengetahui perubahan yang dilakukan staff.
- Modifier yang OFF dapat berdampak pada beberapa menu yang menggunakannya.
- Perubahan langsung melalui aplikasi OFD juga perlu terdeteksi dan tercatat.

**Problem statement:** Owner membutuhkan satu dashboard untuk mengetahui status aktual menu dan modifier per outlet/platform, menerima notifikasi perubahan, melakukan kontrol jarak jauh, serta menelusuri siapa yang melakukan perubahan.

---

## 3. Product Vision dan Tujuan

**Product promise: Full Monitoring + Notification + Remote Activation.**

Tujuan:
1. Memberikan visibilitas status menu dan modifier lintas platform.
2. Mengurangi durasi menu OFF karena terlupa diaktifkan kembali.
3. Mengurangi kebutuhan owner mengecek aplikasi OFD satu per satu.
4. Memungkinkan kontrol berdasarkan outlet dan platform.
5. Mencatat seluruh perubahan dalam audit log.
6. Memastikan owner mengetahui perubahan oleh owner, staff, atau sistem.
7. Menampilkan status aktual secara jujur, termasuk ketika belum dapat diverifikasi.

---

## 4. Non-Goals

Bukan ruang lingkup produk pada tahap ini:
- Pengelolaan stok bahan baku/inventory.
- Pengelolaan pesanan, pembayaran, atau keuangan.
- Perubahan harga/deskripsi menu sebagai fitur utama.
- Backend, database, API, autentikasi produksi, dan integrasi platform pada tahap prototype.
- Otomatisasi operasional di luar monitoring dan kontrol ketersediaan menu/modifier.

---

## 5. Target Users dan Roles

### 5.1 Owner
Memiliki akses penuh ke seluruh outlet dan listing miliknya. Dapat:
- Melihat monitoring seluruh outlet.
- Mengubah status menu dan modifier.
- Melakukan bulk action.
- Mengatur reminder.
- Melihat audit log dan riwayat.
- Mengelola staff dan penugasannya.
- Menerima notifikasi WhatsApp.

### 5.2 Staff
Diberi akses oleh owner. Dapat:
- Melihat outlet/listing yang ditugaskan.
- Memantau dan mengubah status ON/OFF pada ruang lingkup aksesnya.

Batasan:
- Tidak dapat mengakses listing yang tidak ditugaskan.
- Tidak menerima notifikasi WhatsApp.
- Tidak dapat mengatur akses staff lain kecuali kelak diberikan izin khusus.

### 5.3 FoodMaster System Bot
Aktor sistem untuk perubahan otomatis. Bukan pengguna manusia.

### 5.4 Aturan Penugasan
- Satu staff dapat ditugaskan ke banyak listing.
- Satu listing dapat memiliki banyak staff.
- Owner dapat menambah, mengubah, atau mencabut penugasan.
- Setelah akses dicabut, akses dan tindakan staff pada listing tersebut harus langsung ditolak, termasuk ketika sesi masih terbuka.

---

## 6. Platform

Platform yang ditargetkan:
- GoFood
- GrabFood
- ShopeeFood

Kemampuan membaca/mengubah status, struktur data, dan detail integrasi harus divalidasi bersama tim Tech. PRD ini tidak mengasumsikan endpoint atau kemampuan API yang belum dikonfirmasi.

---

## 7. Navigasi dan Modul

1. **Overview** — ringkasan kondisi operasional seluruh outlet yang dapat diakses.
2. **Menu Monitoring** — pemantauan dan kontrol menu per platform.
3. **Modifier Monitoring** — pemantauan dan kontrol modifier.
4. **Audit Log** — riwayat aktivitas dan hasil perubahan.
5. **Staff Management** — pengelolaan staff dan penugasan.
6. **Settings** — pengaturan aplikasi yang akan diperjelas pada tahap berikutnya.

*Menu Monitoring adalah halaman prioritas pertama yang harus diselesaikan dan divalidasi sebelum halaman lain.*

---

## 8. Outlet dan Listing Scope

- Pengguna dapat memilih outlet tertentu atau **All Outlet**.
- All Outlet digunakan untuk monitoring gabungan.
- Semua tindakan ON/OFF harus terikat pada outlet yang dipilih.
- Perubahan di Sambikerep tidak boleh memengaruhi Gwalk atau Northwest.
- Kesamaan nama menu di outlet berbeda tidak menjadikan item tersebut satu objek.
- Bulk action tidak boleh melewati batas outlet yang sedang dipilih.

---

## 9. Menu Monitoring

### 9.1 Informasi Daftar Menu
Tampilkan sekurang-kurangnya:
- Nama menu.
- Outlet.
- Platform.
- Status.
- Durasi OFF jika sedang OFF.
- Waktu verifikasi/sinkronisasi terakhir.
- Indikasi kegagalan atau status belum diketahui.

### 9.2 Search dan Filter
Search bar wajib tersedia untuk mencari nama menu. Sediakan filter minimal berdasarkan outlet, platform, dan status. Filter kategori dapat ditambahkan jika datanya tersedia.

### 9.3 Pengelompokan Lintas Platform
Pengelompokan hanya dilakukan dalam outlet yang sama. Nama dibandingkan secara case-insensitive, tetapi harus sama persis setelah perbedaan kapitalisasi diabaikan. Tidak boleh ada karakter atau kata yang hilang/bertambah.

| Platform | Nama | Hasil |
| :--- | :--- | :--- |
| GoFood | Nasi Putih | Grup yang sama |
| ShopeeFood | nasi putih | Grup yang sama |
| GrabFood | Nasi Pulen | Grup terpisah |

Setiap grup menampilkan label platform yang tersedia. Ketika grup dibuka, tampilkan status dan kontrol individual untuk setiap platform.

### 9.4 Status

| Status | Makna |
| :--- | :--- |
| **ON** | Semua item dalam cakupan grup terverifikasi aktif |
| **OFF** | Semua item dalam cakupan grup terverifikasi nonaktif |
| **PARTIAL** | Sebagian aktif dan sebagian nonaktif, atau hasil tindakan hanya berhasil sebagian |
| **SCHEDULED** | OFF karena jadwal ketersediaan |
| **UNKNOWN** | Status aktual belum dapat diverifikasi |

Status agregat harus dihitung dari status aktual per platform. Perintah yang baru dikirim bukan bukti bahwa status telah berubah.

### 9.5 Perilaku PARTIAL
Jangan tampilkan satu toggle agregat yang ambigu. Sediakan:
- **Aktifkan Semua**
- **Nonaktifkan Semua**
- **Kontrol individual per platform**
- **Rincian platform yang ON dan OFF**

### 9.6 Bulk Action
Pengguna dapat memilih beberapa menu dalam satu outlet untuk melakukan ON/OFF. Sebelum tindakan, tampilkan konfirmasi berisi jumlah item dan outlet yang terdampak. Pengaturan reminder yang dipilih berlaku untuk seluruh item terpilih. Hasil harus ditampilkan per item/platform, termasuk kegagalan parsial.

---

## 10. Modifier Monitoring

### 10.1 Informasi Daftar
Tampilkan nama modifier, outlet, platform, status, menu yang menggunakan modifier (jika relasi tersedia), durasi OFF, dan waktu sinkronisasi terakhir.

### 10.2 Pengelompokan
Mengikuti aturan menu: hanya dalam outlet yang sama dan nama harus sama persis dengan perbandingan case-insensitive. Kesamaan nama tidak membuktikan dua modifier memiliki relasi/objek yang sama. Relasi modifier dengan menu harus berasal dari struktur aktual platform/integrasi.

### 10.3 Shared Modifier
Jika satu modifier benar-benar digunakan oleh beberapa menu di outlet yang sama:
- Perubahan status harus mencerminkan dampaknya pada seluruh menu yang menggunakan modifier tersebut.
- Tampilkan menu yang terdampak jika relasinya tersedia.
- Jangan memengaruhi outlet lain.

### 10.4 Mandatory Modifier Validation
Jika menu ON tetapi seluruh pilihan dalam modifier group yang wajib dipilih berstatus OFF, tampilkan peringatan:
> **Peringatan:** Menu membutuhkan minimal 1 modifier aktif agar dapat dipesan.

Validasi hanya dilakukan jika struktur platform menyatakan modifier group tersebut wajib. Jangan mengasumsikan semua modifier bersifat wajib.

---

## 11. Actual State, Desired State, dan Sinkronisasi

**Actual State dari platform OFD adalah sumber kebenaran.**
- **Desired State:** status yang diminta pengguna atau automation.
- **Actual State:** status yang telah diverifikasi pada platform.

Jika pengguna meminta ON tetapi platform belum mengonfirmasi, UI tidak boleh langsung menampilkan ON sebagai status aktual.
- UNKNOWN tidak boleh disamakan dengan OFF.
- Tampilkan waktu verifikasi/sinkronisasi terakhir.
- Jika perubahan dilakukan langsung melalui aplikasi OFD, sistem mendeteksi pada sinkronisasi berikutnya, memperbarui dashboard, mencatat audit, dan memberi notifikasi kepada owner.
- Jika platform menyediakan identitas pelaku, catat identitasnya.
- Jika identitas tidak tersedia, gunakan label seperti *"Perubahan langsung dari platform — aktor tidak diketahui"*.
- Jika menu/modifier dihapus dari platform, perbarui daftar setelah sinkronisasi dan batalkan perintah tertunda untuk item tersebut.

---

## 12. Notification Requirements

### 12.1 Penerima
Notifikasi WhatsApp hanya dikirim kepada Owner. Staff tidak menerima notifikasi WhatsApp.

### 12.2 Peristiwa
Owner menerima notifikasi atas perubahan status yang terdeteksi, termasuk perubahan oleh:
- Owner.
- Staff.
- FoodMaster System Bot.
- System Automation.
- Perubahan langsung dari aplikasi OFD, jika terdeteksi.

### 12.3 Isi Notifikasi
Mencakup outlet, menu/modifier, platform, status sebelumnya, status terbaru, aktor, waktu, dan hasil tindakan.

### 12.4 Deduplikasi
Satu perubahan tidak boleh menghasilkan notifikasi berulang akibat polling, retry, atau event duplikat.

---

## 13. Reminder Requirements

Saat melakukan OFF, pengguna dapat menentukan waktu reminder secara opsional.
- **Jika tidak menentukan waktu khusus:** Reminder pertama setelah 1 jam; reminder berikutnya setiap 1 jam selama item tetap OFF.
- **Jika menentukan waktu khusus:** Reminder pertama mengikuti durasi yang dipilih; reminder berikutnya setiap 1 jam selama item tetap OFF.
- Jika item berubah ON sebelum reminder berikutnya, reminder terjadwal otomatis dibatalkan.
- Reminder hanya dikirim kepada Owner melalui WhatsApp.

---

## 14. Audit Log

Setiap perubahan status harus dicatat.

### 14.1 Data Minimum
- Tanggal dan waktu.
- Outlet.
- Platform.
- Nama menu/modifier.
- Jenis objek.
- Status sebelum.
- Status yang diminta (jika ada).
- Status aktual/hasil.
- Aktor (Owner, Staff, FoodMaster System Bot, atau Platform Langsung).
- Jenis tindakan.
- Hasil: berhasil, gagal, sebagian berhasil, atau belum terverifikasi.

### 14.2 Filter
Filter berdasarkan tanggal/periode, outlet, platform, item, aktor, tindakan, dan hasil.

---

## 15. Staff Management

Fungsi minimum:
- Melihat daftar staff.
- Menambahkan staff.
- Mengatur outlet/listing yang dapat diakses.
- Mengubah penugasan.
- Mencabut akses.
- Melihat status akses.

---

## 16. Aturan Ketersediaan Spesifik Platform

- **GoFood:** Mendukung pilihan Status Menu dan Tandai Habis.
- **GrabFood:** Pengaturan Availability Schedule / "Available for". Status OFF karena jadwal dibedakan dari OFF manual atau stock-out.
- **ShopeeFood:** Durasi Hari Ini, Selamanya, dan per jam. Stock-out sementara diatur per 1 jam.
- **Jadwal & Jam Operasional:** OFF karena jadwal ditandai SCHEDULED. Jika outlet tutup, OFF tidak otomatis dianggap masalah. Timezone mengikuti timezone outlet.

---

## 17. Command Execution, Retry, dan Partial Result

- Setiap perintah memiliki hasil: berhasil dan terverifikasi, gagal, sebagian berhasil (PARTIAL), atau masih diproses/belum terverifikasi.
- Pada bulk action yang berhasil sebagian, tampilkan status PARTIAL dan rincian keberhasilan (contoh: 2/3 platform).

---

## 18. Scheduled Status

Item OFF karena jadwal ditandai SCHEDULED. Item SCHEDULED tidak boleh disamakan dengan item yang terlupa diaktifkan.

---

## 19. Subscription and Access Lifecycle

Jika subscription merchant berakhir:
- Monitoring dihentikan.
- Automation dan remote action dihentikan.
- Akses bot ke platform dicabut dengan aman.

---

## 20. UX Requirements & Desain

Prinsip desain:
- **Desktop-first SaaS dashboard** dengan layout bersih, modern, dan profesional.
- Penandaan status tegas: **ON, OFF, PARTIAL, SCHEDULED, UNKNOWN**.
- Tidak ada toggle agregat yang ambigu pada status PARTIAL.
- Konfirmasi sebelum bulk action atau tindakan berdampak besar.
- State lengkap: **loading, empty, error, success, partial, scheduled, unknown**.
- Bahasa antarmuka: Bahasa Indonesia yang baku dan jelas.

Urutan prioritas pengerjaan desain:
1. Design System
2. Menu Monitoring
3. Modifier Monitoring
4. Overview
5. Audit Log
6. Staff Management
7. Settings

---

## 21. Scope Pengembangan Saat Ini

### 21.1 Yang Harus Dibuat Sekarang (Frontend Prototype):
- Seluruh halaman UI sesuai 6 modul utama.
- Design system dan reusable components Bootstrap 5.
- Mock data lengkap: outlet (Sambikerep, Gwalk, Northwest), platform (GoFood, GrabFood, ShopeeFood), menu, modifier, staff, dan audit log.
- Interaksi frontend interaktif dengan local state.
- Demonstrasi status: ON, OFF, PARTIAL, SCHEDULED, UNKNOWN, dan peringatan Mandatory Modifier.

### 21.2 Yang TIDAK Boleh Dibuat Sekarang:
- Backend Laravel.
- Database atau migration sungguhan.
- API / endpoint sungguhan.
- Autentikasi / login sungguhan.
- Integrasi OFD sungguhan.
- Integrasi WhatsApp sungguhan.

---

## 22. Prototype Acceptance Criteria

1. Seluruh halaman modul dapat dibuka melalui navigasi sidebar/topbar.
2. Menu Monitoring menampilkan outlet, platform, menu, status, search, dan filter.
3. Pengelompokan menu lintas platform dalam outlet yang sama.
4. Detail status per platform terlihat jelas.
5. Status PARTIAL menyediakan *Aktifkan Semua*, *Nonaktifkan Semua*, dan kontrol individual.
6. Bulk action menampilkan konfirmasi dan hasil simulasi.
7. Reminder durasi dapat dipilih saat melakukan OFF.
8. Modifier Monitoring menampilkan relasi shared modifier ke menu.
9. Peringatan Mandatory Modifier dapat didemonstrasikan.
10. Audit Log memiliki filter lengkap dan informasi aktor.
11. Staff Management menampilkan daftar penugasan dan aksi cabut akses.
12. Status UNKNOWN, SCHEDULED, PARTIAL, ON, dan OFF dapat dilihat dengan jelas.
