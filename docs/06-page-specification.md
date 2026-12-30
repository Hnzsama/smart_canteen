# Page Specification — Smart Canteen FEB

Dokumen ini mendeskripsikan seluruh halaman dalam sistem beserta komponen, rute Inertia React, layout, dan interaksinya.

---

## 1. Halaman Mahasiswa (Customer)

### 1.1 Halaman Katalog Kantin (`/catalog` atau `/`)
* **Rute / Component:** `resources/js/pages/customer/catalog/index.tsx`
* **Elemen:** Promo Banner Carousel, Live Search Bar, Chips Filter Kategori Global (*Makanan Utama*, *Minuman*, *Camilan*), Daftar Stand Kantin (Rating, Terlayani, Jam Operasional, Status Buka/Tutup, Badge **Support Cashless**), Grid Kartu Menu Hidangan, Floating Cart Bar.
* **Aksi:** Ketik pencarian, filter kategori, klik stand untuk detail, klik menu untuk detail/modal, klik checkout.

### 1.2 Halaman Detail Stand Tenant (`/{tenant:slug}`)
* **Rute / Component:** `resources/js/pages/customer/tenant-detail.tsx`
* **Elemen:** Header Banner Cover Stand, Foto Logo, Nama Stand, Jam Operasional, Nomor Telepon, Badge **Support Cashless**, Rating Bintang & Total Ulasan, Chips Kategori Internal Stand, Grid Menu Stand.

### 1.3 Halaman Checkout (`/checkout`)
* **Rute / Component:** `resources/js/pages/customer/checkout/index.tsx`
* **Elemen:** Rincian Item Stand Terpilih, Edit Jumlah / Hapus Item, Input Catatan Khusus, Ringkasan Pembayaran (Subtotal, Biaya Admin, Total Tagihan), Pilihan Metode Pembayaran (Sesuai kapabilitas stand: Cashless Midtrans jika `has_midtrans` aktif, dan Cash Tunai), Opsi Santap (*Dine In* / *Takeaway*), Tombol "Buat Pesanan".

### 1.4 Halaman Pembayaran & Sukses (`/orders/{order}/payment` & `/orders/{order}/success`)
* **Rute / Component:** `resources/js/pages/customer/orders/payment.tsx` & `resources/js/pages/customer/orders/success.tsx`
* **Elemen:**
  - **Cashless:** Instruksi pembayaran Virtual Account / QRIS dari Midtrans Core API, tombol salin VA/nominal, timer 10 menit, serta **auto-polling** status pembayaran setiap 2,5 detik.
  - **Tunai:** Pass Pengambilan Digital (Gambar QR Code besar, Kode Pengambilan `FEB-XXXX`, Hitung Mundur 15 Menit).
  - **Halaman Sukses:** Struk/invoice digital pesanan yang telah lunas beserta tombol unduh/lihat pesanan.

### 1.5 Halaman Live Order Tracker (`/orders/{order}`)
* **Rute / Component:** `resources/js/pages/customer/orders/show.tsx`
* **Elemen:** Visual Timeline Stepper 5-Tahap (`Menunggu Pembayaran` ➔ `Dibayar` ➔ `Diproses` ➔ `Siap Diambil` ➔ `Selesai`), Notifikasi Berkedip (*Pulsing Green*) saat Siap Di-pickup, Detail Item Pesanan, Audit Timestamps (`paid_at`, `processing_at`, `ready_at`, `completed_at`).

### 1.6 Halaman Riwayat Pesanan & Favorit (`/orders`, `/orders/history`, `/favorites`, `/menu/{menu}`)
* **Rute / Component:** `resources/js/pages/customer/orders/index.tsx`, `customer/orders/history.tsx`, `customer/favorites.tsx`, `customer/menu-detail.tsx`
* **Elemen:** Tab *Pesanan Aktif* vs *Riwayat Selesai*, Kartu Transaksi, Invoice Digital, Tombol *Beri Ulasan*, Tombol *Pesan Lagi*, Daftar Menu Favorit, dan Halaman Detail Menu.

### 1.7 Halaman Pengaturan Akun (`/settings/*`)
* **Rute / Component:** `resources/js/pages/settings/profile.tsx`, `security.tsx`, `appearance.tsx`
* **Elemen:** Form Edit Profil & Foto Avatar, Form Ubah Password, Panel Two-Factor Authentication (2FA), Saklar Mode Gelap / Mode Terang.

