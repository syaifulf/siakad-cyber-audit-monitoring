# SIAKAD SecOps 2.0

## Simulasi browser di Vercel

Versi web menggunakan `index.html` di akar repositori. Buka langsung di browser atau impor repositori ini ke Vercel dengan **Root Directory** `./`, preset **Other** dan branch `main`. Biarkan pengaturan build mengikuti `vercel.json`. Hanya `dist/index.html` yang dipublikasikan. Tidak perlu API, database, atau variabel lingkungan.

Pilih **Brute force**, tunggu beberapa detik, lalu klik **Jeda**. Filter log berdasarkan jenis deteksi, klik **Periksa**, tandai sebagai ditinjau, dan unduh CSV. Semua sampel dibuat di browser. Riwayat mencakup maksimal lima menit dan dimulai ulang saat halaman dimuat ulang.

## Versi lengkap untuk penggunaan lokal

Bagian berikut mendokumentasikan versi lokal yang memerlukan folder `app/` terpisah. Fitur Isolation Forest, tiket insiden dan audit COBIT hanya tersedia di versi lengkap.

**Dashboard simulasi keamanan sistem informasi akademik untuk pembelajaran, demonstrasi, dan latihan audit TI.** Amati trafik server, bandingkan hasil aturan dengan Isolation Forest, lalu telusuri satu deteksi hingga menjadi tiket insiden dan laporan audit.

