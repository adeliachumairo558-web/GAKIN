// ═══════════════════════════════════════════════════════════════
//  ENTITY: ActiveKegiatan
//  An OPD-created activity card
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property } from "@mikro-orm/decorators/legacy";

@Entity({ tableName: "active_kegiatan" })
export class ActiveKegiatan {
  @PrimaryKey()
  id!: number;

  @Property({ length: 255 })
  nama!: string;

  @Property({ length: 20 })
  tanggal!: string; // YYYY-MM-DD

  @Property({ length: 255 })
  opd!: string;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  createdAt: Date = new Date();
}
