// ═══════════════════════════════════════════════════════════════
//  MIGRATION RUNNER
//  Run: bun run migrate:up / migrate:down / migrate:create
// ═══════════════════════════════════════════════════════════════

import { MikroORM } from "@mikro-orm/postgresql";
import config from "./config";

async function main() {
  const orm = await MikroORM.init(config);
  const migrator = orm.migrator;

  const cmd = process.argv[2];

  switch (cmd) {
    case "create":
      const migration = await migrator.createMigration();
      console.log(`✅ Migration created: ${migration.fileName}`);
      break;
    case "up":
      await migrator.up();
      console.log("✅ Migrations applied successfully!");
      break;
    case "down":
      await migrator.down();
      console.log("✅ Last migration reverted!");
      break;
    default:
      console.log("Usage: bun run migrate.ts [create|up|down]");
  }

  await orm.close();
}

main().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
