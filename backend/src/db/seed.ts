// ═══════════════════════════════════════════════════════════════
//  DATABASE SEED
//  Seeds admin accounts + GAKIN respondents + kuesioner results
//  Data dibaca langsung dari file JSON (bukan dari frontend!)
//  Run: bun run seed
// ═══════════════════════════════════════════════════════════════

import { MikroORM } from "@mikro-orm/postgresql";
import { readFileSync } from "fs";
import { resolve } from "path";
import config from "./config";
import { Admin } from "../entities/Admin";
import { User, GakinStatus } from "../entities/User";
import { KuesionerResult } from "../entities/KuesionerResult";
import { calcFullScore } from "../services/scoring";

// ── Load seed data from JSON files ───────────────────────────
const USERS_JSON_PATH = resolve(__dirname, "./seed-users.json");
const RESULTS_JSON_PATH = resolve(__dirname, "./seed-results.json");

// ── Admin accounts ───────────────────────────────────────────
const ADMIN_ACCOUNTS = [
  { username: "admin.web", password: "admin", role: "admin_web", name: "Admin Web", kecamatan: null, opdNama: null, opdKlasters: null },
  { username: "opd.dinsos", password: "dinsos123", role: "opd", name: "Dinas Sosial", kecamatan: null, opdNama: "Dinas Sosial", opdKlasters: [1] },
  { username: "opd.disperinaker", password: "disperinaker123", role: "opd", name: "Disperinaker", kecamatan: null, opdNama: "Disperinaker", opdKlasters: [2, 3] },
  { username: "opd.ketahananpangan", password: "pangan123", role: "opd", name: "Dinas Ketahanan Pangan", kecamatan: null, opdNama: "Dinas Ketahanan Pangan dan Pertanian", opdKlasters: [2, 3] },
  { username: "opd.koperasi", password: "koperasi123", role: "opd", name: "Dinas Koperasi dan UMKM", kecamatan: null, opdNama: "Dinas Koperasi, Usaha Mikro dan Perdagangan", opdKlasters: [3, 4] },
  { username: "opd.disbudpora", password: "disbudpora123", role: "opd", name: "Disbudpora", kecamatan: null, opdNama: "Dinas Kebudayaan, Kepemudaan dan Olahraga serta Pariwisata", opdKlasters: [3, 4] },
  { username: "opd.dp3appkb", password: "dp3appkb123", role: "opd", name: "DP3APPKB", kecamatan: null, opdNama: "Dinas Pemberdayaan Perempuan dan Perlindungan Anak serta Pengendalian Penduduk dan Keluarga Berencana", opdKlasters: [3] },
  // Camat accounts
  { username: "camat.tegalsari", password: "camat123", role: "camat", name: "Camat Tegalsari", kecamatan: "TEGALSARI", opdNama: null, opdKlasters: null },
  { username: "camat.simokerto", password: "camat123", role: "camat", name: "Camat Simokerto", kecamatan: "SIMOKERTO", opdNama: null, opdKlasters: null },
  { username: "camat.genteng", password: "camat123", role: "camat", name: "Camat Genteng", kecamatan: "GENTENG", opdNama: null, opdKlasters: null },
  { username: "camat.bubutan", password: "camat123", role: "camat", name: "Camat Bubutan", kecamatan: "BUBUTAN", opdNama: null, opdKlasters: null },
  { username: "camat.benowo", password: "camat123", role: "camat", name: "Camat Benowo", kecamatan: "BENOWO", opdNama: null, opdKlasters: null },
  { username: "camat.pakal", password: "camat123", role: "camat", name: "Camat Pakal", kecamatan: "PAKAL", opdNama: null, opdKlasters: null },
  { username: "camat.asemrowo", password: "camat123", role: "camat", name: "Camat Asemrowo", kecamatan: "ASEMROWO", opdNama: null, opdKlasters: null },
  { username: "camat.sukomanunggal", password: "camat123", role: "camat", name: "Camat Sukomanunggal", kecamatan: "SUKOMANUNGGAL", opdNama: null, opdKlasters: null },
  { username: "camat.tandes", password: "camat123", role: "camat", name: "Camat Tandes", kecamatan: "TANDES", opdNama: null, opdKlasters: null },
  { username: "camat.sambikerep", password: "camat123", role: "camat", name: "Camat Sambikerep", kecamatan: "SAMBIKEREP", opdNama: null, opdKlasters: null },
  { username: "camat.lakarsantri", password: "camat123", role: "camat", name: "Camat Lakarsantri", kecamatan: "LAKARSANTRI", opdNama: null, opdKlasters: null },
  { username: "camat.wonokromo", password: "camat123", role: "camat", name: "Camat Wonokromo", kecamatan: "WONOKROMO", opdNama: null, opdKlasters: null },
  { username: "camat.wonocolo", password: "camat123", role: "camat", name: "Camat Wonocolo", kecamatan: "WONOCOLO", opdNama: null, opdKlasters: null },
  { username: "camat.wiyung", password: "camat123", role: "camat", name: "Camat Wiyung", kecamatan: "WIYUNG", opdNama: null, opdKlasters: null },
  { username: "camat.karangpilang", password: "camat123", role: "camat", name: "Camat Karang Pilang", kecamatan: "KARANG PILANG", opdNama: null, opdKlasters: null },
  { username: "camat.jambangan", password: "camat123", role: "camat", name: "Camat Jambangan", kecamatan: "JAMBANGAN", opdNama: null, opdKlasters: null },
  { username: "camat.gayungan", password: "camat123", role: "camat", name: "Camat Gayungan", kecamatan: "GAYUNGAN", opdNama: null, opdKlasters: null },
  { username: "camat.dukuhpakis", password: "camat123", role: "camat", name: "Camat Dukuh Pakis", kecamatan: "DUKUH PAKIS", opdNama: null, opdKlasters: null },
  { username: "camat.sawahan", password: "camat123", role: "camat", name: "Camat Sawahan", kecamatan: "SAWAHAN", opdNama: null, opdKlasters: null },
  { username: "camat.gubeng", password: "camat123", role: "camat", name: "Camat Gubeng", kecamatan: "GUBENG", opdNama: null, opdKlasters: null },
  { username: "camat.gununganyar", password: "camat123", role: "camat", name: "Camat Gunung Anyar", kecamatan: "GUNUNG ANYAR", opdNama: null, opdKlasters: null },
  { username: "camat.sukolilo", password: "camat123", role: "camat", name: "Camat Sukolilo", kecamatan: "SUKOLILO", opdNama: null, opdKlasters: null },
  { username: "camat.tambaksari", password: "camat123", role: "camat", name: "Camat Tambaksari", kecamatan: "TAMBAKSARI", opdNama: null, opdKlasters: null },
  { username: "camat.mulyorejo", password: "camat123", role: "camat", name: "Camat Mulyorejo", kecamatan: "MULYOREJO", opdNama: null, opdKlasters: null },
  { username: "camat.rungkut", password: "camat123", role: "camat", name: "Camat Rungkut", kecamatan: "RUNGKUT", opdNama: null, opdKlasters: null },
  { username: "camat.tenggilismejoyo", password: "camat123", role: "camat", name: "Camat Tenggilis Mejoyo", kecamatan: "TENGGILIS MEJOYO", opdNama: null, opdKlasters: null },
  { username: "camat.bulak", password: "camat123", role: "camat", name: "Camat Bulak", kecamatan: "BULAK", opdNama: null, opdKlasters: null },
  { username: "camat.kenjeran", password: "camat123", role: "camat", name: "Camat Kenjeran", kecamatan: "KENJERAN", opdNama: null, opdKlasters: null },
  { username: "camat.semampir", password: "camat123", role: "camat", name: "Camat Semampir", kecamatan: "SEMAMPIR", opdNama: null, opdKlasters: null },
  { username: "camat.pabeancantian", password: "camat123", role: "camat", name: "Camat Pabean Cantian", kecamatan: "PABEAN CANTIAN", opdNama: null, opdKlasters: null },
  { username: "camat.krembangan", password: "camat123", role: "camat", name: "Camat Krembangan", kecamatan: "KREMBANGAN", opdNama: null, opdKlasters: null },
];