[Instalasi](#instalasi) · [Demo pertama](#demo-pertama) · [Fitur](#fitur) · [Cara membaca data](#cara-membaca-data) · [Pengujian](#pengujian)

> [!IMPORTANT]
> Jalankan demo di komputer lokal. Identitas demo bisa diganti tanpa kata sandi. Semua trafik, IP, lokasi, pemblokiran, dan eskalasi merupakan simulasi. Aplikasi tidak mengirim trafik serangan ke server lain. Jangan memasukkan data mahasiswa asli atau membuka port demo ke internet.

## Instalasi

Pilih **satu** cara. Windows dapat menjalankan peluncur otomatis. Untuk Linux dan macOS, gunakan instalasi manual atau Docker.

| Komponen | Kebutuhan |
| --- | --- |
| Python | Disarankan 3.10–3.12 dengan `venv` dan `pip` |
| Node.js | Disarankan versi 24 dengan npm |
| Browser | Chrome untuk menjalankan demo dan tes antarmuka |
| Internet | Diperlukan saat mengunduh paket pertama kali |
| Database | SQLite otomatis untuk instalasi lokal atau PostgreSQL melalui Docker |

### Mengambil proyek dari GitHub

Pilih **Code → Download ZIP**, ekstrak arsip, lalu buka folder yang berisi README ini. Jika menggunakan Git, salin URL HTTPS dari tombol **Code** dan ganti `URL_REPOSITORI` di bawah.

```bash
git clone URL_REPOSITORI siakad-secops
cd siakad-secops
```

Kode aplikasi lengkap ada di [app/](app/). Berkas [index.html](index.html) dan [Panduan.md](Panduan.md) di tingkat utama adalah prototipe terdahulu. Membuka HTML langsung atau mengaktifkan GitHub Pages saja tidak menjalankan FastAPI, model, dan database.

### Windows

1. Instal Python dan Node.js. Pastikan `python --version` dan `npm.cmd --version` berfungsi di PowerShell.
2. Buka folder `app` lalu klik dua kali `start.cmd`. Peluncur menyiapkan lingkungan Python, dependensi, dan build antarmuka pada instalasi pertama.
3. Tunggu hingga terminal menampilkan `Uvicorn running`. Biarkan terminal tetap terbuka.
4. Buka **[http://127.0.0.1:8765](http://127.0.0.1:8765)** di Chrome.

Jika ingin melihat proses instalasi lengkap atau memperbarui versi lama, jalankan dari folder utama proyek di PowerShell.

```powershell
cd app
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\start.cmd
```

### Linux dan macOS

Jalankan dari folder utama proyek.

```bash
cd app
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
MODE=demo DATABASE_URL=sqlite:///demo.db python -m uvicorn main:app --host 127.0.0.1 --port 8765
```

Buka [dashboard lokal](http://127.0.0.1:8765). Untuk menjalankan kembali, masuk ke `app`, aktifkan lingkungan virtual, dan ulangi perintah terakhir. Gunakan **Ctrl+C** untuk menghentikan server.

### Docker Compose dan PostgreSQL

Pilihan ini memerlukan Docker dengan Compose dan kontainer Linux. Tidak perlu memasang Python atau Node.js pada host. Hentikan server lokal jika port 8765 sudah digunakan.

1. Masuk ke `app` dan buat berkas `.env` di samping `compose.yaml`.
2. Isi satu baris `DB_PASSWORD=GANTI_DENGAN_NILAI_ACAK`. Ganti contoh tersebut dengan nilai acak alfanumerik panjang sebelum menjalankan Docker. Simpan berkas ini hanya di komputer lokal.
3. Jalankan perintah berikut dari folder `app`.

```bash
docker compose up --build
```

Buka [dashboard lokal](http://127.0.0.1:8765). Untuk berhenti, jalankan `docker compose down` dari folder yang sama. Data PostgreSQL berada di volume Docker terpisah dari SQLite. Konfigurasi ini menjalankan mode demo.

## Demo pertama

1. Gunakan **Admin Demo** di bagian bawah menu. Instalasi baru mulai memantau secara otomatis pada 2 sampel per detik.
2. Pilih **Campuran** dan **5 / detik**. Amati perubahan distribusi deteksi, peta dunia, dan lima temuan terbaru.
3. Pilih **Login gagal**. Buka **Deteksi ancaman → Detail → Ambil insiden**. Periksa nama penanggung jawab di **Insiden** dan catatan tindakan di **Jejak audit**.
4. Pilih **Eksfiltrasi nilai**. Di **Analitik risiko**, periksa bukti, skor, tingkat ancaman, dan respons simulasi.
5. Klik **Jeda** untuk meninjau hasil tanpa sampel baru. Gunakan **Audit COBIT** untuk membaca ringkasan, lalu **Laporan** untuk mengunduh PDF atau Excel. CSV tersedia di **Analitik risiko**.
6. Untuk melanjutkan, klik **Mulai**. Tutup server dengan **Ctrl+C** setelah selesai. Menutup tab saja tidak menghentikan pengumpulan data.

> [!WARNING]
> **Reset Simulasi** berlaku untuk semua pengguna yang terhubung ke server demo yang sama. Setelah konfirmasi, aplikasi menghapus penghitung, analitik, temuan serangan, tiket deteksi, dan riwayat grafik. Akun, jejak audit, dan contoh kerentanan tetap ada. Skenario kembali ke Normal. Ekspor laporan terlebih dahulu jika diperlukan.

## Fitur

| Menu | Fungsi |
| --- | --- |
| Ringkasan | Skor keamanan, statistik, kartu ancaman, grafik, peta, dan lima deteksi terbaru |
| Kinerja server | CPU, memori, disk, trafik, latensi p95, galat 5xx, login gagal, dan data keluar |
| Deteksi ancaman | Bukti, waktu WIB, IP contoh, tingkat ancaman, rekomendasi mitigasi, dan tiket terkait |
| Kerentanan | Dua contoh temuan untuk latihan penanganan dan penugasan |
| Insiden | Pencarian, filter status, ambil tiket, selesaikan, atau buka kembali |
| Notifikasi | Daftar temuan berstatus Baru di aplikasi |
| Jejak audit | Riwayat perubahan skenario, status, peran, reset, dan ekspor |
| Pengguna | Pengaturan peran akun contoh |
| Laporan | PDF dan XLSX dengan ringkasan dan hingga 200 tiket terbaru |
| Analitik risiko | Peringkat 10 IP, distribusi tingkat ancaman, peta risiko, tren anomali, 50 deteksi aturan terbaru, dan CSV |
| Audit COBIT | Ringkasan manajer audit dan pemetaan latihan DSS05.01–DSS05.07 |

### Skenario simulasi

| Skenario | Yang dihasilkan | Ambang aturan |
| --- | --- | --- |
| Normal | Aktivitas dasar sintetis | Tidak ada aturan yang sengaja dipicu |
| Campuran | Satu dari tiga skenario acak per sampel, yaitu lonjakan trafik, login gagal, atau ekspor besar | Mengikuti jenis terpilih |
| DoS / DDoS | Lonjakan trafik | ≥ 200 permintaan/detik |
| Brute Force | Login gagal berulang | ≥ 6 kegagalan/detik |
| Data Scraping | Volume data keluar tinggi | ≥ 80 MB/detik |
| Eksfiltrasi nilai | Ekspor bertanda data nilai sintetis | ≥ 80 MB/detik dengan penanda skenario nilai |

Kecepatan 1–5 sampel per detik mengatur seberapa sering generator membuat catatan. Angka permintaan per detik di dalam catatan adalah metrik simulasi yang berbeda. Ambang di atas merupakan contoh pembelajaran.

![Peta simulasi dengan jalur berwarna menuju Jakarta](app/map-test.png)

Peta menampilkan deteksi per negara dan jenis serangan. Titik tujuan berada di Jakarta. Garis mewakili aktivitas 10 detik terakhir, sedangkan angka negara bersifat kumulatif. Klik negara untuk melihat IP dan waktu terakhir. **Jeda animasi** hanya menghentikan gerakan panah. Gunakan **Jeda** di kontrol simulasi untuk menghentikan generator.

## Cara membaca data

| Indikator | Cara menghitung |
| --- | --- |
| Sampel | Satu catatan metrik yang diproses |
| Anomali | Sampel yang ditandai aturan, model, atau keduanya. Dihitung sekali per sampel |
| Deteksi | Setiap pelanggaran aturan. Inilah sumber distribusi, kartu, dan peta |
| Insiden | Deteksi sejenis dikelompokkan dalam tiket selama 60 detik |
| Temuan terbaru | Lima deteksi individual beserta nomor tiket. Beberapa baris bisa memiliki nomor yang sama |
| Skor keamanan | 100 dikurangi rata-rata risiko hingga 100 sampel terakhir, dibulatkan |
| Waktu model | Rata-rata durasi inferensi Isolation Forest dalam milidetik |

Distribusi tetap tersimpan setelah refresh. Grafik aktivitas menampilkan 120 sampel terbaru di memori. Analitik v2 dihitung sejak pertama kali versi ini dijalankan atau sejak reset. Pada instalasi lama, total historis dapat lebih besar daripada statistik v2.

### Model dan skor risiko

Isolation Forest dilatih secara lokal dengan 3.000 sampel normal sintetis. Model menerima nilai terbesar dari tiga rasio, yaitu permintaan/detik dibagi 140, login gagal/detik dibagi 5, dan MB keluar/detik dibagi 18. Margin negatif menandai anomali. Sinyal model saja dapat muncul pada grafik tanpa menghasilkan tiket.

| Kondisi | Risiko simulasi |
| --- | ---: |
| Tidak ada sinyal | 0 |
| Hanya model yang memberi sinyal | 35 |
| Sedang, mulai 1 kali ambang | 45 |
| Tinggi, mulai 1,5 kali ambang | 70 |
| Kritis, mulai 2 kali ambang | 90 |

Jika aturan dan model sama-sama memberi sinyal, skor aturan bertambah 5 poin. Skor merupakan indikator latihan, bukan probabilitas serangan. Status COBIT memerlukan penilaian auditor dan pemeriksaan bukti. Area tanpa sumber data ditandai **Belum terukur**.

## Hak akses demo

| Kemampuan | Pengamat | Analis | Admin |
| --- | :---: | :---: | :---: |
| Membaca dashboard dan laporan di layar | Ya | Ya | Ya |
| Mengubah status insiden dan mengunduh laporan | — | Ya | Ya |
| Mengatur simulasi dan melakukan reset | — | — | Ya |
| Mengubah peran serta melihat jejak audit | — | — | Ya |

Pemilih identitas demo tersedia untuk latihan. Siapa pun yang memiliki akses ke demo dapat berganti identitas. Lihat [kontrak staging](app/README.md#staging) sebelum menghubungkan sumber data lain.

## Arsitektur

```mermaid
flowchart LR
    A[Generator demo] --> B[FastAPI]
    P[Prometheus staging] -.-> B
    B --> C[Aturan deteksi]
    B --> D[Isolation Forest demo]
    C --> E[SQLAlchemy]
    D --> E
    E --> F[(SQLite atau PostgreSQL)]
    B -->|Server-Sent Events| G[React dan ECharts]
    G -->|Kontrol dan laporan| B
```

Antarmuka menggunakan React, TypeScript, Tailwind CSS, ECharts, dan Vite. Backend menggunakan FastAPI, Uvicorn, SQLAlchemy, dan scikit-learn. ReportLab dan openpyxl menghasilkan PDF dan XLSX. FastAPI menyajikan antarmuka hasil build dan API pada satu port.

- [Dokumentasi API lokal](http://127.0.0.1:8765/docs) tersedia saat server berjalan.
- [Panduan teknis](app/README.md) menjelaskan struktur kode, penyimpanan, endpoint, dan konfigurasi staging.

## Pengujian

Jalankan setelah build dari folder `app`. Tes Python menggunakan SQLite di memori.

```powershell
# Windows PowerShell
.\.venv\Scripts\python.exe -m unittest -v
```

```bash
# Linux dan macOS dengan venv aktif
python -m unittest -v
```

Di Windows dengan Chrome terpasang, jalankan `node v2-test.mjs`. Skrip menjalankan server sementara di port 18765 dan menguji skenario, kecepatan, jeda, navigasi audit, reset, serta pemuatan ulang. Skrip ini juga memperbarui gambar pratinjau lokal.

## Pemecahan masalah

| Gejala | Langkah |
| --- | --- |
| `python` atau `npm` tidak ditemukan | Periksa instalasi dan PATH, lalu buka terminal baru |
| Folder `dist` tidak ditemukan | Jalankan `npm ci` lalu `npm run build` di `app` sebelum memulai FastAPI |
| `ModuleNotFoundError` | Pasang kembali `requirements.txt` menggunakan Python dari `.venv` |
| Port 8765 sudah digunakan | Hentikan server sebelumnya sebelum membuka instance lain |
| Angka tidak bergerak | Periksa koneksi, pilih Campuran, lalu klik Mulai jika pemantauan dijeda |
| Tampilan masih versi lama | Jalankan build ulang lalu tekan Ctrl+F5 di Chrome |
| Data berbeda setelah berpindah ke Docker | SQLite lokal dan volume PostgreSQL menyimpan data secara terpisah |

## Kontribusi dan publikasi

Sertakan langkah reproduksi dan hasil pengujian saat mengusulkan perubahan. Gunakan data sintetis untuk contoh dan tangkapan layar. Jangan menyertakan database, berkas `.env`, token, atau log berisi data pribadi dalam commit.

Batas negara berasal dari [Natural Earth](https://www.naturalearthdata.com/) dan disimpan di [world.json](app/public/world.json). Peta tidak mengirim IP ke layanan geolokasi.

Belum ada lisensi perangkat lunak yang ditetapkan dalam repositori ini. Pemilik proyek perlu menentukan ketentuan penggunaan dan distribusi ulang.

