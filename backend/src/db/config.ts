// ═══════════════════════════════════════════════════════════════
//  DATABASE CONFIG
//  MikroORM + PostgreSQL configuration
// ═══════════════════════════════════════════════════════════════

import { defineConfig } from "@mikro-orm/postgresql";
import { TsMorphMetadataProvider } from "@mikro-orm/reflection";
import { Migrator } from "@mikro-orm/migrations";

import { User } from "../entities/User";
import { Admin } from "../entities/Admin";
import { KuesionerResult } from "../entities/KuesionerResult";
import { TindakLanjut } from "../entities/TindakLanjut";
import { ActiveKegiatan } from "../entities/ActiveKegiatan";
import { KegiatanAssignment } from "../entities/KegiatanAssignment";
import { RiwayatKegiatan } from "../entities/RiwayatKegiatan";

export default defineConfig({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "Brida123",
  dbName: process.env.DB_NAME || "gakin",

  entities: [
    User,
    Admin,
    KuesionerResult,
    TindakLanjut,
    ActiveKegiatan,
    KegiatanAssignment,
    RiwayatKegiatan,
  ],

  metadataProvider: TsMorphMetadataProvider,

  extensions: [Migrator],

  migrations: {
    path: "./src/db/migrations",
    pathTs: "./src/db/migrations",
    glob: "!(*.d).{js,ts}",
  },

  // Dev convenience – auto-create tables
  allowGlobalContext: true,
  debug: process.env.NODE_ENV !== "production",
});
