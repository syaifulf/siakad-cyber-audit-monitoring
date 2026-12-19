# Panduan teknis SIAKAD SecOps 2.0

Mulai dari [README utama](../README.md) untuk instalasi, demo pertama, interpretasi skor, dan pengujian. Semua perintah pengembangan di bawah dijalankan dari folder `app`.

## Struktur kode

| Berkas | Tanggung jawab |
| --- | --- |
| [main.py](main.py) | Aplikasi FastAPI, penyimpanan, kontrol akses, aliran SSE dan ekspor |
| [sources.py](sources.py) | Pembuatan sampel demo, pembacaan Prometheus dan aturan ambang |
| [insights.py](insights.py) | Pelatihan Isolation Forest, perhitungan risiko dan agregasi analitik demo |
| [main.tsx](main.tsx) | Navigasi, kontrol simulasi, metrik, tiket, detail temuan dan pengguna |
| [Intel.tsx](Intel.tsx) | Ringkasan manajer, peta risiko, DSS05 dan daftar deteksi |
| [World.tsx](World.tsx) | Peta ECharts, pengelompokan negara dan animasi arah serangan |
| [style.css](style.css), [cyber.css](cyber.css) | Tema terang dan gelap, tata letak responsif |
| [public/world.json](public/world.json) | Batas negara yang dimuat secara lokal |
| [requirements.txt](requirements.txt), [package-lock.json](package-lock.json) | Dependensi Python dan versi paket npm |
| [Dockerfile](Dockerfile), [compose.yaml](compose.yaml) | Build aplikasi dan demo PostgreSQL |
| [test_app.py](test_app.py), [v2-test.mjs](v2-test.mjs) | Pengujian backend dan antarmuka |

## Menjalankan dan memperbarui

Gunakan satu worker Uvicorn. Setiap proses membuat pengumpul data sendiri, sehingga beberapa worker dapat menghasilkan hitungan ganda. Perubahan frontend memerlukan build baru. Peluncur Windows melewati build jika `dist/index.html` sudah ada.

```powershell
# PowerShell, setelah memperbarui kode
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe -m unittest -v
.\start.cmd
```