---

## 2. Halaman Tenant (Pemilik Stand)

### 2.1 Tenant Dashboard (`/tenant/dashboard`)
* **Rute / Component:** `resources/js/pages/tenant/dashboard.tsx`
* **Elemen:** Metric Card (Omset Hari Ini, Pesanan Masuk, Rasio Bayar), Quick Saklar *Status Buka/Tutup Stand*, Grafik Penjualan, Tabel Preview Pesanan Terbaru.

### 2.2 Kelola Pesanan & Kitchen Kanban Board (`/tenant/orders`)
* **Rute / Component:** `resources/js/pages/tenant/orders.tsx`
* **Elemen:** Tab Status Pesanan (*Masuk*, *Diproses*, *Siap Diambil*), Papan Kanban Dapur, Tombol Aksi Cepat (`🍳 Mulai Proses`, `🔔 Siap Diambil`, `✅ Tandai Selesai`), Detail Item & Catatan Pembeli.

### 2.3 Cash QR Code Scanner & Verifier (`/tenant/verify-payment`)
* **Rute / Component:** `resources/js/pages/tenant/verify-payment.tsx`
* **Elemen:** Pemindai Kamera QR Code, Kolom Input Teks Kode `FEB-XXXX`, Kartu Ringkasan Tagihan Pembeli, Tombol "💵 Konfirmasi Pembayaran Tunai".

### 2.4 Manajemen Kategori & Menu (`/tenant/menus`, `/tenant/categories`)
* **Rute / Component:** `resources/js/pages/tenant/menus.tsx`, `menus/create.tsx`, `menus/edit.tsx`, `categories.tsx`
* **Elemen:** Tabel Data Kategori & Menu, Form Tambah/Edit Menu (Foto, Nama, Harga, Varian, Tag Best Seller, Estimasi Waktu), Saklar Stok Instant (*Available/Out of Stock*), Action Soft Delete & Restore dari Sampah.

### 2.5 Halaman Ulasan & Pengaturan Stand (`/tenant/ratings`, `/tenant/settings`)
* **Rute / Component:** `resources/js/pages/tenant/ratings.tsx`, `settings.tsx`
* **Elemen:** Daftar Ulasan Bintang & Komentar Pembeli, Form Edit Profile Stand (Banner Cover, Logo, Telepon, Jam Operasional), dan Form Kredensial Midtrans Multi-Tenant (Merchant ID, Client Key, Server Key, Mode Sandbox/Production, Toggle Aktif Cashless).

---

## 3. Halaman Admin (Administrator System)

### 3.1 Admin Metric Dashboard (`/admin/dashboard`)
* **Rute / Component:** `resources/js/pages/admin/dashboard.tsx`
* **Elemen:** Metric Cards (Total Omset Kantin, Volume Transaksi, Stand Aktif, Total User), Grafik Penjualan Harian, Combobox Filter Tenant.

### 3.2 Master Data Stand Tenant (`/admin/tenants`)
* **Rute / Component:** `resources/js/pages/admin/tenants.tsx`
* **Elemen:** Data Table Stand Tenant, Modal Tambah/Edit Stand, Dialog Non-aktifkan Stand, Soft Delete & Restore.

### 3.3 Master Data Pengguna & Role (`/admin/users`)
* **Rute / Component:** `resources/js/pages/admin/users.tsx`
* **Elemen:** Data Table User, Modal Tambah User, Dialog Ubah Role (*Mahasiswa*, *Tenant*, *Admin*), Soft Delete & Restore.

### 3.4 Monitoring Pesanan Global (`/admin/orders`)
* **Rute / Component:** `resources/js/pages/admin/orders.tsx`
* **Elemen:** Data Table Transaksi Global Kantin, Filter Tanggal & Stand, Dialog Detail Invoice.

### 3.5 Pengaturan Pembayaran & Biaya (`/admin/payment-settings`)
* **Rute / Component:** `resources/js/pages/admin/payment-settings/index.tsx`
* **Elemen:** Daftar Saluran Pembayaran Aktif (VA Bank & E-Wallet/QRIS) beserta biaya admin saluran, dan Input Biaya Layanan Aplikasi Global (App Fee).

### 3.6 Manajemen Kategori Global (`/admin/categories`)
* **Rute / Component:** `resources/js/pages/admin/categories.tsx`
* **Elemen:** Data Table Kategori Menu, Modal Tambah/Edit/Hapus Kategori.
