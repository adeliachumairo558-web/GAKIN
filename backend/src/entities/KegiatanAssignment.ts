// ═══════════════════════════════════════════════════════════════
//  ENTITY: KegiatanAssignment
//  Links a respondent to an active kegiatan
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";


@Entity({ tableName: "kegiatan_assignments" })
export class KegiatanAssignment {
  @PrimaryKey() 
  id!: number;

  @Property({ length: 16 })
  @Unique()
  nik!: string;

  @Property({ length: 255 })
  opd!: string;

  @Property({ length: 255 })
  kegiatan!: string;

  @Property({ length: 20 })
  tanggal!: string;

  @Property()
  kegiatanId!: number;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  assignedAt: Date = new Date();
}