Pada Linux atau macOS, gunakan `source .venv/bin/activate`, `python` dan `npm` seperti dalam [petunjuk instalasi](../README.md#instalasi). Jangan menyalin `.venv` antar komputer.

## API

Akses [Swagger UI](http://127.0.0.1:8765/docs) atau [skema OpenAPI](http://127.0.0.1:8765/openapi.json) setelah server berjalan.

| Metode | Jalur | Hasil |
| --- | --- | --- |
| GET | `/api/feed` | Snapshot JSON melalui Server-Sent Events. Klien menyambung ulang ketika stream berakhir |
| POST | `/api/change` | Perubahan status tiket, peran atau simulasi. Mengembalikan snapshot terbaru |
| GET | `/api/report/pdf` | Rekap PDF untuk Admin dan Analis |
| GET | `/api/report/xlsx` | Rekap Excel untuk Admin dan Analis |
| GET | `/api/report/csv` | Maksimal 50 deteksi aturan terakhir untuk Admin dan Analis dalam demo |

Dalam demo, header `X-Demo` berisi ID akun contoh. Tanpa header, backend memilih akun 1, yaitu Admin Demo. Jangan memperlakukan pemilih akun ini sebagai autentikasi.

Contoh isi JSON untuk mengatur kecepatan menjadi tiga sampel per detik di demo.

```json
{
  "kind": "speed",
  "id": 0,
  "value": "3"
}
```

| `kind` | `id` | `value` | Akses |
| --- | --- | --- | --- |
| `scenario` | 0 | Campuran, Normal, Lonjakan trafik, Login gagal, Ekspor besar, Eksfiltrasi nilai | Admin demo |
| `speed` | 0 | String angka 1–5 | Admin demo |
| `run` | 0 | `on` atau `off` | Admin demo |
| `case` | ID tiket | Baru, Diproses, Selesai | Admin atau Analis |
| `role` | 2 atau 3 | Admin, Analis, Pengamat | Admin demo |
| `reset` | 0 | Normal | Admin demo, menghapus data simulasi bersama |

## Penyimpanan dan sinkronisasi

SQLite lokal dibuat sebagai `demo.db` di folder kerja. Docker menggunakan database PostgreSQL `siakad` pada volume `data`. Cadangkan database yang digunakan sebelum pemutakhiran. Aplikasi membuat tabel yang belum ada saat startup, tetapi tidak memiliki sistem migrasi skema otomatis.

| Tabel | Isi |
| --- | --- |
| `cases` | Tiket deteksi dan temuan kerentanan. UI serta laporan membaca maksimal 200 terbaru |
| `recent_detections` | Lima deteksi individual terakhir yang berelasi dengan tiket |
| `detection_totals` | Penghitung kumulatif per jenis dan kelompok negara simulasi |
| `demo_analytics` | Ringkasan model, peringkat IP, 50 deteksi, 100 skor risiko, dan hingga 60 menit aktif |
| `audit` | Riwayat tindakan. Admin melihat 100 catatan terbaru |
| `users` | Tiga identitas dan peran demo |

Grafik memegang 120 sampel di memori. Saat proses dimulai ulang, grafik mulai lagi, kecepatan kembali ke 2 sampel/detik dan generator aktif. Skenario terakhir dibaca dari audit. Jeda animasi bersifat lokal pada tampilan. Jeda generator berlaku untuk semua tab.

Dua jenis ekspor memiliki unit berbeda. CSV memuat deteksi individual, sedangkan PDF dan XLSX menggunakan tiket. Ekspor ini bukan cadangan seluruh database.

## Validasi model

Isolation Forest menggunakan 64 pohon, `contamination=0.01` dan `random_state=42`. Data latihan berasal dari `simulate(i, 1)` untuk 0 ≤ i < 3000. Jalankan contoh berikut dari Python dengan lingkungan proyek aktif untuk menghitung jumlah prediksi anomali pada sampel sintetis terpisah.

```python
from insights import model, vector
from sources import scenarios, simulate

estimator = model()
for k in range(1, 6):
    samples = [vector(simulate(i, k)) for i in range(20000, 21000)]
    flags = estimator.predict(samples) == -1
    print(scenarios[k], int(flags.sum()), "/", len(samples))
```

Model menerima satu fitur gabungan. Pemisahan jenis serangan dilakukan oleh aturan. Skenario ekspor nilai memiliki penanda sintetis dan tidak membuktikan bahwa volume transfer saja dapat mengidentifikasi isi data. Untuk evaluasi lapangan, pisahkan data latihan dan pengujian, sertakan periode KRS yang sah, dan ukur kesalahan deteksi.

## Staging

Mode staging adalah dasar integrasi baca-saja untuk satu layanan Prometheus. Pengelolaan tiket masih menulis ke database SecOps sendiri. Gunakan database khusus dan satu worker. Jangan gunakan `start.cmd` atau konfigurasi Compose bawaan untuk staging karena keduanya menetapkan mode demo.

Konfigurasikan variabel berikut pada lingkungan proses sebelum memulai Uvicorn. Berkas `.env` untuk Docker Compose tidak otomatis dibaca oleh proses Python lokal.

| Variabel | Nilai yang diharapkan |
| --- | --- |
| `MODE` | `staging` |
| `DATABASE_URL` | URL SQLAlchemy untuk database terpisah, misalnya skema `postgresql+psycopg` |
| `HOSTS` | Hostname yang diizinkan, dipisahkan koma tanpa spasi |
| `PROM_URL` | URL dasar Prometheus internal yang dapat diakses proses |
| `ISSUER` | Penerbit token akses yang diharapkan |
| `PUBLIC_KEY` | Kunci publik RSA dalam PEM untuk verifikasi RS256 |
| `MFA_ACR` | Nilai klaim `acr` yang disepakati dengan penyedia identitas |

Backend membaca `/api/v1/query` sekitar setiap 10 detik dan menyajikan snapshot SSE sekitar setiap 2 detik. Sediakan tepat satu seri untuk setiap nama berikut.

| Seri | Satuan |
| --- | --- |
| `siakad_cpu`, `siakad_ram`, `siakad_disk`, `siakad_errors` | Persen |
| `siakad_rps` | Permintaan per detik |
| `siakad_latency` | Latensi p95 dalam milidetik |
| `siakad_failed` | Login gagal per detik |
| `siakad_out` | MB keluar per detik |
| `siakad_heartbeat` | Waktu Unix dalam detik dari pengumpulan lengkap terakhir |

Seri hilang, duplikat, nilai tidak valid, atau selisih heartbeat lebih dari 60 detik membuat sumber tidak tersedia. Nilai terakhir dapat tetap terlihat. Mode ini tidak beralih ke simulasi ketika koneksi gagal.

Gateway OIDC pada origin yang sama perlu menangani login dan MFA, membuang header Authorization yang dipasok klien, serta meneruskan token akses terverifikasi. Backend memeriksa penerbit, tanda tangan RS256, audience `siakad`, `exp`, `sub`, `acr`, dan `role`. Peran yang dikenali ialah Admin, Analis, dan Pengamat. Gunakan pengenal subjek yang tidak memuat informasi pribadi.

### Pekerjaan sebelum pilot

- Siapkan gateway, TLS, pembatasan akses langsung ke backend, pengelolaan sesi, CSRF, dan rotasi kunci.
- Sediakan exporter dan aturan agregasi Prometheus. Log akses terpisah diperlukan untuk IP dan lokasi aktual.
- Validasi kegagalan kolektor, kedaluwarsa sesi, otorisasi, dan pemulihan database.
- Tentukan retensi data, perlindungan bukti audit, migrasi skema, serta kapasitas penyimpanan.
- Keycloak, Wazuh, Alloy, Loki, dan Alertmanager tidak disediakan oleh Compose ini. Model demonstrasi tidak dijalankan pada staging.

## Sebelum dipublikasikan

Publikasikan folder utama beserta `app/` agar tautan dokumentasi dan gambar tetap valid. Sertakan `package-lock.json`, `public/world.json`, dan kedua gambar pratinjau. Periksa isi commit sebelum mengunggah, khususnya `.env`, `demo.db`, berkas cadangan, dan log. Jika membuat ZIP manual, aturan `.gitignore` tidak otomatis menyaring isinya.

Sumber batas wilayah adalah [Natural Earth 1:110m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson). Versi lokal menyimpan geometri dan nama negara tanpa Antarktika.

