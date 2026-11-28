# 🏥 Asisten Virtual Omnichannel — Layanan Puskesmas

Sistem layanan informasi dan pendaftaran pasien otomatis berbasis **Omnichannel (Web Chat, Embed Widget, & Telegram)** yang terintegrasi dengan **Groq AI (Multi-Model Fallback)**, **Google Sheets** sebagai database antrean *real-time*, serta **Bot Telegram Admin** untuk eskalasi *live chat* petugas loket.

🔗 **Live Demo Web Chat:** [https://puskesmas-bot.onrender.com](https://puskesmas-bot.onrender.com)  
🧩 **Embed Widget Script:** `https://puskesmas-bot.onrender.com/widget.js`

---

## 🎯 Latar Belakang & Solusi
Pelayanan informasi dasar (jadwal poli, syarat BPJS, cek status antrean) dan pendaftaran pasien baru sering kali menumpuk di loket maupun pesan masuk manual. Sistem ini dirancang sebagai solusi siap pakai (*plug-and-play*) bagi fasilitas kesehatan tingkat pertama agar:
1. **Pasien mudah mengakses dari mana saja:** Bisa langsung lewat browser tanpa perlu menginstal aplikasi tambahan (Web Chat / Popup Widget di website resmi) maupun lewat Telegram.
2. **Respon instan 24/7 tanpa halusinasi SOP:** Menggunakan *hybrid engine* (alur terstruktur untuk transaksi pendaftaran/cek NIK + Groq AI yang dibatasi ketat pada SOP resmi Puskesmas).
3. **Alur kerja loket tetap familiar:** Data pendaftaran otomatis masuk ke **Google Sheets** dengan nomor antrean terurut, sekaligus mengirim notifikasi *real-time* ke Telegram petugas loket.

---

## ✨ Fitur Utama

### 1. Saluran Akses Multi-Platform (Omnichannel)
* **Web Chat Mandiri:** Antarmuka responsif berbasis browser dengan tombol aksi cepat (*quick actions*) dan manajemen sesi unik per pengunjung (`localStorage`).
* **Floating Popup Widget (`widget.js`):** Dapat dipasang di website resmi Puskesmas atau klinik (WordPress, Laravel, atau HTML statis) cukup dengan menyisipkan **1 baris tag `<script>`**.
* **Telegram Bot Pasien & Admin:** Mendukung alur pendaftaran lengkap dan fitur *human handoff* (obrolan langsung antara pasien dan petugas loket).
* **Webhook & Batch Processing:** Tersedia *endpoint* siap pakai untuk integrasi WhatsApp (`/webhook/whatsapp`) dan pemrosesan data massal via Excel (`/api/proses-excel`).

### 2. Alur Layanan Pasien Terpadu
* **Pendaftaran Pasien Online (`DAFTAR`):** Validasi bertahap 4 langkah (Nama lengkap, validasi 16 digit NIK, normalisasi format nomor HP `62xxx`, dan pilihan 6 poli tujuan) yang langsung menghasilkan nomor antrean di Google Sheets.
* **Cek Status Antrean Real-Time (`3`):** Pencarian status pendaftaran dan nomor antrean berdasarkan 16 digit NIK langsung dari database Spreadsheet.
* **Konsultasi AI Berbasis SOP:** Menjawab pertanyaan bebas seputar jam layanan pagi/sore, IGD 24 jam, lokasi, fasilitas aksesibilitas, dan persyaratan dokumen dengan mekanisme *auto-fallback* antarmodel LLM Groq.
* **Eskalasi Petugas Loket (`4`):** Meneruskan pesan pasien langsung ke Bot Admin Telegram saat membutuhkan penanganan manusia.

---

## 🏗️ Arsitektur Sistem

```text
┌───────────────────┐     ┌───────────────────┐     ┌───────────────────┐
│   Web Chat UI     │     │  Website Resmi    │     │   Telegram Bot    │
│  (public/index)   │     │ (widget.js popup) │     │     (Pasien)      │
└─────────┬─────────┘     └─────────┬─────────┘     └─────────┬─────────┘
          │                         │                         │
          └─────────────────────────┼─────────────────────────┘
                                    ▼
                    ┌───────────────────────────────┐
                    │   Node.js + Express Server    │
                    │        (src/index.js)         │
                    └───────────────┬───────────────┘
                                    ▼
                    ┌───────────────────────────────┐
                    │      Core Brain Engine        │
                    │       (src/core/brain.js)     │
                    │  • State Machine (Daftar/NIK) │
                    │  • Groq LLM + Auto-Fallback   │
                    └───┬───────────────────────┬───┘
                        │                       │
                        ▼                       ▼
        ┌───────────────────────────────┐ ┌───────────────────────┐
        │         Google Sheets         │ │  Telegram Bot Admin   │
        │ (Database & Nomor Antrean)    │ │ (Notif & Live Chat)   │
        └───────────────────────────────┘ └───────────────────────┘
