// ═══════════════════════════════════════════════════════════════
//  ENTITY: RiwayatKegiatan
//  History of completed kegiatan per respondent
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property } from "@mikro-orm/decorators/legacy";

@Entity({ tableName: "riwayat_kegiatan" })
export class RiwayatKegiatan {
  @PrimaryKey()
  id!: number;

  @Property({ length: 16 })
  nik!: string;

  @Property({ length: 255 })
  opd!: string;

  @Property({ length: 255 })
  kegiatan!: string;

  @Property({ length: 20 })
  tanggal!: string;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  completedAt: Date = new Date();
}
