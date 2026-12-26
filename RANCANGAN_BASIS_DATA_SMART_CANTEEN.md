# LAPORAN RANCANGAN BASIS DATA SISTEM SMART CANTEEN
**Mata Kuliah:** Basis Data Lanjut  
**Topik:** Smart Canteen FEB (Sistem Pemesanan & Pengelolaan Kantin Multi-Tenant Kampus)  
**Database Engine:** MySQL / MariaDB (InnoDB Storage Engine)  
**Kesesuaian Sumber:** Diselaraskan penuh dengan Skema Data Model Aktif (`docs/08-data-model-full.md`)

---

## 1. Deskripsi Topik & Ruang Lingkup Sistem

**Smart Canteen FEB** adalah platform terpadu pemesanan dan transaksi digital multi-tenant pada area kantin Fakultas Ekonomi dan Bisnis. Sistem ini menghubungkan tiga pemangku kepentingan utama:
1. **Mahasiswa (Customer)**: Melakukan penelusuran menu lintas stand kantin, memfilter berdasarkan kategori global maupun lokal stand, melakukan pemesanan (*dine in* / *takeaway*), membayar secara nontunai (*cashless* via Payment Gateway Midtrans / QRIS) maupun tunai (*cash* di kasir), serta memantau progres pesanan secara *real-time* berbasis kode pengambilan (*pickup code*).
2. **Pengelola Stand (*Tenant*)**: Mengelola operasional stand secara mandiri (*multi-tenant*), mempublikasikan katalog menu, menetapkan status buka/tutup stand, memproses antrean pesanan, dan menerima ulasan/rating pelanggan.
3. **Administrator Kantin**: Mengawasi seluruh tenant, mengatur kebijakan biaya layanan aplikasi (*app fee*), konfigurasi saluran pembayaran, dan monitoring perputaran omzet.

### Karakteristik & Kebutuhan Khusus Basis Data:
- **Multi-Tenant Architecture**: Setiap pesanan dan kategori diisolasi berdasarkan identitas tenant (`tenant_id`).
- **Snapshot Data Pattern**: Pada tabel transaksi rincian pesanan (`order_items`), nama menu dan harga satuan disalin secara permanen (*snapshot*) untuk menjaga integritas data historis dari fluktuasi perubahan harga menu di masa depan.
- **Audit Trail & Soft Deletes**: Implementasi atribut `deleted_at` pada seluruh entitas kunci untuk mencegah kehilangan riwayat transaksi finansial akibat ketidaksengajaan penghapusan akun, stand, atau menu.
- **Manajemen Otoritas Berbasis Peran (RBAC)**: Menggunakan tabel kontrol akses terstandarisasi (*Role-Based Access Control*) untuk membedakan hak akses mahasiswa, staf tenant, dan admin fakultas.

---

## 2. Taksonomi Entitas & Relasi Antar Tabel

Sistem basis data dirancang secara modular dan menyeluruh mencakup entitas domain bisnis inti serta modul pendukung:

### 2.1 Entitas Domain Bisnis (10 Tabel Utama)
| No | Nama Tabel | Kategori | Keterangan Fungsional |
| :-: | :--- | :--- | :--- |
| 1 | `users` | Master Pengguna | Menyimpan akun pengguna (Mahasiswa, Tenant, Admin) beserta 2FA dan Soft Deletes |
| 2 | `tenants` | Master Stand | Profil stand kantin, jam operasional, status buka/tutup, dan rating akumulatif |
| 3 | `categories` | Master Klasifikasi | Kategori menu internal yang dikelola oleh masing-masing tenant |
| 4 | `menus` | Master Katalog | Menu hidangan, kategori global (*makanan, minuman, camilan*), opsi varian JSON, promo |
| 5 | `orders` **(Tabel Utama)** | Transaksi Utama | Transaksi pesanan, breakdown biaya (subtotal, app fee, channel fee), kode QR/pickup, status alur |
| 6 | `order_items` | Rincian Transaksi | Detail item pesanan berkonsep *snapshot data* (nama menu & harga historis tetap) |
| 7 | `tenant_ratings` | Ulasan & Reputasi | Penilaian bintang (skala 1–5 ⭐) dan testimoni mahasiswa terhadap stand dan pesanan |
| 8 | `favorites` | Personalisasi | Daftar menu hidangan yang di-bookmark oleh mahasiswa |
| 9 | `payment_methods`| Konfigurasi Transaksi | Master saluran pembayaran (*cash*, *bca_va*, *qris*, *gopay*) beserta besaran fee |
| 10 | `app_settings` | Parameter Global | Konfigurasi parameter operasional aplikasi (misal: besaran nominal `app_fee`) |

### 2.2 Entitas Otoritas & Akses (Spatie RBAC - 5 Tabel)
| No | Nama Tabel | Kategori | Keterangan Fungsional |
| :-: | :--- | :--- | :--- |
| 11 | `roles` | Otoritas RBAC | Master peran pengguna (`student`, `tenant`, `admin`) |
| 12 | `permissions` | Otoritas RBAC | Master hak izin spesifik fitur sistem |
| 13 | `model_has_roles` | Relasi Pivot RBAC | Pemetaan polimorfik relasi pengguna (`users`) terhadap peran |
| 14 | `model_has_permissions` | Relasi Pivot RBAC | Pemetaan hak akses langsung ke pengguna |
| 15 | `role_has_permissions` | Relasi Pivot RBAC | Pemetaan hak izin yang melekat pada masing-masing peran |

---

## 3. Entity Relationship Diagram (ERD)

Berikut adalah visualisasi ERD lengkap yang diselaraskan dengan spesifikasi arsitektur data sistem Smart Canteen FEB:

```mermaid
erDiagram
    %% Hubungan Pengguna & Stand
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ FAVORITES : "bookmarks"
    USERS ||--o{ TENANT_RATINGS : "writes_reviews"
    USERS |o--o| TENANTS : "manages"

    %% Hubungan Modul Katalog & Penjualan Stand
    TENANTS ||--o{ MENUS : "sells"
    TENANTS ||--o{ CATEGORIES : "groups"
    TENANTS ||--o{ ORDERS : "receives"
    TENANTS ||--o{ TENANT_RATINGS : "rated"
    CATEGORIES ||--o{ MENUS : "classifies"
    MENUS ||--o{ ORDER_ITEMS : "ordered_in"
    MENUS ||--o{ FAVORITES : "is_favorited"

    %% Hubungan Transaksi & Rincian Pesanan
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ TENANT_RATINGS : "rated_in"
    PAYMENT_METHODS ||--o{ ORDERS : "channels"

    %% Hubungan Otoritas Spatie RBAC
    ROLES ||--o{ ROLE_HAS_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_HAS_PERMISSIONS : "assigned"
    ROLES ||--o{ MODEL_HAS_ROLES : "assigned_to"
    PERMISSIONS ||--o{ MODEL_HAS_PERMISSIONS : "assigned_to"
    USERS ||--o{ MODEL_HAS_ROLES : "has_roles"
    USERS ||--o{ MODEL_HAS_PERMISSIONS : "has_perms"

    USERS {
        bigint id PK
        string name
        string email UK
        string password
        bigint tenant_id FK
        text two_factor_secret
        timestamp deleted_at
        timestamp created_at
    }

    TENANTS {
        bigint id PK
        string name
        string slug UK
        text description
        string phone
        string opening_hours
        boolean is_active
        boolean is_open
        decimal rating
        int reviews_count
        timestamp deleted_at
    }

    CATEGORIES {
        bigint id PK
        bigint tenant_id FK
        string name
        string slug
    }

    MENUS {
        bigint id PK
        bigint tenant_id FK
        bigint category_id FK
        string global_category
        string name
        decimal price
        decimal original_price
        boolean is_available
        boolean is_recommended
        int estimated_time
        json options
        timestamp deleted_at
    }

    ORDERS {
        bigint id PK
        string order_number UK
        string pickup_code UK
        bigint user_id FK
        bigint tenant_id FK
        decimal subtotal_amount
        decimal app_fee
        decimal channel_fee
        decimal total_amount
        string payment_method
        string payment_channel_code
        json payment_details
        string dining_option
        string payment_status
        string status
        string snap_token
        text notes
        timestamp paid_at
        timestamp processing_at
        timestamp ready_at
        timestamp completed_at
        timestamp deleted_at
    }

    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint menu_id FK
        string menu_name
        decimal price
        int quantity
        json options
        text note
        decimal subtotal
    }

    TENANT_RATINGS {
        bigint id PK
        bigint tenant_id FK
        bigint user_id FK
        bigint order_id FK
        tinyint rating
        text comment
    }

    FAVORITES {
        bigint id PK
        bigint user_id FK
        bigint menu_id FK
    }

    PAYMENT_METHODS {
        bigint id PK
        string code UK
        string name
        enum category
        enum fee_type
        decimal fee_amount
        boolean is_active
    }

    APP_SETTINGS {
        bigint id PK
        string key UK
        text value
        string label
    }

    ROLES {
        bigint id PK
        string name UK
        string guard_name
    }

    PERMISSIONS {
        bigint id PK
        string name UK
        string guard_name
    }

    MODEL_HAS_ROLES {
        bigint role_id PK,FK
        string model_type PK
        bigint model_id PK
    }

    MODEL_HAS_PERMISSIONS {
        bigint permission_id PK,FK
        string model_type PK
        bigint model_id PK
    }

    ROLE_HAS_PERMISSIONS {
        bigint permission_id PK,FK
        bigint role_id PK,FK
    }
```

