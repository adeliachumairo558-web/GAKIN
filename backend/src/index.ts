// ═══════════════════════════════════════════════════════════════
//  GAKIN BACKEND — Elysia.js + MikroORM + PostgreSQL
//  Entry point
// ═══════════════════════════════════════════════════════════════

import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { jwt } from "@elysiajs/jwt";
import { bearer } from "@elysiajs/bearer";
import { MikroORM } from "@mikro-orm/postgresql";
import ormConfig from "./db/config";

// Import Routes
import { authRoutes } from "./routes/auth";
import { userRoutes } from "./routes/users";
import { kuesionerRoutes } from "./routes/kuesioner";
import { tindakLanjutRoutes } from "./routes/tindakLanjut";
import { kegiatanRoutes } from "./routes/kegiatan";

const PORT = Number(process.env.PORT) || 4000;

async function bootstrap() {
  // ── 1. Inisialisasi Database ──────────────────────────────
  console.log("🔌 Sedang menghubungkan ke PostgreSQL...");
  const orm = await MikroORM.init(ormConfig);
  console.log("✅ Database terhubung!");

  // ── 2. Sinkronisasi Schema (Hanya di Development) ─────────
  if (process.env.NODE_ENV !== "production") {
    console.log("📐 Sinkronisasi schema database...");
    await orm.schema.update();
    console.log("✅ Schema berhasil diperbarui!");
  }

  // ── 3. Membangun Aplikasi Elysia ──────────────────────────
  const app = new Elysia()
    // Konfigurasi CORS agar bisa diakses Frontend
    .use(cors({
      origin: true,         // Mengizinkan semua domain di masa pengembangan
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    }))
    .use(bearer())
    .use(jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "gakin-dev-secret",
      exp: "7d",
    }))

    // ── Health Check & Root ──────────────────────────────────
    .get("/", () => ({
      name: "GAKIN Backend API",
      version: "1.0.0",
      status: "running",
      timestamp: new Date().toISOString(),
    }))

    .get("/health", () => ({ status: "ok" }))

    // ── Route Testing Koneksi Database ───────────────────────
    // Route ini memastikan Elysia bisa menarik data dari PostgreSQL
    .get("/test-db", async () => {
      try {
        // Menggunakan EntityManager (em) dari MikroORM untuk query mentah
        const result = await orm.em.execute('SELECT NOW() as waktu_server');
        return {
          success: true,
          message: "Koneksi Backend ke PostgreSQL Berhasil!",
          server_time: result[0].waktu_server
        };
      } catch (error: any) {
        return {
          success: false,
          message: "Gagal menyambung ke database",
          error: error.message
        };
      }
    })

    // ── Grup API Routes ──────────────────────────────────────
    // Mengirimkan instance 'orm' ke setiap grup route
    .group("/api", (app) =>
      app
        .use(authRoutes(orm))
        .use(userRoutes(orm))
        .use(kuesionerRoutes(orm))
        .use(tindakLanjutRoutes(orm))
        .use(kegiatanRoutes(orm))
    )

    // ── Global Error Handler ────────────────────────────────
    .onError(({ error, set }) => {
      console.error("🚨 Error Terjadi:", error);
      set.status = 500;
      return {
        success: false,
        message: "Terjadi kesalahan internal pada server",
        error: process.env.NODE_ENV !== "production" ? String(error) : undefined,
      };
    })

    // ── Menjalankan Server ───────────────────────────────────
    .listen(PORT);

  console.log(`
╔════════════════════════════════════════════════════════════╗
║  🦊 GAKIN Backend API Telah Berjalan!                      ║
║  📍 URL Utama : http://localhost:${PORT}                   ║
║  🔗 Cek DB    : http://localhost:${PORT}/test-db           ║
║  📚 API Base  : http://localhost:${PORT}/api                ║
╚════════════════════════════════════════════════════════════╝
  `);

  return app;
}

// Menjalankan fungsi bootstrap
bootstrap().catch((err) => {
  console.error("❌ Gagal menjalankan server:", err);
  process.exit(1);
});