/**
 * KONTEN RESMI IPHI — hasil riset sumber publik terverifikasi (Desember 2026).
 *
 * SATU SUMBER untuk dua jalur penerapan:
 *  1. scripts/lib/seed-core.mjs      → database baru (bootstrap serverless Vercel
 *     & pengembangan lokal) sehingga situs LANGSUNG menampilkan data resmi.
 *  2. scripts/apply-official-data.mjs → memperbarui database yang SUDAH berjalan.
 *
 * PRINSIP AKURASI:
 * - Hanya nama, jabatan, tanggal, dan keputusan yang terverifikasi dari sumber
 *   publik yang dimuat (lihat SOURCES di akhir berkas).
 * - Data yang belum ada di sumber publik ditandai eksplisit "(menunggu SK resmi)"
 *   — TIDAK ADA nama yang dikarang.
 * - Konten CMS memakai subset Markdown renderer situs: ##, ###, **bold**,
 *   daftar bernomor/titik, paragraf (tanpa link/tabel/tanda *miring*).
 */

/** Unit akar — Pengurus Pusat hasil Muktamar VIII. */
export const PUSAT_ORG = {
  name: "Pengurus Pusat Ikatan Persaudaraan Haji Indonesia (PP IPHI)",
  address: "Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140",
  phone: "(021) 8576645",
  email: "ppiphi@yahoo.co.id",
  tenureStart: "2026-09-20",
  tenureEnd: "2031-09-19",
  skNumber: "Keputusan Muktamar VIII IPHI Tahun 2026",
  skDate: "2026-09-20",
};

/** Pengurus pusat terverifikasi (bendahara & jabatan lain menunggu SK resmi). */
export const PUSAT_OFFICERS = [
  {
    position: "Ketua Umum",
    name: "Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si.",
    startDate: "2026-09-20",
  },
  {
    position: "Sekretaris Jenderal",
    name: "Dr. H. Abidinsyah Siregar, DHSM., MBA., M.Kes.",
    startDate: "2026-09-20",
  },
  {
    position: "Bendahara Umum",
    name: "(Menunggu pengesahan SK resmi dari PP IPHI)",
    startDate: "2026-09-20",
  },
];

/**
 * Pengurus Wilayah yang terverifikasi dari sumber publik (unit + pengurus
 * yang disebut nama oleh sumber). Unit PW lain tetap dapat ditambahkan
 * admin pusat melalui modul organisasi.
 */
export const PW_UNITS = [
  {
    code: "W-KALTENG",
    name: "IPHI Wilayah Kalimantan Tengah",
    address: "Palangka Raya",
    workArea: "Provinsi Kalimantan Tengah",
    tenureStart: "2025-12-13",
    tenureEnd: "2030-12-12",
    officers: [
      {
        position: "Ketua",
        name: "Dr. H. Rahmat Nasution Hamka",
        startDate: "2025-12-13",
      },
    ],
  },
  {
    code: "W-SULSEL",
    name: "IPHI Wilayah Sulawesi Selatan",
    address: "Makassar",
    workArea: "Provinsi Sulawesi Selatan",
    tenureStart: null,
    tenureEnd: null,
    officers: [
      {
        position: "Ketua Harian",
        name: "Dr. H. Abubakar Wasahua",
        startDate: null,
      },
    ],
  },
];

/* ============================================================
   HALAMAN CMS RESMI
   ============================================================ */

export const CMS_PROFIL = `## Tentang IPHI

Ikatan Persaudaraan Haji Indonesia (IPHI) adalah organisasi kebajikan independen, berakidah Islam, dan berasaskan Pancasila — wadah persaudaraan para alumni haji Indonesia yang bertujuan memelihara dan mengupayakan pelestarian haji mabrur guna meningkatkan partisipasi umat dalam pembangunan bangsa.

**Berdiri:** melalui Muktamar 22–24 Sya'ban 1410 H, bertepatan 20–22 Maret 1990 M, di Jakarta.
**Kedudukan:** meliputi seluruh wilayah Republik Indonesia.
**Sekretariat Pusat:** Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur 13140.
**Telp/Faks:** (021) 8576645 · **Email:** ppiphi@yahoo.co.id
**Merek dan logo:** terdaftar pada Direktorat Jenderal Kekayaan Intelektual Kemenkumham RI (IDM000993315, 1 September 2022).

Logo IPHI menggambarkan Ka'bah dengan kubah masjid dan lingkaran rantai berwarna hijau, kuning, hitam, dan putih, bertuliskan nama "Ikatan Persaudaraan Haji Indonesia (IPHI)" dalam satu kesatuan.

## Kepengurusan 2026–2031

Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. menjabat Ketua Umum Pengurus Pusat IPHI masa bakti 2026–2031 hasil Muktamar VIII (Jakarta, 19–20 September 2026), dengan Sekretaris Jenderal Dr. H. Abidinsyah Siregar, DHSM., MBA., M.Kes. Susunan lengkap dan pengurus wilayah tersedia pada halaman Pengurus dan Struktur Organisasi.

## Tugas dan Fungsi

- Penyuluhan, pembimbingan, dan pembinaan kepada calon jemaah haji dan para haji Indonesia.
- Wahana penghimpun potensi para haji, penyerap dan penyalur aspirasi umat.
- Mempererat ukhuwah Islamiyah serta ikut menyukseskan program pembangunan bangsa.

Catatan: halaman ini dikelola administrator melalui CMS; narasi resmi final disahkan pengurus pusat.`;