---

## 4. Skrip Data Definition Language (DDL) Lengkap

Skrip DDL berikut mencakup pembuatan database, tabel-tabel domain lengkap, tipe data presisi, `PRIMARY KEY`, `FOREIGN KEY` dengan batasan `ON UPDATE CASCADE` dan `ON DELETE CASCADE / SET NULL / RESTRICT`, `NOT NULL`, `DEFAULT`, `UNIQUE`, serta `INDEX` komposit sesuai spesifikasi resmi migrasi Smart Canteen:

```sql
-- 1. Inisialisasi Database
CREATE DATABASE IF NOT EXISTS `smart_canteen`
DEFAULT CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE `smart_canteen`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `role_has_permissions`;
DROP TABLE IF EXISTS `model_has_permissions`;
DROP TABLE IF EXISTS `model_has_roles`;
DROP TABLE IF EXISTS `permissions`;
DROP TABLE IF EXISTS `roles`;
DROP TABLE IF EXISTS `app_settings`;
DROP TABLE IF EXISTS `payment_methods`;
DROP TABLE IF EXISTS `favorites`;
DROP TABLE IF EXISTS `tenant_ratings`;
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `menus`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `tenants`;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. TABEL: tenants (Profil Stand Kantin FEB)
-- ============================================================================
CREATE TABLE `tenants` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `image` VARCHAR(255) NULL,
    `banner_image` VARCHAR(255) NULL,
    `logo_image` VARCHAR(255) NULL,
    `phone` VARCHAR(255) NULL,
    `opening_hours` VARCHAR(255) NULL DEFAULT '08:00 - 17:00',
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `is_open` TINYINT(1) NOT NULL DEFAULT 1,
    `rating` DECIMAL(3, 2) NOT NULL DEFAULT 5.00,
    `reviews_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_tenants` PRIMARY KEY (`id`),
    CONSTRAINT `uk_tenants_slug` UNIQUE (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. TABEL: users (Akun Mahasiswa, Pengelola Stand, dan Administrator)
-- ============================================================================
CREATE TABLE `users` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `email_verified_at` TIMESTAMP NULL DEFAULT NULL,
    `password` VARCHAR(255) NOT NULL,
    `tenant_id` BIGINT UNSIGNED NULL,
    `two_factor_secret` TEXT NULL,
    `two_factor_recovery_codes` TEXT NULL,
    `two_factor_confirmed_at` TIMESTAMP NULL DEFAULT NULL,
    `remember_token` VARCHAR(100) NULL DEFAULT NULL,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_users` PRIMARY KEY (`id`),
    CONSTRAINT `uk_users_email` UNIQUE (`email`),
    CONSTRAINT `fk_users_tenant` FOREIGN KEY (`tenant_id`)
        REFERENCES `tenants` (`id`)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. TABEL: categories (Kategori Menu Lokal per Stand)
-- ============================================================================
CREATE TABLE `categories` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_categories` PRIMARY KEY (`id`),
    CONSTRAINT `uk_categories_tenant_slug` UNIQUE (`tenant_id`, `slug`),
    CONSTRAINT `fk_categories_tenant` FOREIGN KEY (`tenant_id`)
        REFERENCES `tenants` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. TABEL: menus (Katalog Hidangan Makanan & Minuman Stand)
-- ============================================================================
CREATE TABLE `menus` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `category_id` BIGINT UNSIGNED NULL,
    `global_category` VARCHAR(255) NOT NULL DEFAULT 'makanan',
    `name` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `original_price` DECIMAL(12, 2) NULL DEFAULT NULL,
    `image` VARCHAR(255) NULL,
    `is_available` TINYINT(1) NOT NULL DEFAULT 1,
    `is_recommended` TINYINT(1) NOT NULL DEFAULT 0,
    `estimated_time` INT NOT NULL DEFAULT 15,
    `options` JSON NULL,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_menus` PRIMARY KEY (`id`),
    CONSTRAINT `fk_menus_tenant` FOREIGN KEY (`tenant_id`)
        REFERENCES `tenants` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_menus_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. TABEL UTAMA: orders (Transaksi Pemesanan Makanan & Minuman)
-- ============================================================================
CREATE TABLE `orders` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_number` VARCHAR(255) NOT NULL,
    `pickup_code` VARCHAR(255) NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `subtotal_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `app_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `channel_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12, 2) NOT NULL,
    `payment_method` VARCHAR(255) NOT NULL DEFAULT 'cashless',
    `payment_channel_code` VARCHAR(255) NULL DEFAULT NULL,
    `payment_details` JSON NULL,
    `dining_option` VARCHAR(255) NOT NULL DEFAULT 'dine_in',
    `payment_status` VARCHAR(255) NOT NULL DEFAULT 'unpaid',
    `status` VARCHAR(255) NOT NULL DEFAULT 'pending',
    `snap_token` VARCHAR(255) NULL DEFAULT NULL,
    `notes` TEXT NULL,
    `paid_at` TIMESTAMP NULL DEFAULT NULL,
    `processing_at` TIMESTAMP NULL DEFAULT NULL,
    `ready_at` TIMESTAMP NULL DEFAULT NULL,
    `completed_at` TIMESTAMP NULL DEFAULT NULL,
    `deleted_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_orders` PRIMARY KEY (`id`),
    CONSTRAINT `uk_orders_order_number` UNIQUE (`order_number`),
    CONSTRAINT `uk_orders_pickup_code` UNIQUE (`pickup_code`),
    CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_orders_tenant` FOREIGN KEY (`tenant_id`)
        REFERENCES `tenants` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. TABEL: order_items (Detail Rincian Item Pesanan - Snapshot Pattern)
-- ============================================================================
CREATE TABLE `order_items` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `menu_id` BIGINT UNSIGNED NULL,
    `menu_name` VARCHAR(255) NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `quantity` INT UNSIGNED NOT NULL,
    `options` JSON NULL,
    `note` TEXT NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_order_items` PRIMARY KEY (`id`),
    CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`)
        REFERENCES `orders` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_order_items_menu` FOREIGN KEY (`menu_id`)
        REFERENCES `menus` (`id`)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. TABEL: tenant_ratings (Penilaian Bintang & Ulasan Mahasiswa)
-- ============================================================================
CREATE TABLE `tenant_ratings` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `order_id` BIGINT UNSIGNED NULL,
    `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
    `comment` TEXT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_tenant_ratings` PRIMARY KEY (`id`),
    CONSTRAINT `fk_tenant_ratings_tenant` FOREIGN KEY (`tenant_id`)
        REFERENCES `tenants` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_tenant_ratings_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_tenant_ratings_order` FOREIGN KEY (`order_id`)
        REFERENCES `orders` (`id`)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 8. TABEL: favorites (Daftar Menu Favorit Bookmark Mahasiswa)
-- ============================================================================
CREATE TABLE `favorites` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `menu_id` BIGINT UNSIGNED NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_favorites` PRIMARY KEY (`id`),
    CONSTRAINT `uk_favorites_user_menu` UNIQUE (`user_id`, `menu_id`),
    CONSTRAINT `fk_favorites_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_favorites_menu` FOREIGN KEY (`menu_id`)
        REFERENCES `menus` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 9. TABEL: payment_methods (Konfigurasi Saluran & Biaya Admin Gateway)
