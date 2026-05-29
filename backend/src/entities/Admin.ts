// ═══════════════════════════════════════════════════════════════
//  ENTITY: Admin
//  Stores admin, OPD, and Camat accounts
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";

@Entity({ tableName: "admins" })
export class Admin {
  @PrimaryKey()
  id!: number;

  @Property({ length: 100 })
  @Unique()
  username!: string;

  @Property({ length: 255 })
  password!: string;

  @Property({ length: 50 })
  role!: string; // "admin_web" | "opd" | "camat"

  @Property({ length: 255 })
  name!: string;

  @Property({ length: 100, nullable: true })
  kecamatan?: string;

  @Property({ length: 255, nullable: true })
  opdNama?: string;

  @Property({ type: "json", nullable: true })
  opdKlasters?: number[];

  // Track password changes
  @Property({ default: true })
  isDefaultPassword: boolean = true;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  createdAt: Date = new Date();

  @Property({
    type: "timestamp",
    defaultRaw: "CURRENT_TIMESTAMP",
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