export const CMS_SEJARAH = `## Sejarah IPHI

IPHI berdiri melalui Muktamar pada 22–24 Sya'ban 1410 H, bertepatan 20–22 Maret 1990 M di Jakarta. Muktamar I menetapkan 22 Maret 1990 sebagai hari lahir resmi organisasi dan memilih Dr. H. Sulastomo, MPH sebagai Ketua Umum pertama (1990–1993), dengan Sekretaris Jenderal Drs. H. Mubarok, M.Si. Sulastomo kembali memimpin periode kedua (1993–1996) melalui Muktamar II yang diselenggarakan 13–16 September 1993 di Jakarta.

### Akar Pembentukan

- **Pertemuan Orientasi Orpeha I (6–9 Juni 1982):** dihadiri wakil 12 provinsi; menjadi cikal bakal pemikiran AD/ART bagi organisasi persaudaraan haji (orpeha).
- **Pertemuan Orpeha II (5–8 Desember 1985, Jakarta):** para haji Indonesia sepakat membentuk satu wadah persaudaraan haji — Ikatan Persaudaraan Haji Indonesia — dengan AD/ART yang disusun berdasarkan UU No. 8 Tahun 1985 tentang Organisasi Kemasyarakatan.
- **Muktamar I (20–22 Maret 1990, Jakarta):** IPHI resmi berdiri menaungi orpeha se-Indonesia.

### Kiprah Organisasi

- Ikut memprakarsai berdirinya Rumah Sakit Haji di empat embarkasi (Jakarta, Surabaya, Medan, dan Ujung Pandang).
- Mendirikan bank prakreditan rakyat, menerbitkan Majalah Amanah, serta menyelenggarakan Turnamen Golf Amal IPHI.
- Pada 1 September 2022 merek dan logo IPHI resmi tercatat pada Direktorat Jenderal Kekayaan Intelektual Kemenkumham RI (IDM000993315).

### Muktamar VII dan Konsolidasi (2021–2024)

Muktamar VII diselenggarakan pada 12 Juni 2021 di Jakarta. Periode 2021–2024 diwarnai dinamika kepengurusan internal yang diselesaikan melalui jalur musyawarah dan hukum. Melalui Rapat Kerja Nasional Terbatas pada 26–27 Oktober 2024 di Jakarta — dihadiri perwakilan 30 Pengurus Wilayah dengan tema "Satukan Tekad Menegakkan Kebenaran, Teguhkan Hati Menjaga Kemabruran" — Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. ditetapkan secara aklamasi sebagai Ketua Umum definitif.

### Muktamar VIII (2026)

Muktamar VIII digelar 19–20 September 2026 di Hotel Maxone, Jalan Wachid Hasyim, Jakarta, dihadiri 23 Pengurus Wilayah dan 47 Pengurus Daerah yang berhak memberikan suara. Para muktamirin memilih kembali Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. secara aklamasi sebagai Ketua Umum Pengurus Pusat IPHI masa bakti 2026–2031.

Catatan: narasi resmi final dan arsip Muktamar III–VI disahkan dan dilengkapi oleh pengurus pusat melalui CMS.`;

export const CMS_VISI_MISI = `## Visi

Terwujudnya Haji Mabrur Sepanjang Hayat.

## Misi

1. Menjaga kemabruran haji.
2. Memberdayakan potensi haji.
3. Mengembangkan dakwah bil-hal demi kemaslahatan umat dan bangsa.

## Tujuan Organisasi (Anggaran Dasar)

Melestarikan haji mabrur dan makbul yang berdaya guna dan berhasil guna dalam pembangunan nasional yang diridai Allah SWT — dilaksanakan dengan semangat persaudaraan dan kebersamaan, musyawarah, gotong royong, serta tolong-menolong.

## Program Kerja Hasil Muktamar VIII (2026–2031)

1. Mendahulukan konsolidasi organisasi, searah dengan semangat asta cita menuju Indonesia Emas 2045.
2. Mendorong pemerintah meningkatkan kualitas pembinaan petugas haji.
3. Meningkatkan kualitas pemberangkatan haji, termasuk rekomendasi pembukaan embarkasi penuh tambahan demi penghematan biaya dan kesehatan jamaah.
4. Membina alumni haji sebagai aset pembangunan bangsa.
5. Berkolaborasi memperkuat jaringan energi dan air bersama lembaga riset nasional (BRIN).`;