-- ============================================================================
CREATE TABLE `payment_methods` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(255) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `category` ENUM('bank_transfer', 'ewallet') NOT NULL DEFAULT 'bank_transfer',
    `logo` VARCHAR(255) NULL,
    `fee_type` ENUM('fixed', 'percentage') NOT NULL DEFAULT 'fixed',
    `fee_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `is_active` TINYINT(1) NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_payment_methods` PRIMARY KEY (`id`),
    CONSTRAINT `uk_payment_methods_code` UNIQUE (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 10. TABEL: app_settings (Konfigurasi Parameter Aplikasi Global)
-- ============================================================================
CREATE TABLE `app_settings` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(255) NOT NULL,
    `value` TEXT NULL,
    `label` VARCHAR(255) NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_app_settings` PRIMARY KEY (`id`),
    CONSTRAINT `uk_app_settings_key` UNIQUE (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 11. TABEL: roles (Spatie RBAC - Definisi Peran)
-- ============================================================================
CREATE TABLE `roles` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `guard_name` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_roles` PRIMARY KEY (`id`),
    CONSTRAINT `uk_roles_name_guard` UNIQUE (`name`, `guard_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 12. TABEL: permissions (Spatie RBAC - Definisi Hak Izin)
-- ============================================================================
CREATE TABLE `permissions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `guard_name` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP NULL DEFAULT NULL,
    `updated_at` TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT `pk_permissions` PRIMARY KEY (`id`),
    CONSTRAINT `uk_permissions_name_guard` UNIQUE (`name`, `guard_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 13. TABEL: model_has_roles (Spatie RBAC - Pivot Peran ke Model User)
-- ============================================================================
CREATE TABLE `model_has_roles` (
    `role_id` BIGINT UNSIGNED NOT NULL,
    `model_type` VARCHAR(255) NOT NULL,
    `model_id` BIGINT UNSIGNED NOT NULL,
    CONSTRAINT `pk_model_has_roles` PRIMARY KEY (`role_id`, `model_id`, `model_type`),
    INDEX `idx_model_has_roles_model` (`model_id`, `model_type`),
    CONSTRAINT `fk_model_has_roles_role` FOREIGN KEY (`role_id`)
        REFERENCES `roles` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 14. TABEL: model_has_permissions (Spatie RBAC - Pivot Izin Langsung)
-- ============================================================================
CREATE TABLE `model_has_permissions` (
    `permission_id` BIGINT UNSIGNED NOT NULL,
    `model_type` VARCHAR(255) NOT NULL,
    `model_id` BIGINT UNSIGNED NOT NULL,
    CONSTRAINT `pk_model_has_permissions` PRIMARY KEY (`permission_id`, `model_id`, `model_type`),
    INDEX `idx_model_has_permissions_model` (`model_id`, `model_type`),
    CONSTRAINT `fk_model_has_permissions_permission` FOREIGN KEY (`permission_id`)
        REFERENCES `permissions` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 15. TABEL: role_has_permissions (Spatie RBAC - Pivot Izin ke Peran)
-- ============================================================================
CREATE TABLE `role_has_permissions` (
    `permission_id` BIGINT UNSIGNED NOT NULL,
    `role_id` BIGINT UNSIGNED NOT NULL,
    CONSTRAINT `pk_role_has_permissions` PRIMARY KEY (`permission_id`, `role_id`),
    CONSTRAINT `fk_role_has_permissions_permission` FOREIGN KEY (`permission_id`)
        REFERENCES `permissions` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT `fk_role_has_permissions_role` FOREIGN KEY (`role_id`)
        REFERENCES `roles` (`id`)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. Skrip Data Manipulation Language (DML) & 50 Baris Data pada Tabel Utama

### 5.1 Data Master Referensi (Roles, Settings, Methods, Tenants, Users, Categories, Menus)

```sql
-- 1. Insert Data Otoritas RBAC
INSERT INTO `roles` (`id`, `name`, `guard_name`, `created_at`, `updated_at`) VALUES
(1, 'admin', 'web', NOW(), NOW()),
(2, 'tenant', 'web', NOW(), NOW()),
(3, 'student', 'web', NOW(), NOW());

-- 2. Insert Data Konfigurasi Aplikasi & Metode Pembayaran
INSERT INTO `app_settings` (`id`, `key`, `value`, `label`, `created_at`, `updated_at`) VALUES
(1, 'app_fee', '1000', 'Biaya Layanan Aplikasi per Transaksi (Rp)', NOW(), NOW()),
(2, 'midtrans_mode', 'sandbox', 'Lingkungan Midtrans Gateway', NOW(), NOW());

INSERT INTO `payment_methods` (`id`, `code`, `name`, `category`, `fee_type`, `fee_amount`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 'cash', 'Tunai di Kasir', 'bank_transfer', 'fixed', 0.00, 1, NOW(), NOW()),
(2, 'qris', 'QRIS Dinamis (GoPay, OVO, ShopeePay)', 'ewallet', 'percentage', 0.00, 1, NOW(), NOW()),
(3, 'bca_va', 'BCA Virtual Account', 'bank_transfer', 'fixed', 4000.00, 1, NOW(), NOW()),
(4, 'gopay', 'GoPay Direct Gateway', 'ewallet', 'fixed', 1000.00, 1, NOW(), NOW()),
(5, 'shopeepay', 'ShopeePay Direct Gateway', 'ewallet', 'fixed', 1000.00, 1, NOW(), NOW());

-- 3. Insert Master Tenants (Stand Kantin FEB)
INSERT INTO `tenants` (`id`, `name`, `slug`, `description`, `phone`, `opening_hours`, `is_active`, `is_open`, `rating`, `reviews_count`, `created_at`, `updated_at`) VALUES
(1, 'Kantin Bu Siti FEB', 'kantin-bu-siti-feb', 'Spesialis aneka masakan ramesan, ayam geprek & lauk pauk rumahan', '081234567890', '08:00 - 16:30', 1, 1, 4.90, 142, NOW(), NOW()),
(2, 'Dapur Nusantara FEB', 'dapur-nusantara-feb', 'Masakan tradisional Jawa, rawon, soto ayam, dan gudeg komplit', '081234567891', '08:00 - 17:00', 1, 1, 4.85, 98, NOW(), NOW()),
(3, 'Kopi & Minuman Segar FEB', 'kopi-minuman-feb', 'Kopi susu aren signature, jus buah murni, matcha latte, dan mocktail', '081234567892', '07:30 - 18:00', 1, 1, 4.95, 230, NOW(), NOW()),
(4, 'Bakso & Mie Ayam Mas Dono', 'bakso-mie-ayam-mas-dono', 'Bakso urat sapi asli, mie ayam pangsit basah dan krispi', '081234567893', '08:30 - 17:00', 1, 1, 4.75, 115, NOW(), NOW());

-- 4. Insert Master Users (Admin, Staf Stand, dan Mahasiswa)
INSERT INTO `users` (`id`, `name`, `email`, `password`, `tenant_id`, `created_at`, `updated_at`) VALUES
(1, 'Admin Kantin FEB', 'admin@feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(2, 'Bu Siti (Kasir)', 'tenant@feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', 1, NOW(), NOW()),
(3, 'Mas Dono (Kasir)', 'bakso@feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', 4, NOW(), NOW()),
(4, 'Ahmad Mahasiswa FEB', 'mahasiswa@feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(5, 'Budi Santoso', 'budi@feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(6, 'Siti Nurhaliza', 'mhs3@student.feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(7, 'Rizky Ramadhan', 'mhs4@student.feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(8, 'Putri Ayu Lestari', 'mhs5@student.feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(9, 'Dimas Anggara', 'mhs6@student.feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW()),
(10, 'Tiara Andini', 'mhs7@student.feb.ac.id', '$2y$12$eN0HD5vNiosYhjNIr29JjAXGELCeDgC6ZH/1ZRNln5g', NULL, NOW(), NOW());

-- Mapping Roles Pengguna
INSERT INTO `model_has_roles` (`role_id`, `model_type`, `model_id`) VALUES
(1, 'App\\Models\\User', 1),
(2, 'App\\Models\\User', 2),
(2, 'App\\Models\\User', 3),
(3, 'App\\Models\\User', 4),
(3, 'App\\Models\\User', 5),
(3, 'App\\Models\\User', 6),
(3, 'App\\Models\\User', 7),
(3, 'App\\Models\\User', 8),
(3, 'App\\Models\\User', 9),
(3, 'App\\Models\\User', 10);

-- 5. Insert Master Categories
INSERT INTO `categories` (`id`, `tenant_id`, `name`, `slug`, `created_at`, `updated_at`) VALUES
(1, 1, 'Makanan Berat', 'makanan-berat-bu-siti', NOW(), NOW()),
(2, 1, 'Lauk & Sayuran', 'lauk-sayuran-bu-siti', NOW(), NOW()),
(3, 2, 'Menu Nusantara', 'menu-nusantara-dapur', NOW(), NOW()),
(4, 3, 'Kopi Susu Signature', 'kopi-susu-signature', NOW(), NOW()),
(5, 3, 'Jus & Minuman Dingin', 'jus-minuman-dingin', NOW(), NOW()),
(6, 4, 'Bakso & Mie Ayam', 'bakso-mie-ayam', NOW(), NOW());

-- 6. Insert Master Menus
INSERT INTO `menus` (`id`, `tenant_id`, `category_id`, `global_category`, `name`, `description`, `price`, `original_price`, `is_available`, `is_recommended`, `estimated_time`, `options`, `created_at`, `updated_at`) VALUES
(1, 1, 1, 'makanan', 'Nasi Ayam Geprek Sambal Korek', 'Nasi putih dengan fillet ayam krispi digeprek sambal korek gurih pedas', 16000.00, 18000.00, 1, 1, 12, '{"level": ["sedang", "pedas", "extra pedas"]}', NOW(), NOW()),
(2, 1, 1, 'makanan', 'Nasi Rames Telur Balado', 'Nasi rames sayur buncis, orek tempe manis gurih, dan telur bumbu balado', 14000.00, NULL, 1, 0, 10, NULL, NOW(), NOW()),
(3, 1, 2, 'camilan', 'Tahu & Tempe Bacem Legit', 'Sepasang tahu dan tempe ungkep bacem bumbu ketumbar gula kelapa', 4000.00, NULL, 1, 0, 5, NULL, NOW(), NOW()),
(4, 2, 3, 'makanan', 'Soto Ayam Lamongan Komplit', 'Soto ayam kuah kaldu kuning koya gurih disajikan dengan bihun dan seledri', 18000.00, 20000.00, 1, 1, 15, '{"kuah": ["dipisah", "dicampur"]}', NOW(), NOW()),
(5, 2, 3, 'makanan', 'Rawon Daging Sapi Suroboyo', 'Rawon kuah kluwek hitam pekat dengan potongan daging sapi empuk dan sambal terasi', 23000.00, NULL, 1, 1, 15, NULL, NOW(), NOW()),
(6, 3, 4, 'minuman', 'Es Kopi Susu Aren FEB', 'Espresso double shot dipadukan dengan susu sapi murni dan sirup aren organik', 12000.00, 15000.00, 1, 1, 5, '{"gula": ["normal", "less sugar"], "es": ["normal", "less ice"]}', NOW(), NOW()),
(7, 3, 4, 'minuman', 'Iced Matcha Green Tea Latte', 'Bubuk matcha murni Uji Jepang dengan fresh milk lembut', 15000.00, NULL, 1, 0, 7, NULL, NOW(), NOW()),
(8, 3, 5, 'minuman', 'Jus Alpukat Mentega Madu', 'Alpukat mentega kental disajikan dengan kental manis dan lelehan madu asli', 13000.00, NULL, 1, 1, 8, NULL, NOW(), NOW()),
(9, 4, 6, 'makanan', 'Mie Ayam Pangsit Komplit', 'Mie ayam kenyal dengan potongan ayam kecap manis, sawi hijau, dan pangsit rebus', 15000.00, NULL, 1, 1, 10, '{"tipe_mie": ["asin", "manis"]}', NOW(), NOW()),
(10, 4, 6, 'makanan', 'Bakso Urat Sapi Spesial', 'Semangkuk bakso urat sapi super kenyal, bakso halus, tahu bakso kuah kaldu', 19000.00, 22000.00, 1, 1, 12, NULL, NOW(), NOW());
```

---

### 5.2 Tepat 50 Baris Data pada Tabel Utama (`orders`)

Berikut adalah **tepat 50 baris data pesanan** yang selaras 100% dengan skema kolom aktif: `order_number`, `pickup_code`, `user_id`, `tenant_id`, `subtotal_amount`, `app_fee`, `channel_fee`, `total_amount`, `payment_method`, `payment_channel_code`, `payment_details`, `dining_option`, `payment_status`, `status`, `snap_token`, `notes`, timestamps (`paid_at`, `processing_at`, `ready_at`, `completed_at`, `created_at`, `updated_at`):

```sql
INSERT INTO `orders` (
    `id`, `order_number`, `pickup_code`, `user_id`, `tenant_id`,
    `subtotal_amount`, `app_fee`, `channel_fee`, `total_amount`,
    `payment_method`, `payment_channel_code`, `payment_details`,
    `dining_option`, `payment_status`, `status`, `snap_token`,
    `notes`, `paid_at`, `processing_at`, `ready_at`, `completed_at`, `created_at`, `updated_at`
) VALUES
-- Batch Stand Bu Siti (Tenant 1)
(1,  'SC-20261019-0001', 'FEB-1001', 4, 1, 16000.00, 1000.00, 0.00, 17000.00, 'cashless', 'qris', '{"issuer":"gopay"}', 'dine_in', 'paid', 'completed', 'snap-tok-001', 'Sambal dipisah ya bu', '2026-10-19 08:15:30', '2026-10-19 08:16:00', '2026-10-19 08:24:00', '2026-10-19 08:26:00', '2026-10-19 08:15:00', '2026-10-19 08:26:00'),
(2,  'SC-20261019-0002', 'FEB-1002', 5, 1, 14000.00, 0.00, 0.00, 14000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Bungkus kertas coklat', '2026-10-19 08:22:15', '2026-10-19 08:23:00', '2026-10-19 08:29:00', '2026-10-19 08:31:00', '2026-10-19 08:22:00', '2026-10-19 08:31:00'),
(3,  'SC-20261019-0003', 'FEB-1003', 6, 1, 32000.00, 1000.00, 1000.00, 34000.00, 'cashless', 'gopay', '{"account":"0812***"}', 'dine_in', 'paid', 'completed', 'snap-tok-003', 'Ayam geprek pedas level 3', '2026-10-19 08:30:20', '2026-10-19 08:31:00', '2026-10-19 08:42:00', '2026-10-19 08:44:00', '2026-10-19 08:30:00', '2026-10-19 08:44:00'),
(4,  'SC-20261019-0004', 'FEB-1004', 7, 1, 18000.00, 0.00, 0.00, 18000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, 'Nasi rames + tahu bacem', '2026-10-19 08:45:10', '2026-10-19 08:46:00', '2026-10-19 08:52:00', '2026-10-19 08:54:00', '2026-10-19 08:45:00', '2026-10-19 08:54:00'),
(5,  'SC-20261019-0005', 'FEB-1005', 8, 1, 16000.00, 1000.00, 0.00, 17000.00, 'cashless', 'qris', '{"issuer":"shopeepay"}', 'takeaway', 'paid', 'completed', 'snap-tok-005', 'Tanpa mentimun', '2026-10-19 09:05:40', '2026-10-19 09:06:00', '2026-10-19 09:14:00', '2026-10-19 09:16:00', '2026-10-19 09:05:00', '2026-10-19 09:16:00'),
(6,  'SC-20261019-0006', 'FEB-1006', 9, 1, 36000.00, 1000.00, 4000.00, 41000.00, 'cashless', 'bca_va', '{"va":"880129381"}', 'dine_in', 'paid', 'completed', 'snap-tok-006', 'Makan di meja 4', '2026-10-19 09:20:10', '2026-10-19 09:21:00', '2026-10-19 09:32:00', '2026-10-19 09:35:00', '2026-10-19 09:20:00', '2026-10-19 09:35:00'),
(7,  'SC-20261019-0007', 'FEB-1007', 10, 1, 14000.00, 0.00, 0.00, 14000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Kuah balado dibanyakin', '2026-10-19 09:35:20', '2026-10-19 09:36:00', '2026-10-19 09:41:00', '2026-10-19 09:43:00', '2026-10-19 09:35:00', '2026-10-19 09:43:00'),
(8,  'SC-20261019-0008', 'FEB-1008', 4, 1, 16000.00, 1000.00, 0.00, 17000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'completed', 'snap-tok-008', 'Level sedang saja', '2026-10-19 09:50:35', '2026-10-19 09:51:00', '2026-10-19 09:58:00', '2026-10-19 10:00:00', '2026-10-19 09:50:00', '2026-10-19 10:00:00'),
(9,  'SC-20261019-0009', 'FEB-1009', 5, 1, 18000.00, 0.00, 0.00, 18000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Nasi setengah porsi', '2026-10-19 10:05:15', '2026-10-19 10:06:00', '2026-10-19 10:12:00', '2026-10-19 10:14:00', '2026-10-19 10:05:00', '2026-10-19 10:14:00'),
(10, 'SC-20261019-0010', 'FEB-1010', 6, 1, 32000.00, 1000.00, 1000.00, 34000.00, 'cashless', 'shopeepay', '{"account":"0856***"}', 'dine_in', 'paid', 'completed', 'snap-tok-010', 'Porsi jumbo', '2026-10-19 10:18:22', '2026-10-19 10:19:00', '2026-10-19 10:28:00', '2026-10-19 10:30:00', '2026-10-19 10:18:00', '2026-10-19 10:30:00'),
(11, 'SC-20261019-0011', 'FEB-1011', 7, 1, 16000.00, 0.00, 0.00, 16000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Bungkus cepat mau kuliah', '2026-10-19 10:30:10', '2026-10-19 10:31:00', '2026-10-19 10:36:00', '2026-10-19 10:38:00', '2026-10-19 10:30:00', '2026-10-19 10:38:00'),
(12, 'SC-20261019-0012', 'FEB-1012', 8, 1, 20000.00, 1000.00, 0.00, 21000.00, 'cashless', 'qris', '{"issuer":"dana"}', 'dine_in', 'paid', 'completed', 'snap-tok-012', 'Ayam dada mentok', '2026-10-19 10:45:15', '2026-10-19 10:46:00', '2026-10-19 10:53:00', '2026-10-19 10:55:00', '2026-10-19 10:45:00', '2026-10-19 10:55:00'),

-- Batch Stand Dapur Nusantara (Tenant 2)
(13, 'SC-20261019-0013', 'FEB-2001', 9, 2, 18000.00, 1000.00, 0.00, 19000.00, 'cashless', 'qris', '{"issuer":"linkaja"}', 'dine_in', 'paid', 'completed', 'snap-tok-013', 'Koya soto dipisah', '2026-10-19 11:00:20', '2026-10-19 11:01:00', '2026-10-19 11:11:00', '2026-10-19 11:13:00', '2026-10-19 11:00:00', '2026-10-19 11:13:00'),
(14, 'SC-20261019-0014', 'FEB-2002', 10, 2, 23000.00, 0.00, 0.00, 23000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Rawon sambal terasi dipisah', '2026-10-19 11:10:45', '2026-10-19 11:11:00', '2026-10-19 11:20:00', '2026-10-19 11:22:00', '2026-10-19 11:10:00', '2026-10-19 11:22:00'),
(15, 'SC-20261019-0015', 'FEB-2003', 4, 2, 36000.00, 1000.00, 1000.00, 38000.00, 'cashless', 'gopay', '{"account":"0812***"}', 'dine_in', 'paid', 'completed', 'snap-tok-015', '2 porsi soto makan di tempat', '2026-10-19 11:20:10', '2026-10-19 11:21:00', '2026-10-19 11:32:00', '2026-10-19 11:34:00', '2026-10-19 11:20:00', '2026-10-19 11:34:00'),
(16, 'SC-20261019-0016', 'FEB-2004', 5, 2, 46000.00, 1000.00, 4000.00, 51000.00, 'cashless', 'bca_va', '{"va":"880192837"}', 'takeaway', 'paid', 'completed', 'snap-tok-016', '2 bungkus rawon daging sapi', '2026-10-19 11:30:15', '2026-10-19 11:31:00', '2026-10-19 11:42:00', '2026-10-19 11:44:00', '2026-10-19 11:30:00', '2026-10-19 11:44:00'),
(17, 'SC-20261019-0017', 'FEB-2005', 6, 2, 18000.00, 0.00, 0.00, 18000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, 'Soto ayam tambah tauge', '2026-10-19 11:40:20', '2026-10-19 11:41:00', '2026-10-19 11:49:00', '2026-10-19 11:51:00', '2026-10-19 11:40:00', '2026-10-19 11:51:00'),
(18, 'SC-20261019-0018', 'FEB-2006', 7, 2, 41000.00, 1000.00, 0.00, 42000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'completed', 'snap-tok-018', '1 soto + 1 rawon komplit', '2026-10-19 11:50:40', '2026-10-19 11:51:00', '2026-10-19 12:02:00', '2026-10-19 12:05:00', '2026-10-19 11:50:00', '2026-10-19 12:05:00'),
(19, 'SC-20261019-0019', 'FEB-2007', 8, 2, 23000.00, 0.00, 0.00, 23000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Rawon kuah banyak', '2026-10-19 12:00:10', '2026-10-19 12:01:00', '2026-10-19 12:09:00', '2026-10-19 12:11:00', '2026-10-19 12:00:00', '2026-10-19 12:11:00'),
(20, 'SC-20261019-0020', 'FEB-2008', 9, 2, 18000.00, 1000.00, 1000.00, 20000.00, 'cashless', 'shopeepay', '{"account":"0813***"}', 'dine_in', 'paid', 'completed', 'snap-tok-020', 'Makan berdua meja 6', '2026-10-19 12:05:25', '2026-10-19 12:06:00', '2026-10-19 12:14:00', '2026-10-19 12:16:00', '2026-10-19 12:05:00', '2026-10-19 12:16:00'),
(21, 'SC-20261019-0021', 'FEB-2009', 10, 2, 23000.00, 1000.00, 0.00, 24000.00, 'cashless', 'qris', '{"issuer":"mandiri"}', 'dine_in', 'paid', 'completed', 'snap-tok-021', 'Daging rawon tanpa lemak', '2026-10-19 12:12:15', '2026-10-19 12:13:00', '2026-10-19 12:21:00', '2026-10-19 12:23:00', '2026-10-19 12:12:00', '2026-10-19 12:23:00'),
(22, 'SC-20261019-0022', 'FEB-2010', 4, 2, 18000.00, 0.00, 0.00, 18000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Bawa ke perpus', '2026-10-19 12:20:10', '2026-10-19 12:21:00', '2026-10-19 12:27:00', '2026-10-19 12:29:00', '2026-10-19 12:20:00', '2026-10-19 12:29:00'),
(23, 'SC-20261019-0023', 'FEB-2011', 5, 2, 36000.00, 1000.00, 1000.00, 38000.00, 'cashless', 'gopay', '{"account":"0812***"}', 'dine_in', 'paid', 'completed', 'snap-tok-023', 'Koya ekstra ya mas', '2026-10-19 12:28:10', '2026-10-19 12:29:00', '2026-10-19 12:37:00', '2026-10-19 12:39:00', '2026-10-19 12:28:00', '2026-10-19 12:39:00'),
(24, 'SC-20261019-0024', 'FEB-2012', 6, 2, 23000.00, 0.00, 0.00, 23000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Tambah jeruk nipis', '2026-10-19 12:35:10', '2026-10-19 12:36:00', '2026-10-19 12:43:00', '2026-10-19 12:45:00', '2026-10-19 12:35:00', '2026-10-19 12:45:00'),
(25, 'SC-20261019-0025', 'FEB-2013', 7, 2, 18000.00, 1000.00, 0.00, 19000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'completed', 'snap-tok-025', 'Makan di meja 9', '2026-10-19 12:42:30', '2026-10-19 12:43:00', '2026-10-19 12:50:00', '2026-10-19 12:52:00', '2026-10-19 12:42:00', '2026-10-19 12:52:00'),

-- Batch Stand Kopi & Minuman Segar (Tenant 3)
(26, 'SC-20261019-0026', 'FEB-3001', 8, 3, 12000.00, 1000.00, 0.00, 13000.00, 'cashless', 'qris', '{"issuer":"gopay"}', 'takeaway', 'paid', 'completed', 'snap-tok-026', 'Less sugar gula aren', '2026-10-19 12:50:15', '2026-10-19 12:51:00', '2026-10-19 12:54:00', '2026-10-19 12:55:00', '2026-10-19 12:50:00', '2026-10-19 12:55:00'),
(27, 'SC-20261019-0027', 'FEB-3002', 9, 3, 15000.00, 1000.00, 1000.00, 17000.00, 'cashless', 'gopay', '{"account":"0819***"}', 'takeaway', 'paid', 'completed', 'snap-tok-027', 'Matcha latte dingin', '2026-10-19 12:55:10', '2026-10-19 12:56:00', '2026-10-19 13:00:00', '2026-10-19 13:02:00', '2026-10-19 12:55:00', '2026-10-19 13:02:00'),
(28, 'SC-20261019-0028', 'FEB-3003', 10, 3, 13000.00, 0.00, 0.00, 13000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, 'Jus alpukat tanpa susu coklat', '2026-10-19 13:00:20', '2026-10-19 13:01:00', '2026-10-19 13:06:00', '2026-10-19 13:08:00', '2026-10-19 13:00:00', '2026-10-19 13:08:00'),
(29, 'SC-20261019-0029', 'FEB-3004', 4, 3, 24000.00, 1000.00, 0.00, 25000.00, 'cashless', 'qris', '{"issuer":"shopeepay"}', 'takeaway', 'paid', 'completed', 'snap-tok-029', '2 cup es kopi aren', '2026-10-19 13:10:10', '2026-10-19 13:11:00', '2026-10-19 13:16:00', '2026-10-19 13:18:00', '2026-10-19 13:10:00', '2026-10-19 13:18:00'),
(30, 'SC-20261019-0030', 'FEB-3005', 5, 3, 27000.00, 1000.00, 1000.00, 29000.00, 'cashless', 'shopeepay', '{"account":"0812***"}', 'dine_in', 'paid', 'completed', 'snap-tok-030', '1 matcha + 1 kopi aren', '2026-10-19 13:18:25', '2026-10-19 13:19:00', '2026-10-19 13:24:00', '2026-10-19 13:26:00', '2026-10-19 13:18:00', '2026-10-19 13:26:00'),
(31, 'SC-20261019-0031', 'FEB-3006', 6, 3, 13000.00, 0.00, 0.00, 13000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Jus alpukat es sedikit', '2026-10-19 13:25:10', '2026-10-19 13:26:00', '2026-10-19 13:30:00', '2026-10-19 13:32:00', '2026-10-19 13:25:00', '2026-10-19 13:32:00'),
(32, 'SC-20261019-0032', 'FEB-3007', 7, 3, 12000.00, 1000.00, 0.00, 13000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'completed', 'snap-tok-032', 'Normal ice and sugar', '2026-10-19 13:30:15', '2026-10-19 13:31:00', '2026-10-19 13:34:00', '2026-10-19 13:36:00', '2026-10-19 13:30:00', '2026-10-19 13:36:00'),
(33, 'SC-20261019-0033', 'FEB-3008', 8, 3, 30000.00, 1000.00, 4000.00, 35000.00, 'cashless', 'bca_va', '{"va":"880918231"}', 'takeaway', 'paid', 'completed', 'snap-tok-033', '2 matcha latte buat dosen', '2026-10-19 13:38:10', '2026-10-19 13:39:00', '2026-10-19 13:44:00', '2026-10-19 13:46:00', '2026-10-19 13:38:00', '2026-10-19 13:46:00'),
(34, 'SC-20261019-0034', 'FEB-3009', 9, 3, 25000.00, 0.00, 0.00, 25000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, '1 alpukat + 1 kopi aren', '2026-10-19 13:45:10', '2026-10-19 13:46:00', '2026-10-19 13:51:00', '2026-10-19 13:53:00', '2026-10-19 13:45:00', '2026-10-19 13:53:00'),
(35, 'SC-20261019-0035', 'FEB-3010', 10, 3, 12000.00, 1000.00, 0.00, 13000.00, 'cashless', 'qris', '{"issuer":"gopay"}', 'takeaway', 'paid', 'completed', 'snap-tok-035', 'Espresso double', '2026-10-19 13:52:10', '2026-10-19 13:53:00', '2026-10-19 13:56:00', '2026-10-19 13:58:00', '2026-10-19 13:52:00', '2026-10-19 13:58:00'),
(36, 'SC-20261019-0036', 'FEB-3011', 4, 3, 15000.00, 0.00, 0.00, 15000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Bawa ke ruang rapat BEM', '2026-10-19 14:00:10', '2026-10-19 14:01:00', '2026-10-19 14:05:00', '2026-10-19 14:07:00', '2026-10-19 14:00:00', '2026-10-19 14:07:00'),
(37, 'SC-20261019-0037', 'FEB-3012', 5, 3, 26000.00, 1000.00, 1000.00, 28000.00, 'cashless', 'gopay', '{"account":"0813***"}', 'dine_in', 'paid', 'completed', 'snap-tok-037', '2 jus alpukat madu', '2026-10-19 14:10:10', '2026-10-19 14:11:00', '2026-10-19 14:16:00', '2026-10-19 14:18:00', '2026-10-19 14:10:00', '2026-10-19 14:18:00'),

-- Batch Stand Bakso & Mie Ayam Mas Dono (Tenant 4)
(38, 'SC-20261019-0038', 'FEB-4001', 6, 4, 15000.00, 1000.00, 0.00, 16000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'completed', 'snap-tok-038', 'Pangsit goreng garing', '2026-10-19 14:20:10', '2026-10-19 14:21:00', '2026-10-19 14:28:00', '2026-10-19 14:30:00', '2026-10-19 14:20:00', '2026-10-19 14:30:00'),
(39, 'SC-20261019-0039', 'FEB-4002', 7, 4, 19000.00, 0.00, 0.00, 19000.00, 'cash', 'cash', NULL, 'takeaway', 'paid', 'completed', NULL, 'Bakso urat kuah dipisah', '2026-10-19 14:30:10', '2026-10-19 14:31:00', '2026-10-19 14:39:00', '2026-10-19 14:41:00', '2026-10-19 14:30:00', '2026-10-19 14:41:00'),
(40, 'SC-20261019-0040', 'FEB-4003', 8, 4, 30000.00, 1000.00, 1000.00, 32000.00, 'cashless', 'shopeepay', '{"account":"0857***"}', 'dine_in', 'paid', 'completed', 'snap-tok-040', '2 porsi mie ayam pangsit', '2026-10-19 14:40:15', '2026-10-19 14:41:00', '2026-10-19 14:49:00', '2026-10-19 14:52:00', '2026-10-19 14:40:00', '2026-10-19 14:52:00'),
(41, 'SC-20261019-0041', 'FEB-4004', 9, 4, 38000.00, 1000.00, 4000.00, 43000.00, 'cashless', 'bca_va', '{"va":"880928172"}', 'takeaway', 'paid', 'completed', 'snap-tok-041', '2 porsi bakso urat', '2026-10-19 14:50:10', '2026-10-19 14:51:00', '2026-10-19 14:58:00', '2026-10-19 15:00:00', '2026-10-19 14:50:00', '2026-10-19 15:00:00'),
(42, 'SC-20261019-0042', 'FEB-4005', 10, 4, 34000.00, 0.00, 0.00, 34000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, '1 mie ayam + 1 bakso urat', '2026-10-19 15:00:20', '2026-10-19 15:01:00', '2026-10-19 15:10:00', '2026-10-19 15:12:00', '2026-10-19 15:00:00', '2026-10-19 15:12:00'),
(43, 'SC-20261019-0043', 'FEB-4006', 4, 4, 15000.00, 1000.00, 0.00, 16000.00, 'cashless', 'qris', '{"issuer":"gopay"}', 'takeaway', 'paid', 'completed', 'snap-tok-043', 'Jangan pakai daun seledri', '2026-10-19 15:15:10', '2026-10-19 15:16:00', '2026-10-19 15:22:00', '2026-10-19 15:24:00', '2026-10-19 15:15:00', '2026-10-19 15:24:00'),
(44, 'SC-20261019-0044', 'FEB-4007', 5, 4, 19000.00, 0.00, 0.00, 19000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'completed', NULL, 'Bakso urat kuah kaldu sapi', '2026-10-19 15:25:20', '2026-10-19 15:26:00', '2026-10-19 15:33:00', '2026-10-19 15:35:00', '2026-10-19 15:25:00', '2026-10-19 15:35:00'),
(45, 'SC-20261019-0045', 'FEB-4008', 6, 4, 15000.00, 1000.00, 1000.00, 17000.00, 'cashless', 'gopay', '{"account":"0812***"}', 'dine_in', 'paid', 'completed', 'snap-tok-045', 'Mie ayam kuah dipisah', '2026-10-19 15:35:10', '2026-10-19 15:36:00', '2026-10-19 15:42:00', '2026-10-19 15:44:00', '2026-10-19 15:35:00', '2026-10-19 15:44:00'),

-- Batch Sore & Siklus Status Aktif (Ready, Processing, Unpaid/Pending)
(46, 'SC-20261019-0046', 'FEB-1013', 7, 1, 16000.00, 1000.00, 0.00, 17000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'ready', 'snap-tok-046', 'Tolong dipercepat ya mbak', '2026-10-19 16:00:15', '2026-10-19 16:01:00', '2026-10-19 16:08:00', NULL, '2026-10-19 16:00:00', '2026-10-19 16:08:00'),
(47, 'SC-20261019-0047', 'FEB-2014', 8, 2, 23000.00, 1000.00, 1000.00, 25000.00, 'cashless', 'shopeepay', '{"account":"0812***"}', 'takeaway', 'paid', 'ready', 'snap-tok-047', 'Bungkus rapi mau dibawa pulang', '2026-10-19 16:10:10', '2026-10-19 16:11:00', '2026-10-19 16:19:00', NULL, '2026-10-19 16:10:00', '2026-10-19 16:19:00'),
(48, 'SC-20261019-0048', 'FEB-3013', 9, 3, 12000.00, 0.00, 0.00, 12000.00, 'cash', 'cash', NULL, 'dine_in', 'paid', 'processing', NULL, 'Kopi aren sedang diracik barista', '2026-10-19 16:15:20', '2026-10-19 16:16:00', NULL, NULL, '2026-10-19 16:15:00', '2026-10-19 16:16:00'),
(49, 'SC-20261019-0049', 'FEB-4009', 10, 4, 19000.00, 1000.00, 0.00, 20000.00, 'cashless', 'qris', '{"issuer":"bca"}', 'dine_in', 'paid', 'processing', 'snap-tok-049', 'Sedang dimasak kuah panas', '2026-10-19 16:20:15', '2026-10-19 16:21:00', NULL, NULL, '2026-10-19 16:20:00', '2026-10-19 16:21:00'),
(50, 'SC-20261019-0050', 'FEB-1014', 4, 1, 14000.00, 0.00, 0.00, 14000.00, 'cash', 'cash', NULL, 'takeaway', 'unpaid', 'pending', NULL, 'Menunggu pembayaran tunai di kasir Bu Siti', NULL, NULL, NULL, NULL, '2026-10-19 16:25:00', '2026-10-19 16:25:00');
```

---

### 5.3 Data Rincian Transaksi (`order_items`) Berbasis Snapshot

```sql
INSERT INTO `order_items` (`order_id`, `menu_id`, `menu_name`, `price`, `quantity`, `options`, `note`, `subtotal`, `created_at`, `updated_at`) VALUES
(1, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "pedas"}', 'Sambal dipisah', 16000.00, NOW(), NOW()),
(2, 2, 'Nasi Rames Telur Balado', 14000.00, 1, NULL, NULL, 14000.00, NOW(), NOW()),
(3, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 2, '{"level": "extra pedas"}', 'Pedas level 3', 32000.00, NOW(), NOW()),
(4, 2, 'Nasi Rames Telur Balado', 14000.00, 1, NULL, NULL, 14000.00, NOW(), NOW()),
(4, 3, 'Tahu & Tempe Bacem Legit', 4000.00, 1, NULL, NULL, 4000.00, NOW(), NOW()),
(5, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "sedang"}', 'Tanpa mentimun', 16000.00, NOW(), NOW()),
(6, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 2, '{"level": "pedas"}', NULL, 32000.00, NOW(), NOW()),
(6, 3, 'Tahu & Tempe Bacem Legit', 4000.00, 1, NULL, NULL, 4000.00, NOW(), NOW()),
(7, 2, 'Nasi Rames Telur Balado', 14000.00, 1, NULL, 'Kuah balado banyak', 14000.00, NOW(), NOW()),
(8, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "sedang"}', NULL, 16000.00, NOW(), NOW()),
(9, 2, 'Nasi Rames Telur Balado', 14000.00, 1, NULL, 'Nasi setengah', 14000.00, NOW(), NOW()),
(9, 3, 'Tahu & Tempe Bacem Legit', 4000.00, 1, NULL, NULL, 4000.00, NOW(), NOW()),
(10, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 2, '{"level": "pedas"}', 'Porsi jumbo', 32000.00, NOW(), NOW()),
(11, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "sedang"}', NULL, 16000.00, NOW(), NOW()),
(12, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "pedas"}', 'Dada ayam', 16000.00, NOW(), NOW()),
(12, 3, 'Tahu & Tempe Bacem Legit', 4000.00, 1, NULL, NULL, 4000.00, NOW(), NOW()),
(13, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dipisah"}', 'Koya dipisah', 18000.00, NOW(), NOW()),
(14, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, 'Sambal terasi dipisah', 23000.00, NOW(), NOW()),
(15, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 2, '{"kuah": "dicampur"}', NULL, 36000.00, NOW(), NOW()),
(16, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 2, NULL, NULL, 46000.00, NOW(), NOW()),
(17, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dicampur"}', 'Ekstra tauge', 18000.00, NOW(), NOW()),
(18, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dicampur"}', NULL, 18000.00, NOW(), NOW()),
(18, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, NULL, 23000.00, NOW(), NOW()),
(19, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, 'Kuah banyak', 23000.00, NOW(), NOW()),
(20, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dicampur"}', NULL, 18000.00, NOW(), NOW()),
(21, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, 'Daging tanpa lemak', 23000.00, NOW(), NOW()),
(22, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dipisah"}', NULL, 18000.00, NOW(), NOW()),
(23, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 2, '{"kuah": "dicampur"}', 'Ekstra koya', 36000.00, NOW(), NOW()),
(24, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, 'Tambah jeruk nipis', 23000.00, NOW(), NOW()),
(25, 4, 'Soto Ayam Lamongan Komplit', 18000.00, 1, '{"kuah": "dicampur"}', NULL, 18000.00, NOW(), NOW()),
(26, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "less sugar"}', NULL, 12000.00, NOW(), NOW()),
(27, 7, 'Iced Matcha Green Tea Latte', 15000.00, 1, NULL, NULL, 15000.00, NOW(), NOW()),
(28, 8, 'Jus Alpukat Mentega Madu', 13000.00, 1, NULL, 'Tanpa susu coklat', 13000.00, NOW(), NOW()),
(29, 6, 'Es Kopi Susu Aren FEB', 12000.00, 2, '{"gula": "normal"}', NULL, 24000.00, NOW(), NOW()),
(30, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "normal"}', NULL, 12000.00, NOW(), NOW()),
(30, 7, 'Iced Matcha Green Tea Latte', 15000.00, 1, NULL, NULL, 15000.00, NOW(), NOW()),
(31, 8, 'Jus Alpukat Mentega Madu', 13000.00, 1, NULL, 'Es sedikit', 13000.00, NOW(), NOW()),
(32, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "normal", "es": "normal"}', NULL, 12000.00, NOW(), NOW()),
(33, 7, 'Iced Matcha Green Tea Latte', 15000.00, 2, NULL, NULL, 30000.00, NOW(), NOW()),
(34, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "less sugar"}', NULL, 12000.00, NOW(), NOW()),
(34, 8, 'Jus Alpukat Mentega Madu', 13000.00, 1, NULL, NULL, 13000.00, NOW(), NOW()),
(35, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "normal"}', 'Espresso double', 12000.00, NOW(), NOW()),
(36, 7, 'Iced Matcha Green Tea Latte', 15000.00, 1, NULL, NULL, 15000.00, NOW(), NOW()),
(37, 8, 'Jus Alpukat Mentega Madu', 13000.00, 2, NULL, NULL, 26000.00, NOW(), NOW()),
(38, 9, 'Mie Ayam Pangsit Komplit', 15000.00, 1, '{"tipe_mie": "asin"}', 'Pangsit garing', 15000.00, NOW(), NOW()),
(39, 10, 'Bakso Urat Sapi Spesial', 19000.00, 1, NULL, 'Kuah dipisah', 19000.00, NOW(), NOW()),
(40, 9, 'Mie Ayam Pangsit Komplit', 15000.00, 2, '{"tipe_mie": "manis"}', NULL, 30000.00, NOW(), NOW()),
(41, 10, 'Bakso Urat Sapi Spesial', 19000.00, 2, NULL, NULL, 38000.00, NOW(), NOW()),
(42, 9, 'Mie Ayam Pangsit Komplit', 15000.00, 1, '{"tipe_mie": "asin"}', NULL, 15000.00, NOW(), NOW()),
(42, 10, 'Bakso Urat Sapi Spesial', 19000.00, 1, NULL, NULL, 19000.00, NOW(), NOW()),
(43, 9, 'Mie Ayam Pangsit Komplit', 15000.00, 1, '{"tipe_mie": "asin"}', 'Tanpa seledri', 15000.00, NOW(), NOW()),
(44, 10, 'Bakso Urat Sapi Spesial', 19000.00, 1, NULL, 'Kuah kaldu sapi', 19000.00, NOW(), NOW()),
(45, 9, 'Mie Ayam Pangsit Komplit', 15000.00, 1, '{"tipe_mie": "manis"}', 'Kuah dipisah', 15000.00, NOW(), NOW()),
(46, 1, 'Nasi Ayam Geprek Sambal Korek', 16000.00, 1, '{"level": "pedas"}', NULL, 16000.00, NOW(), NOW()),
(47, 5, 'Rawon Daging Sapi Suroboyo', 23000.00, 1, NULL, NULL, 23000.00, NOW(), NOW()),
(48, 6, 'Es Kopi Susu Aren FEB', 12000.00, 1, '{"gula": "normal"}', NULL, 12000.00, NOW(), NOW()),
(49, 10, 'Bakso Urat Sapi Spesial', 19000.00, 1, NULL, NULL, 19000.00, NOW(), NOW()),
(50, 2, 'Nasi Rames Telur Balado', 14000.00, 1, NULL, NULL, 14000.00, NOW(), NOW());

-- 4. Sample Data Ulasan (tenant_ratings)
INSERT INTO `tenant_ratings` (`tenant_id`, `user_id`, `order_id`, `rating`, `comment`, `created_at`, `updated_at`) VALUES
(1, 4, 1, 5, 'Ayam gepreknya gurih dan sambalnya mantap sekali!', NOW(), NOW()),
(1, 6, 3, 5, 'Porsi mantap, pas buat makan siang setelah kelas.', NOW(), NOW()),
(2, 4, 15, 5, 'Soto ayam koyanya nagih, kuahnya gurih segar.', NOW(), NOW()),
(3, 8, 26, 5, 'Kopi susu aren terbaik di kampus, pas manisnya.', NOW(), NOW()),
(4, 6, 38, 4, 'Mie ayamnya mantap kenyal, pangsitnya renyah.', NOW(), NOW());

-- 5. Sample Data Bookmark Favorit (favorites)
INSERT INTO `favorites` (`user_id`, `menu_id`, `created_at`, `updated_at`) VALUES
(4, 1, NOW(), NOW()),
(4, 6, NOW(), NOW()),
(5, 4, NOW(), NOW()),
(6, 6, NOW(), NOW()),
(6, 9, NOW(), NOW());
```

---

## 6. Contoh Query Verifikasi Relasi & Analitik Bisnis

### Query 1: Cetak Rincian Struk Nota Transaksi (Multi-Table JOIN)
Menggabungkan tabel `orders`, `users`, `tenants`, `order_items`, dan `payment_methods` untuk menampilkan riwayat nota lengkap:

```sql
SELECT 
    o.order_number,
    o.pickup_code,
    u.name AS nama_pemesan,
    t.name AS stand_kantin,
    oi.menu_name AS hidangan,
    oi.quantity AS qty,
    oi.price AS harga_satuan,
    oi.subtotal AS subtotal_item,
    o.app_fee AS biaya_aplikasi,
    o.channel_fee AS biaya_gateway,
    o.total_amount AS grand_total,
    pm.name AS saluran_pembayaran,
    o.dining_option AS tipe_pesanan,
    o.status AS status_order
FROM orders o
JOIN users u ON o.user_id = u.id
JOIN tenants t ON o.tenant_id = t.id
JOIN order_items oi ON o.id = oi.order_id
LEFT JOIN payment_methods pm ON o.payment_channel_code = pm.code
WHERE o.id BETWEEN 1 AND 5
ORDER BY o.id ASC;
```

### Query 2: Rekapitulasi Pendapatan & Performa Penjualan per Stand
Menghitung akumulasi transaksi sukses, omzet kotor, kontribusi biaya layanan aplikasi, dan penerimaan bersih stand:

```sql
SELECT 
    t.id AS tenant_id,
    t.name AS nama_stand,
    t.rating AS rating_stand,
    COUNT(o.id) AS frekuensi_order,
    COALESCE(SUM(o.subtotal_amount), 0) AS omzet_kotor,
    COALESCE(SUM(o.app_fee), 0) AS total_app_fee,
    COALESCE(SUM(o.total_amount), 0) AS total_uang_masuk
FROM tenants t
LEFT JOIN orders o ON t.id = o.tenant_id AND o.payment_status = 'paid'
GROUP BY t.id, t.name, t.rating
ORDER BY omzet_kotor DESC;
```

### Query 3: Peringkat Menu Terlaris (*Top 5 Best Seller Menus*)
Menghitung kuantitas kumulatif item hidangan yang paling sering dibeli oleh mahasiswa:

```sql
SELECT 
    m.id AS menu_id,
    m.name AS nama_menu,
    m.global_category AS kategori,
    t.name AS nama_stand,
    SUM(oi.quantity) AS jumlah_terjual,
    SUM(oi.subtotal) AS akumulasi_pendapatan
FROM order_items oi
JOIN menus m ON oi.menu_id = m.id
JOIN tenants t ON m.tenant_id = t.id
GROUP BY m.id, m.name, m.global_category, t.name
ORDER BY jumlah_terjual DESC
LIMIT 5;
```

---

## 7. Prinsip Integritas Data & Desain Lanjutan

1. **Snapshot Data Pattern**: Pada tabel `order_items`, kolom `menu_name` dan `price` menyalin nilai riil pada saat checkout. Ini menjamin bahwa jika pemilik stand mengubah harga makanan di kemudian hari, nilai historis pembukuan pada nota lama tidak mengalami perubahan.
2. **Penanganan Integritas Pembatalan & Audit (Soft Deletes)**: Kolom `deleted_at` diterapkan pada tabel `users`, `tenants`, `menus`, dan `orders`. Ketika suatu pesanan dibatalkan atau stand dinonaktifkan, data tidak lenyap secara fisik (`DELETE`), melainkan hanya ditandai timestamp non-null sehingga seluruh jejak transaksi tetap dapat diaudit.
3. **Composite Unique Constraints**:
   - `categories`: `UNIQUE (tenant_id, slug)` memastikan kategori tidak duplikat dalam satu stand yang sama.
   - `favorites`: `UNIQUE (user_id, menu_id)` mencegah duplikasi bookmark menu oleh mahasiswa yang sama.
   - `roles` & `permissions`: `UNIQUE (name, guard_name)` menjamin integritas penamaan izin sistem.
