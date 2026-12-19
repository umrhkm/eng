# Dialogi Signature — Digital Twin 3D

Digital twin 3D ruang makan, dibangun dari foto referensi: taman dalam ruangan dengan pohon di kedua sisi panjang, island sofa abu-abu saling membelakangi dengan sekat kaca buram, meja kayu ber-inlay granit, kursi rotan, kursi tali, kursi lounge, plafon bilah kayu dengan LED strip, dinding logo, dan ruang makan belakang di balik pintu kaca geser.

## Menjalankan

```powershell
cd app
npm install
npm run dev
```

Buka http://localhost:5173. Untuk build produksi: `npm run build` (hasil di `app/dist`).

## Menjalankan di VM + Cloudflare Tunnel

Butuh Node.js 22 (atau ≥ 20.19) dan `cloudflared`.

```bash
git clone https://github.com/umrhkm/eng.git
cd eng/app
npm ci
npm run serve            # build lalu sajikan di 0.0.0.0:4173
```

Di terminal kedua (atau dalam `tmux`/`screen` supaya tetap jalan setelah SSH ditutup):

```bash
cloudflared tunnel --url http://localhost:4173
```

- **Tamu:** bagikan `https://<acak>.trycloudflare.com/view`.
- **Setting dari laptop Anda:** buka `https://<acak>.trycloudflare.com/?key=<kunci>`. Kuncinya dicetak saat `npm run serve` start, dan juga ada di `app/data/admin-key.txt` di VM.
- **Data layout disimpan di `app/data/state.json` di VM** dan tidak ikut ter-commit. Untuk memindahkan layout dari PC ini: Setting → Ekspor JSON di sini, lalu Impor di halaman setting VM.

Update kode: `git pull && npm ci && npm run serve`.

## Mode

| Mode | Fungsi |
| --- | --- |
| **Jalan-jalan** | First-person. `WASD`/panah bergerak, `Shift` lari, mouse untuk melihat, klik kaca sekat (titik tengah layar) untuk buka/tutup, `Esc` keluar. Ada kolisi dengan dinding, island, meja dan kursi. |
| **Lihat** | Orbit: putar, geser, dan zoom ruangan. Plafon otomatis disembunyikan saat kamera di atas. |
| **Setting** | Klik dan seret meja/kursi untuk memindahkan (snap 5 cm). Pilih banyak dengan `Shift`/`Ctrl`+klik atau `Shift`+seret kotak di area kosong (`Ctrl+A` untuk semua); menyeret salah satu item memindahkan semua yang terpilih, dan putaran berlaku untuk seluruh kelompok. `Q`/`E` memutar 15° (`Shift` = 90°), `R` 90°, panah menggeser, `Ctrl+D` duplikat, `Del` hapus. Tambah furnitur dari panel, tampak atas (denah), ekspor/impor JSON, reset. Sofa abu-abu tetap di tempat. |

Dock **Sekat kaca** di bawah membuka/menutup keempat panel kaca di belakang sofa (per panel atau sekaligus). Toggle **Siang/Malam** mengganti pencahayaan; **HQ/Ringan** mematikan AO, bloom, dan sebagian lampu untuk laptop yang lebih lemah. Layout dan posisi sekat tersimpan otomatis di browser (localStorage).

## Setting vs tampilan (view-only)

Server (`npm run dev` atau `npm run serve`) menyimpan layout bersama di `app/data/state.json`, lalu menyiarkan setiap perubahan ke semua yang sedang membuka.

| Halaman | Siapa | Bisa apa |
| --- | --- | --- |
| `http://localhost:PORT/` di PC ini | Anda (admin otomatis) | Semua: setting, nama kursi, sekat, langkah acara |
| `http://ALAMAT:PORT/?key=KUNCI` | Perangkat lain yang boleh mengatur | Sama seperti admin. Kunci ada di `app/data/admin-key.txt`, juga dicetak saat server start dan bisa disalin dari panel Setting → Bagikan |
| `http://ALAMAT:PORT/view` | Tamu/keluarga | Hanya Lihat & Jalan-jalan, ikut berubah langsung (layout, nama, sekat, langkah acara LIVE) |

Siapa pun yang membuka `/` dari perangkat lain tanpa kunci otomatis mendapat halaman tampilan. Lewat Cloudflare Tunnel, bagikan `https://….trycloudflare.com/view`.

## Nama kursi & rangkaian acara

