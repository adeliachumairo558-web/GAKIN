// ═══════════════════════════════════════════════════════════════
//  ENTITY: KuesionerResult
//  Stores questionnaire submission results (GRIT, KWU, TIPI)
//  Plus computed scores and cluster assignment
// ═══════════════════════════════════════════════════════════════

import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";


@Entity({ tableName: "kuesioner_results" })
export class KuesionerResult {
  @PrimaryKey()
  id!: number;

  @Property({ length: 16 })
  @Unique()
  nik!: string;

  @Property({ length: 255 })
  nama!: string;

  @Property({ default: false })
  consent: boolean = false;

  // ── Raw answers (JSON) ──
  @Property({ type: "json" })
  grit!: Record<number, number>; // { 1: 3, 2: 4, ... }

  @Property({ type: "json" })
  kwu!: Record<number, number>;

  @Property({ type: "json" })
  tipi!: Record<number, number>;

  // ── Computed scores ──
  @Property({ type: "float", default: 0 })
  gritScore: number = 0;

  @Property({ length: 20, default: "-" })
  gritCategory: string = "-";

  @Property({ type: "float", default: 0 })
  kwuScore: number = 0;

  @Property({ length: 20, default: "-" })
  kwuCategory: string = "-";

  @Property({ type: "json", nullable: true })
  tipiAspects?: Record<string, number>;

  @Property({ type: "json", nullable: true })
  tipiCategories?: Record<string, string>;

  // ── Cluster result ──
  @Property({ type: "smallint", default: 0 })
  kluster: number = 0;

  // ── Submission metadata ──
  @Property({ type: "smallint", default: 1 })
  submissionNumber: number = 1;

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  submittedAt: Date = new Date();

  @Property({ type: "timestamp", defaultRaw: "CURRENT_TIMESTAMP" })
  createdAt: Date = new Date();

  @Property({
    type: "timestamp",
    defaultRaw: "CURRENT_TIMESTAMP",
    onUpdate: () => new Date(),
  })
  updatedAt: Date = new Date();
}
