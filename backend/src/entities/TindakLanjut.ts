// ═══════════════════════════════════════════════════════════════
//  ENTITY: TindakLanjut
//  Follow-up action assignment per respondent
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";

@Entity({ tableName: "tindak_lanjut" })
export class TindakLanjut {
  @PrimaryKey()
  id!: number;

  @Property({ length: 16 })
  @Unique()
  nik!: string;

  @Property({ length: 255 })
  opd!: string;

  @Property({ length: 500 })
  jenisTindakLanjut!: string;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  tanggal: Date = new Date();

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  createdAt: Date = new Date();

  @Property({
    type: "timestamp",
    defaultRaw: "CURRENT_TIMESTAMP",
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
