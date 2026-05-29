// ═══════════════════════════════════════════════════════════════
//  ADMIN ENTITIES
//  Tipe data dan konstanta untuk autentikasi admin + OPD
// ═══════════════════════════════════════════════════════════════

export type LoginMode = "nik" | "admin";

export interface AdminAccount {
  username: string;
  password: string;
  role: string;          // "admin_web" | "opd"
  name: string;
  kecamatan: string | null;
  opdNama?: string;      // Full OPD name (only for role === "opd")
  opdKlasters?: number[]; // Klaster yang bisa diakses oleh OPD ini
}

// Daftar akun admin + OPD — sesuaikan sesuai kebutuhan
export const ADMIN_ACCOUNTS: AdminAccount[] = [
  // ── Admin Utama ──
  { username: "admin.web", password: "admin", role: "admin_web", name: "Admin Web", kecamatan: null },

  // ── OPD Accounts ──
  {
    username: "opd.dinsos",
    password: "dinsos123",
    role: "opd",
    name: "Dinas Sosial",
    kecamatan: null,
    opdNama: "Dinas Sosial",
    opdKlasters: [1],
  },
  {
    username: "opd.disperinaker",
    password: "disperinaker123",
    role: "opd",
    name: "Disperinaker",
    kecamatan: null,
    opdNama: "Disperinaker",
    opdKlasters: [2, 3],
  },
  {
    username: "opd.ketahananpangan",
    password: "pangan123",
    role: "opd",
    name: "Dinas Ketahanan Pangan",
    kecamatan: null,
    opdNama: "Dinas Ketahanan Pangan dan Pertanian",
    opdKlasters: [2, 3],
  },
  {
    username: "opd.koperasi",
    password: "koperasi123",
    role: "opd",
    name: "Dinas Koperasi dan UMKM",
    kecamatan: null,
    opdNama: "Dinas Koperasi, Usaha Mikro dan Perdagangan",
    opdKlasters: [3, 4],
  },
  {
    username: "opd.disbudpora",
    password: "disbudpora123",
    role: "opd",
    name: "Disbudpora",
    kecamatan: null,
    opdNama: "Dinas Kebudayaan, Kepemudaan dan Olahraga serta Pariwisata",
    opdKlasters: [3, 4],
  },
  {
    username: "opd.dp3appkb",
    password: "dp3appkb123",
    role: "opd",
    name: "DP3APPKB",
    kecamatan: null,
    opdNama: "Dinas Pemberdayaan Perempuan dan Perlindungan Anak serta Pengendalian Penduduk dan Keluarga Berencana",
    opdKlasters: [3],
  },

  // ── Akun Camat (31 Kecamatan Surabaya) ──
  // Surabaya Pusat
  { username: "camat.tegalsari",       password: "camat123", role: "camat", name: "Camat Tegalsari",        kecamatan: "TEGALSARI" },
  { username: "camat.simokerto",       password: "camat123", role: "camat", name: "Camat Simokerto",        kecamatan: "SIMOKERTO" },
  { username: "camat.genteng",         password: "camat123", role: "camat", name: "Camat Genteng",          kecamatan: "GENTENG" },
  { username: "camat.bubutan",         password: "camat123", role: "camat", name: "Camat Bubutan",          kecamatan: "BUBUTAN" },
  // Surabaya Barat
  { username: "camat.benowo",          password: "camat123", role: "camat", name: "Camat Benowo",           kecamatan: "BENOWO" },
  { username: "camat.pakal",           password: "camat123", role: "camat", name: "Camat Pakal",            kecamatan: "PAKAL" },
  { username: "camat.asemrowo",        password: "camat123", role: "camat", name: "Camat Asemrowo",         kecamatan: "ASEMROWO" },
  { username: "camat.sukomanunggal",   password: "camat123", role: "camat", name: "Camat Sukomanunggal",    kecamatan: "SUKOMANUNGGAL" },
  { username: "camat.tandes",          password: "camat123", role: "camat", name: "Camat Tandes",           kecamatan: "TANDES" },
  { username: "camat.sambikerep",      password: "camat123", role: "camat", name: "Camat Sambikerep",       kecamatan: "SAMBIKEREP" },
  { username: "camat.lakarsantri",     password: "camat123", role: "camat", name: "Camat Lakarsantri",      kecamatan: "LAKARSANTRI" },
  // Surabaya Selatan
  { username: "camat.wonokromo",       password: "camat123", role: "camat", name: "Camat Wonokromo",        kecamatan: "WONOKROMO" },
  { username: "camat.wonocolo",        password: "camat123", role: "camat", name: "Camat Wonocolo",         kecamatan: "WONOCOLO" },
  { username: "camat.wiyung",          password: "camat123", role: "camat", name: "Camat Wiyung",           kecamatan: "WIYUNG" },
  { username: "camat.karangpilang",    password: "camat123", role: "camat", name: "Camat Karang Pilang",    kecamatan: "KARANG PILANG" },
  { username: "camat.jambangan",       password: "camat123", role: "camat", name: "Camat Jambangan",        kecamatan: "JAMBANGAN" },
  { username: "camat.gayungan",        password: "camat123", role: "camat", name: "Camat Gayungan",         kecamatan: "GAYUNGAN" },
  { username: "camat.dukuhpakis",      password: "camat123", role: "camat", name: "Camat Dukuh Pakis",      kecamatan: "DUKUH PAKIS" },
  { username: "camat.sawahan",         password: "camat123", role: "camat", name: "Camat Sawahan",          kecamatan: "SAWAHAN" },
  // Surabaya Timur
  { username: "camat.gubeng",          password: "camat123", role: "camat", name: "Camat Gubeng",           kecamatan: "GUBENG" },
  { username: "camat.gununganyar",     password: "camat123", role: "camat", name: "Camat Gunung Anyar",     kecamatan: "GUNUNG ANYAR" },
  { username: "camat.sukolilo",        password: "camat123", role: "camat", name: "Camat Sukolilo",         kecamatan: "SUKOLILO" },
  { username: "camat.tambaksari",      password: "camat123", role: "camat", name: "Camat Tambaksari",       kecamatan: "TAMBAKSARI" },
  { username: "camat.mulyorejo",       password: "camat123", role: "camat", name: "Camat Mulyorejo",        kecamatan: "MULYOREJO" },
  { username: "camat.rungkut",         password: "camat123", role: "camat", name: "Camat Rungkut",          kecamatan: "RUNGKUT" },
  { username: "camat.tenggilismejoyo", password: "camat123", role: "camat", name: "Camat Tenggilis Mejoyo", kecamatan: "TENGGILIS MEJOYO" },
  // Surabaya Utara
  { username: "camat.bulak",           password: "camat123", role: "camat", name: "Camat Bulak",            kecamatan: "BULAK" },
  { username: "camat.kenjeran",        password: "camat123", role: "camat", name: "Camat Kenjeran",         kecamatan: "KENJERAN" },
  { username: "camat.semampir",        password: "camat123", role: "camat", name: "Camat Semampir",         kecamatan: "SEMAMPIR" },
  { username: "camat.pabeancantian",   password: "camat123", role: "camat", name: "Camat Pabean Cantian",   kecamatan: "PABEAN CANTIAN" },
  { username: "camat.krembangan",      password: "camat123", role: "camat", name: "Camat Krembangan",       kecamatan: "KREMBANGAN" },
];