async function main() {
  console.log("🌱 Starting database seed...");
  console.log("   Data langsung masuk ke PostgreSQL (bukan ke frontend!)");
  const orm = await MikroORM.init(config);
  const em = orm.em.fork();

  // ── 1. Seed Admin Accounts ──────────────────────────────
  console.log("\n👤 Seeding admin accounts...");
  let adminCount = 0;
  for (const acc of ADMIN_ACCOUNTS) {
    const exists = await em.findOne(Admin, { username: acc.username });
    if (!exists) {
      em.create(Admin, {
        username: acc.username,
        password: acc.password,
        role: acc.role,
        name: acc.name,
        kecamatan: acc.kecamatan || undefined,
        opdNama: acc.opdNama || undefined,
        opdKlasters: acc.opdKlasters || undefined,
        isDefaultPassword: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      adminCount++;
    }
  }
  await em.flush();
  console.log(`  ✅ ${adminCount} admin accounts masuk ke DB (${ADMIN_ACCOUNTS.length - adminCount} sudah ada)`);

  // ── 2. Seed Users from JSON ─────────────────────────────
  console.log("\n📊 Loading user data dari seed-users.json...");
  let seedUsers: any[] = [];
  try {
    const rawUsers = readFileSync(USERS_JSON_PATH, "utf-8");
    seedUsers = JSON.parse(rawUsers);
    console.log(`  📦 ${seedUsers.length} users ditemukan di JSON`);
  } catch (err) {
    console.error("  ❌ Gagal membaca seed-users.json!");
    console.error("     Jalankan dulu: bun run src/db/extract-seed-data.ts");
    console.error("     Error:", (err as Error).message);
    await orm.close();
    process.exit(1);
  }

  let userCount = 0;
  for (const mu of seedUsers) {
    const exists = await em.findOne(User, { nik: mu.nik });
    if (!exists) {
      em.create(User, {
        nik: mu.nik,
        fullName: mu.fullName,
        jenisKelamin: mu.jenisKelamin || "-",
        tempatLahir: mu.tempatLahir || "Surabaya",
        tanggalLahir: mu.tanggalLahir || "-",
        phone: mu.phone || "-",
        alamatKtp: mu.alamatKtp || "-",
        rtKtp: mu.rtKtp || "-",
        rwKtp: mu.rwKtp || "-",
        kelurahanKtp: mu.kelurahanKtp || "-",
        kecamatanKtp: mu.kecamatanKtp || "-",
        kotaKtp: mu.kotaKtp || "Surabaya",
        provinsiKtp: mu.provinsiKtp || "Jawa Timur",
        kodePosKtp: mu.kodePosKtp || "-",
        isSurabaya: mu.isSurabaya ?? true,
        pendidikan: mu.pendidikan || "-",
        agama: mu.agama || "-",
        suku: mu.suku || "-",
        punyaUsaha: mu.punyaUsaha || "Tidak",
        bidangUsaha: mu.bidangUsaha || "-",
        penghasilanPerHari: mu.penghasilanPerHari || "-",
        lamaBerusaha: mu.lamaBerusaha || "-",
        gantiUsaha: mu.gantiUsaha || "0",
        gakinStatus: mu.gakinStatus === "GAKIN" ? GakinStatus.GAKIN : GakinStatus.NON_GAKIN,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      userCount++;
    }
    // Flush setiap 50 users agar tidak overload memory
    if (userCount % 50 === 0 && userCount > 0) await em.flush();
  }
  await em.flush();
  console.log(`  ✅ ${userCount} users berhasil masuk ke DB`);

  // ── 3. Seed Kuesioner Results from JSON ─────────────────
  console.log("\n📝 Loading kuesioner results dari seed-results.json...");
  let seedResults: any[] = [];
  try {
    const rawResults = readFileSync(RESULTS_JSON_PATH, "utf-8");
    seedResults = JSON.parse(rawResults);
    console.log(`  📦 ${seedResults.length} results ditemukan di JSON`);
  } catch (err) {
    console.error("  ❌ Gagal membaca seed-results.json!");
    console.error("     Jalankan dulu: bun run src/db/extract-seed-data.ts");
    console.error("     Error:", (err as Error).message);
  }

  if (seedResults.length > 0) {
    let resultCount = 0;
    for (const r of seedResults) {
      const exists = await em.findOne(KuesionerResult, { nik: r.nik });
      if (!exists && r.data) {
        // Hitung skor menggunakan scoring service backend
        const scores = calcFullScore(r.data);
        em.create(KuesionerResult, {
          nik: r.nik,
          nama: r.nama || "",
          consent: r.data.consent ?? true,
          grit: r.data.grit || {},
          kwu: r.data.kwu || {},
          tipi: r.data.tipi || {},
          gritScore: scores.gritScore,
          gritCategory: scores.gritCategory,
          kwuScore: scores.kwuScore,
          kwuCategory: scores.kwuCategory,
          tipiAspects: scores.tipiAspects,
          tipiCategories: scores.tipiCategories,
          kluster: scores.kluster,
          submissionNumber: 1,
          submittedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        resultCount++;
      }
      if (resultCount % 50 === 0 && resultCount > 0) await em.flush();
    }
    await em.flush();
    console.log(`  ✅ ${resultCount} kuesioner results berhasil masuk ke DB`);
  }

  console.log(`
╔════════════════════════════════════════════════════════════╗
║  🎉 SEED COMPLETE!                                        ║
║  Semua data sudah masuk langsung ke PostgreSQL             ║
║  Database: ${process.env.DB_NAME || "gakin"}                                     ║
╚════════════════════════════════════════════════════════════╝
  `);
  await orm.close();
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
