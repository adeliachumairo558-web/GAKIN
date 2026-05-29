// ═══════════════════════════════════════════════════════════════
//  ROUTES: Tindak Lanjut
//  CRUD for follow-up actions per respondent
// ═══════════════════════════════════════════════════════════════

import { Elysia, t } from "elysia";
import { MikroORM } from "@mikro-orm/postgresql";
import { TindakLanjut } from "../entities/TindakLanjut";

export function tindakLanjutRoutes(orm: MikroORM) {
  return new Elysia({ prefix: "/tindak-lanjut" })

    .get("/", async () => {
      const em = orm.em.fork();
      const data = await em.find(TindakLanjut, {}, { orderBy: { tanggal: "DESC" } });
      return { success: true, data };
    })

    .get("/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const tl = await em.findOne(TindakLanjut, { nik: params.nik });
      if (!tl) { set.status = 404; return { success: false, message: "Tidak ditemukan" }; }
      return { success: true, data: tl };
    })

    .post("/", async ({ body, set }) => {
      const em = orm.em.fork();
      const existing = await em.findOne(TindakLanjut, { nik: body.nik });
      if (existing) { set.status = 400; return { success: false, message: "Sudah ada tindak lanjut" }; }
      const tl = em.create(TindakLanjut, { nik: body.nik, opd: body.opd, jenisTindakLanjut: body.jenisTindakLanjut, tanggal: new Date(), createdAt: new Date(), updatedAt: new Date() });
      await em.flush();
      return { success: true, data: tl };
    }, {
      body: t.Object({ nik: t.String(), opd: t.String(), jenisTindakLanjut: t.String() }),
    })

    .patch("/:nik", async ({ params, body, set }) => {
      const em = orm.em.fork();
      const tl = await em.findOne(TindakLanjut, { nik: params.nik });
      if (!tl) { set.status = 404; return { success: false, message: "Tidak ditemukan" }; }
      if (body.opd) tl.opd = body.opd;
      if (body.jenisTindakLanjut) tl.jenisTindakLanjut = body.jenisTindakLanjut;
      tl.tanggal = new Date();
      await em.flush();
      return { success: true, data: tl };
    }, {
      body: t.Partial(t.Object({ opd: t.String(), jenisTindakLanjut: t.String() })),
    })

    .delete("/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const tl = await em.findOne(TindakLanjut, { nik: params.nik });
      if (!tl) { set.status = 404; return { success: false, message: "Tidak ditemukan" }; }
      em.remove(tl);
      await em.flush();
      return { success: true, message: "Berhasil dihapus" };
    });
}