- **Setting → pilih kursi → "Nama yang duduk".** Untuk kursi di sofa, pakai item **Penanda duduk sofa**. Nama tampil sebagai label di atas kursi; tombol **Nama** di toolbar menyalakan/mematikannya.
- **Nama awal mengikuti denah:** meja panjang (10 per sisi), anak-anak di sofa timur, serta Alaya & Raga di kursi lounge.
- **Panel Rangkaian acara** (kiri): klik langkah untuk menyorot orang yang terlibat (label emas) dan mengarahkan kamera.
  - Admin memilih langkah yang tampil sebagai **LIVE** di halaman tampilan.
  - Penonton bisa melihat langkah lain sendiri lalu kembali dengan **Ikuti acara langsung**.
- **Ejaan lain** diatur di `ALIASES` (`app/src/schedule.ts`), misalnya Mas Naufal = Mas Nopal dan Bapak Santo = Bapak. Catatan dalam kurung diabaikan saat mencocokkan, jadi "Umar (CPP)" tetap cocok dengan Umar.
- **Teks acara** ada di `STEPS` dalam file yang sama.

## Stack (disederhanakan)

- **Runtime:** three.js 0.187 + @react-three/fiber 9 + drei 10 + @react-three/postprocessing (N8AO, Bloom, tone mapping AgX, SMAA, Vignette), state dengan zustand.
- **Aset:** semua model prosedural (`app/src/models`), digabung per material sehingga tiap furnitur hanya beberapa draw call. Semua tekstur (parket, granit, rotan, anyaman tali, beton, kulit kayu, daun, kisi kumiko) dibuat di canvas, jadi tidak ada unduhan aset dan tidak ada GLB yang perlu dirawat.
- **Pengetahuan agent:** skill terpasang di `.claude/skills/`: 13 skill `threejs-*` dari CloudAI-X/threejs-skills, ditambah skill 3D yang relevan dari MengTo/Skills (virtual tour, material kayu, pencahayaan kayu, floorplan intro, model high-poly). Repo lengkapnya ada di `vendor/`, begitu juga `lygia` (pustaka shader) sebagai referensi.
- **Tidak dipakai:** TSL/WebGPU, karena WebGLRenderer + postprocessing sudah memberi kualitas yang sama dan lebih stabil di berbagai browser. Sculta (layanan CAD cloud, perlu akun); bila nanti ada model GLB presisi dari sana, model itu bisa menggantikan fungsi di `app/src/models/furniture.ts` satu per satu.

## Struktur

```
app/src/
  layout.ts          dimensi ruang, katalog furnitur, layout awal
  store.ts           state (mode, item, sekat, siang/malam) + persist
  collision.ts       kolisi pejalan (lingkaran vs kotak/OBB)
  textures.ts        tekstur prosedural (canvas)
  materials.ts       material bersama
  models/            builder geometri, furnitur, pohon
  scene/             Room, Garden, Island (sofa+sekat), Furniture (drag),
                     Player (first-person), Lighting, Scene (kamera+efek)
  ui/Hud.tsx         toolbar, panel Setting, dock sekat
```

## Tata letak (mengikuti denah kasar)

- Lorong masuk lurus dari pintu depan (portal kayu) sampai ujung selatan island sofa, berakhir di meja tinggi dengan bangku dan patung bola. Dinding lorong berupa kisi kayu, dengan **hidden door** barat dan timur di samping kolom kayu yang bisa dibuka ke masing-masing ruang.
- **Island sofa:** sofa abu-abu saling membelakangi, dipisah **kaca sekat** dengan 4 panel yang bisa diputar terbuka. Sofanya tetap berdekatan, baik sekat terbuka maupun tertutup.
- **Ruang timur:** meja panjang 20 kursi di sepanjang taman, dinding logo di sisi utara.
- **Ruang barat:** blok meja keluarga di sisi taman dan toilet berkaca di pojok utara.
- **Jalur jendela depan:** di balik deretan pintu kaca, berisi meja panjang di sepanjang jendela fasad.

Ukurannya perkiraan karena belum ada denah berskala: bangunan ±18,8 × 14,5 m (ruang barat 7 m, island 3,8 m, ruang timur 8 m) plus taman 2,2 m di tiap sisi. Semua angka ada di `ROOM`, `ISLAND`, `HIDDEN_DOOR`, dan `defaultLayout()` di `app/src/layout.ts`.
