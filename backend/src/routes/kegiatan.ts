// ═══════════════════════════════════════════════════════════════
//  ROUTES: Kegiatan
//  Active kegiatan cards, assignments, riwayat
// ═══════════════════════════════════════════════════════════════

import { Elysia, t } from "elysia";
import { MikroORM } from "@mikro-orm/postgresql";
import { ActiveKegiatan } from "../entities/ActiveKegiatan";
import { KegiatanAssignment } from "../entities/KegiatanAssignment";
import { RiwayatKegiatan } from "../entities/RiwayatKegiatan";

export function kegiatanRoutes(orm: MikroORM) {
  return new Elysia({ prefix: "/kegiatan" })

    // ── Active Kegiatan CRUD ──
    .get("/active", async ({ query }) => {
      const em = orm.em.fork();
      const filters: Record<string, any> = {};
      if (query.opd) filters.opd = query.opd;
      const data = await em.find(ActiveKegiatan, filters, { orderBy: { createdAt: "DESC" } });
      return { success: true, data };
    })

    .post("/active", async ({ body }) => {
      const em = orm.em.fork();
      const kegiatan = em.create(ActiveKegiatan, { nama: body.nama, tanggal: body.tanggal, opd: body.opd, createdAt: new Date() });
      await em.flush();
      return { success: true, data: kegiatan };
    }, {
      body: t.Object({ nama: t.String(), tanggal: t.String(), opd: t.String() }),
    })

    .post("/active/:id/complete", async ({ params, set }) => {
      const em = orm.em.fork();
      const kegiatan = await em.findOne(ActiveKegiatan, { id: Number(params.id) });
      if (!kegiatan) { set.status = 404; return { success: false, message: "Kegiatan tidak ditemukan" }; }

      // Move assignments to riwayat
      const assignments = await em.find(KegiatanAssignment, { kegiatanId: kegiatan.id });
      for (const a of assignments) {
        em.create(RiwayatKegiatan, { nik: a.nik, opd: kegiatan.opd, kegiatan: kegiatan.nama, tanggal: kegiatan.tanggal, completedAt: new Date() });
        em.remove(a);
      }
      em.remove(kegiatan);
      await em.flush();
      return { success: true, affected: assignments.length, kegiatanNama: kegiatan.nama };
    })

    // ── Assignments ──
    .get("/assignments", async ({ query }) => {
      const em = orm.em.fork();
      const filters: Record<string, any> = {};
      if (query.kegiatanId) filters.kegiatanId = Number(query.kegiatanId);
      const data = await em.find(KegiatanAssignment, filters);
      return { success: true, data };
    })

    .post("/assignments", async ({ body, set }) => {
      const em = orm.em.fork();
      const existing = await em.findOne(KegiatanAssignment, { nik: body.nik });
      if (existing) { set.status = 400; return { success: false, message: "Sudah di-assign" }; }
      const kegiatan = await em.findOne(ActiveKegiatan, { id: body.kegiatanId });
      if (!kegiatan) { set.status = 404; return { success: false, message: "Kegiatan tidak ditemukan" }; }
      const assignment = em.create(KegiatanAssignment, {
        nik: body.nik, opd: kegiatan.opd, kegiatan: kegiatan.nama,
        tanggal: kegiatan.tanggal, kegiatanId: kegiatan.id,
        assignedAt: new Date(),
      });
      await em.flush();
      return { success: true, data: assignment };
    }, {
      body: t.Object({ nik: t.String(), kegiatanId: t.Number() }),
    })

    .delete("/assignments/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const a = await em.findOne(KegiatanAssignment, { nik: params.nik });
      if (!a) { set.status = 404; return { success: false, message: "Tidak ditemukan" }; }
      em.remove(a);
      await em.flush();
      return { success: true };
    })

    // ── Riwayat ──
    .get("/riwayat", async ({ query }) => {
      const em = orm.em.fork();
      const filters: Record<string, any> = {};
      if (query.nik) filters.nik = query.nik;
      const data = await em.find(RiwayatKegiatan, filters, { orderBy: { completedAt: "DESC" } });
      return { success: true, data };
    });
}
