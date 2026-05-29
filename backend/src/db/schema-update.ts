// ═══════════════════════════════════════════════════════════════
//  SCHEMA UPDATE
//  Auto-creates/updates tables from entities
//  Run: bun run schema:update
// ═══════════════════════════════════════════════════════════════

import { MikroORM } from "@mikro-orm/postgresql";
import config from "./config";

async function main() {
  console.log("🔄 Connecting to database...");
  const orm = await MikroORM.init(config);

  console.log("📐 Updating schema...");
  await orm.schema.update();
  console.log("✅ Schema updated successfully!");

  await orm.close();
}

main().catch((err) => {
  console.error("❌ Schema update failed:", err);
  process.exit(1);
});
