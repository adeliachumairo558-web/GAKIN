// ═══════════════════════════════════════════════════════════════
//  ENTITY: User (Respondent / Warga)
//  Stores both GAKIN and Non-GAKIN users
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property, Enum, Unique } from "@mikro-orm/decorators/legacy";

export enum GakinStatus {
  GAKIN = "GAKIN",
  NON_GAKIN = "Non-GAKIN",
}

@Entity({ tableName: "users" })
export class User {
  @PrimaryKey()
  id!: number;

  @Property({ length: 16 })
  @Unique()
  nik!: string;

  @Property({ length: 255 })
  fullName!: string;

  @Property({ length: 20, default: "-" })
  jenisKelamin: string = "-";

  @Property({ length: 100, default: "Surabaya" })
  tempatLahir: string = "Surabaya";

  @Property({ length: 20, default: "-" })
  tanggalLahir: string = "-";

  @Property({ length: 20, default: "-" })
  phone: string = "-";

  // ── Alamat KTP ──
  @Property({ length: 500, default: "-" })
  alamatKtp: string = "-";

  @Property({ length: 5, default: "-" })
  rtKtp: string = "-";

  @Property({ length: 5, default: "-" })
  rwKtp: string = "-";

  @Property({ length: 100, default: "-" })
  kelurahanKtp: string = "-";

  @Property({ length: 100, default: "-" })
  kecamatanKtp: string = "-";

  @Property({ length: 100, default: "Surabaya" })
  kotaKtp: string = "Surabaya";

  @Property({ length: 100, default: "Jawa Timur" })
  provinsiKtp: string = "Jawa Timur";

  @Property({ length: 10, default: "-" })
  kodePosKtp: string = "-";

  @Property({ default: true })
  isSurabaya: boolean = true;

  // ── Informasi Tambahan ──
  @Property({ length: 50, default: "-" })
  pendidikan: string = "-";

  @Property({ length: 50, default: "-" })
  agama: string = "-";

  @Property({ length: 50, default: "-" })
  suku: string = "-";

  // ── Bidang Usaha ──
  @Property({ length: 20, default: "Tidak" })
  punyaUsaha: string = "Tidak";

  @Property({ length: 100, default: "-" })
  bidangUsaha: string = "-";

  @Property({ length: 100, nullable: true })
  bidangUsahaLainnya?: string;

  @Property({ length: 50, default: "-" })
  penghasilanPerHari: string = "-";

  @Property({ length: 50, default: "-" })
  lamaBerusaha: string = "-";

  @Property({ length: 20, default: "0" })
  gantiUsaha: string = "0";

  // ── GAKIN Status ──
  @Enum({ items: () => GakinStatus, default: GakinStatus.NON_GAKIN })
  gakinStatus: GakinStatus = GakinStatus.NON_GAKIN;

  // ── Timestamps ──
  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  createdAt: Date = new Date();

  @Property({
    type: "timestamp",
    defaultRaw: "CURRENT_TIMESTAMP",
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
