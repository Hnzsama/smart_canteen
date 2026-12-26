# Payment Flow & Verification — Smart Canteen FEB

## 1. Dual Payment System Overview

Smart Canteen FEB mendukung 2 metode pembayaran:
1. **Cashless (Multi-Tenant Midtrans Core API):** Pembayaran digital (QRIS & Virtual Account Bank) menggunakan kredensial Midtrans masing-masing stand (`Tenant::hasActiveMidtrans()`), dengan verifikasi otomatis via **auto-polling** maupun **HTTP webhook callback**.
2. **Cash (Tunai):** Pembayaran tunai langsung di stand tenant menggunakan **Scan Kode QR / Input Kode Pesanan**.

```mermaid
flowchart TD
    A["Checkout Mahasiswa"] --> B{"Pilih Metode Pembayaran"}

    B -->|"Cashless (Jika Stand Support Cashless)"| C["Backend Charge Midtrans Core API"]
    C --> D["Halaman Pembayaran Tampilkan VA / QRIS"]
    D --> E["Auto-Polling Status & Midtrans Callback"]
    E --> F["Order Status: Dibayar"]

    B -->|"Cash Tunai"| G["Generate QR & pickup_code"]
    G --> H["Order Status: Menunggu Pembayaran Tunai"]
    H --> I["Mahasiswa Tunjukkan QR di Stand Tenant"]
    I --> J["Tenant Scan QR / Input Kode"]
    J --> K["Tenant Terima Uang & Konfirmasi"]
    K --> F
```

---

## 2. Alur Pembayaran Cashless (Midtrans Core API Multi-Tenant)

1. Stand yang telah mengaktifkan kredensial Midtrans (`midtrans_is_active = true`, `midtrans_server_key`, dan `midtrans_client_key` terisi) akan menampilkan badge **Support Cashless** di katalog dan detail stand, serta membuka opsi pembayaran **Cashless** saat checkout.
2. Mahasiswa memilih saluran pembayaran (QRIS / Virtual Account Bank) lalu mengklik "Buat Pesanan".
3. Backend memanggil `MidtransService` menggunakan Server Key milik stand terkait (Core API `/v2/charge`), menyimpan detail VA/QR ke `orders.payment_details`, dan mengarahkan ke `/orders/{order}/payment`.
4. Untuk pengujian di lingkungan **Sandbox**:
   - **BCA Virtual Account**: [https://simulator.sandbox.midtrans.com/bca/va/index](https://simulator.sandbox.midtrans.com/bca/va/index) *(Salin Nomor VA dari halaman pembayaran)*.
   - **QRIS**: [https://simulator.sandbox.midtrans.com/v2/qris/index](https://simulator.sandbox.midtrans.com/v2/qris/index).
5. Halaman `/orders/{order}/payment` melakukan **auto-polling** ke `GET /orders/{order}/status` setiap 2,5 detik (yang mengecek status transaksi ke Midtrans API jika belum lunas), dan Midtrans juga mengirimkan HTTP POST Callback Webhook ke `POST /api/midtrans/callback`.
6. System memverifikasi signature key dan mengubah status `orders`:
   - `status = 'paid'`, `payment_status = 'paid'`, `paid_at = now()`, lalu mengarahkan ke `/orders/{order}/success`.

---

## 3. Alur Pembayaran Cash (Scan Kode QR oleh Tenant)

1. Mahasiswa memilih opsi **Cash / Tunai**.
2. System membuat pesanan dengan `payment_method = 'cash'`, `payment_status = 'unpaid'`, dan menghasilkan `pickup_code` unik (cth: `FEB-9912`) & QR Code string.
3. Mahasiswa mendatangi stand tenant di kantin FEB dan menunjukkan Kode QR pada HP-nya.
4. Tenant membuka modal **Scan / Verifikasi Pembayaran Cash** di aplikasi Tenant.
5. Tenant melakukan scan QR via kamera atau mengetik `FEB-9912`.
6. Aplikasi menampilkan rincian tagihan (cth: 2 Nasi Goreng + 1 Es Teh = Rp25.000).
7. Tenant menerima uang fisik dari mahasiswa, lalu mengklik tombol **"Konfirmasi Terima Pembayaran Tunai"**.
8. Backend memperbarui status pesanan: `status = 'paid'`, `payment_status = 'paid'`, `paid_at = now()`.