export const CMS_AD_ART = `## Dasar Organisasi

IPHI berorganisasi berdasarkan Anggaran Dasar dan Anggaran Rumah Tangga (AD/ART) yang disahkan melalui Muktamar. AD/ART era pembentukan disusun berdasarkan UU No. 8 Tahun 1985 tentang Organisasi Kemasyarakatan; penyelenggaraan organisasi mengikuti peraturan perundangan yang berlaku. Dokumen AD/ART lengkap diterbitkan oleh Pengurus Pusat IPHI — halaman ini merupakan ringkasan pokok dari sumber-sumber publik terverifikasi.

## Tujuan dan Asas

### Tujuan (per Anggaran Dasar)

Melestarikan haji mabrur dan makbul yang berdaya guna dan berhasil guna dalam pembangunan nasional yang diridai Allah SWT.

### Asas Gerak

1. Persaudaraan dan kebersamaan.
2. Musyawarah.
3. Gotong royong.
4. Tolong-menolong.

## Struktur Organisasi

Organisasi berjenjang lima tingkat:

1. **Pengurus Pusat (PP)** — tingkat nasional.
2. **Pengurus Wilayah (PW)** — tingkat provinsi.
3. **Pengurus Daerah (PD)** — tingkat kabupaten/kota.
4. **Pengurus Cabang (PC)** — tingkat kecamatan.
5. **Pengurus Ranting (PR)** — tingkat desa/kelurahan.

Muktamar merupakan forum pengambilan keputusan tertinggi organisasi; kepengurusan berlaku lima tahun (lihat masa bakti PP dan PW terkini).

## Hasil Muktamar VIII (19–20 September 2026, Jakarta)

Bertempat di Hotel Maxone, Jalan Wachid Hasyim, Jakarta, Muktamar VIII dihadiri 23 Pengurus Wilayah dan 47 Pengurus Daerah yang berhak memberikan suara.

### Kepengurusan 2026–2031

1. **Ketua Umum:** Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. — terpilih aklamasi.
2. **Formatur:** Ahmad Yani Basuki (ketua formatur), Abidinsyah Siregar, Thobroni Harun (Lampung), Muhammad Haris (Jawa Tengah), Anwar Pua Geno (NTT).
3. Susunan lengkap pengurus pusat diumumkan bertahap oleh formatur; SK resmi menyusul.

### Keputusan dan Rekomendasi

1. Mendahulukan konsolidasi organisasi menuju Indonesia Emas 2045.
2. Mendorong pemerintah meningkatkan kualitas pembinaan petugas haji, pemberangkatan haji, dan pembinaan alumni haji.
3. Merekomendasikan pemerintah membuka embarkasi penuh tambahan demi penghematan biaya dan kesehatan jamaah.
4. Berkolaborasi memperkuat jaringan energi dan air bersama BRIN.

## Deretan Muktamar

1. **Muktamar I** — Maret 1990, Jakarta: IPHI resmi berdiri; Dr. H. Sulastomo, MPH Ketua Umum pertama (1990–1993).
2. **Muktamar II** — 13–16 September 1993, Jakarta: Sulastomo berlanjut pada periode kedua (1993–1996).
3. **Muktamar VII** — 12 Juni 2021, Jakarta: awal periode yang diwarnai dinamika kepengurusan internal.
4. **Muktamar VIII** — 19–20 September 2026, Jakarta: Ahmad Yani Basuki terpilih aklamasi, PP IPHI 2026–2031.

Arsip penyelenggaraan Muktamar III–VI belum terdokumentasi pada sumber publik yang tersedia dan akan dilengkapi pengurus pusat.`;

/* ============================================================
   BERITA RESMI — Hasil Muktamar VIII
   ============================================================ */

export const NEWS_MUKTAMAR_VIII = {
  slug: "muktamar-viii-iphi-2026",
  title: "Muktamar VIII IPHI: Ahmad Yani Basuki Terpilih Aklamasi Pimpin PP IPHI 2026–2031",
  excerpt:
    "Di Hotel Maxone Jakarta, 23 Pengurus Wilayah dan 47 Pengurus Daerah menyatakan dukungan bulat. Konsolidasi organisasi dan pembinaan alumni haji menjadi prioritas masa bakti baru.",
  category: "berita",
  publishedAt: "2026-09-20 09:00:00",
  body: `Muktamar VIII Ikatan Persaudaraan Haji Indonesia digelar 19–20 September 2026 di Hotel Maxone, Jalan Wachid Hasyim, Jakarta. Sebanyak 23 Pengurus Wilayah dan 47 Pengurus Daerah yang berhak memberikan suara menyatakan dukungan bulat (aklamasi) atas pencalonan kembali Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. sebagai Ketua Umum Pengurus Pusat IPHI masa bakti 2026–2031.

## Keputusan Utama

1. Ketua Umum PP IPHI 2026–2031: Mayjen TNI (Purn.) Dr. H. Ahmad Yani Basuki, M.Si. — terpilih aklamasi.
2. Formatur pengurus pusat: Ahmad Yani Basuki sebagai ketua formatur, dengan anggota Abidinsyah Siregar, Thobroni Harun (Lampung), Muhammad Haris (Jawa Tengah), dan Anwar Pua Geno (NTT).
3. Rekomendasi kepada pemerintah untuk membuka embarkasi penuh tambahan guna menghemat biaya dan menjaga kesehatan jamaah.
4. Penguatan pembinaan petugas haji, kualitas pemberangkatan haji, dan pembinaan alumni haji.

## Program Prioritas

Muktamar menetapkan konsolidasi organisasi sebagai program yang didahulukan, searah dengan semangat asta cita menuju Indonesia Emas 2045, serta kolaborasi penguatan jaringan energi dan air bersama lembaga riset nasional (BRIN).

Semangat islah menjadi nada utama Muktamar. "Kami yang hadir tetap solid — sebaiknya kita kembali bersatu menjadikan IPHI sebagai rumah besar persaudaraan haji merawat haji mabrur," ujar Andi Kusuma, fungsionaris IPHI dari Bangka Belitung.

Informasi lengkap hasil Muktamar tersedia pada halaman AD/ART dan Muktamar. Sekretariat Pusat IPHI: Gedung Persaudaraan Haji, Jl. Tegalan No. 1, Matraman, Jakarta Timur.`,
};

/** Daftar sumber publik yang digunakan (untuk jejak audit). */
export const SOURCES = [
  "khazanah.republika.co.id (tlmbap483) — Muktamar VIII 19–20 Sep 2026 Hotel Maxone Jakarta; Ahmad Yani Basuki aklamasi PP IPHI 2026–2031; 23 PW + 47 PD berhak suara; formatur; keputusan program",
  "khazanah.republika.co.id (tlk3de483) — Muktamar VIII momentum islah & konsolidasi nasional; ±300 peserta PP/PW/PD",
  "sindojabar.com — Muktamar VIII Jakarta Sabtu 19/9/2026; selamat atas terpilihnya Ahmad Yani Basuki",
  "kilasbanten.com — mandat Ketua Umum PP IPHI periode 2026–2031 melalui Muktamar VIII",
  "putaran.id (via Instagram) — Ahmad Yani Basuki Ketua Umum PP IPHI; 23 dari pengurus wilayah hadir; semangat islah",
  "gowamedia.com — Rakernas Terbatas IPHI 26–27 Okt 2024 Jakarta: Ahmad Yani Basuki ditetapkan Ketua Umum definitif; perwakilan 30 PW; tema Rakernas",
  "mmc.kalteng.go.id — PW IPHI Kalteng 2025–2030 dilantik Sekjen IPHI Dr. H. Abidinsyah Siregar, DHSM., MBA., M.Kes. (13 Des 2025); Ketua Dr. H. Rahmat Nasution Hamka",
  "suaramerdeka.com & hajinews.co.id — Abidinsyah Siregar sebagai Sekjen PP IPHI",
  "news.detik.com — Muktamar VII 12 Juni 2021 Grand Sahid Jakarta; Erman Suparno terpilih; sengketa PTUN",
  "kemenag.go.id — Dr. H. Sulastomo Ketua Umum pertama sejak IPHI berdiri 1990",
  "hajinews.co.id (16/8/2021) — Sulastomo Ketua Umum pertama 1990–1993, Sekjen Drs. H. Mubarok, M.Si.; periode kedua 1993–1996",
  "antaranews.com sultra — Muktamar Maret 1990 Jakarta; Sulastomo Ketua Umum, Mubarok Sekjen",
  "ensiklopediaislam.id — Pertemuan Orpeha I (6–9 Juni 1982, 12 provinsi) & Orpeha II (5–8 Des 1985, Jakarta); AD/ART berdasar UU No. 8 Tahun 1985; tujuan per AD; struktur 5 tingkat; program kerja",
  "ihram.republika.co.id — merek & logo IPHI terdaftar Kemenkumham IDM000993315 (1 Sep 2022); kiprah RS Haji 4 embarkasi, bank prakreditan, Majalah Amanah",
  "repository.uinsuku.ac.id — Muktamar II 13–16 September 1993 di Jakarta",
];
