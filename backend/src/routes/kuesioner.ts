// ═══════════════════════════════════════════════════════════════
//  ROUTES: Kuesioner
//  Submit & fetch questionnaire results
// ═══════════════════════════════════════════════════════════════

import { Elysia, t } from "elysia";
import { MikroORM } from "@mikro-orm/postgresql";
import { KuesionerResult } from "../entities/KuesionerResult";
import { User } from "../entities/User";
import { calcFullScore } from "../services/scoring";

export function kuesionerRoutes(orm: MikroORM) {
  return new Elysia({ prefix: "/kuesioner" })
    .post("/submit", async ({ body, set }) => {
      const em = orm.em.fork();
      const { nik, consent, grit, kwu, tipi } = body;
      const user = await em.findOne(User, { nik });
      if (!user) { set.status = 404; return { success: false, message: "User tidak ditemukan" }; }

      const scores = calcFullScore({ grit, kwu, tipi });
      let result = await em.findOne(KuesionerResult, { nik });
      const isUpdate = !!result;

      if (result) {
        Object.assign(result, { consent, grit, kwu, tipi, ...scores, submittedAt: new Date() });
        result.submissionNumber += 1;
      } else {
        result = em.create(KuesionerResult, { nik, nama: user.fullName, consent, grit, kwu, tipi, ...scores, submissionNumber: 1, submittedAt: new Date(), createdAt: new Date(), updatedAt: new Date() });
      }
      await em.flush();
      return { success: true, isUpdate, data: result };
    }, {
      body: t.Object({ nik: t.String(), consent: t.Boolean(), grit: t.Record(t.Number(), t.Number()), kwu: t.Record(t.Number(), t.Number()), tipi: t.Record(t.Number(), t.Number()) }),
    })

    .get("/results", async ({ query }) => {
      const em = orm.em.fork();
      const filters: Record<string, any> = {};
      if (query.kluster) filters.kluster = Number(query.kluster);
      const results = await em.find(KuesionerResult, filters, { orderBy: { submittedAt: "DESC" } });
      return { success: true, data: results, total: results.length };
    })

    .get("/results/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const result = await em.findOne(KuesionerResult, { nik: params.nik });
      if (!result) { set.status = 404; return { success: false, message: "Belum diisi" }; }
      return { success: true, data: result };
    })

    .get("/can-fill/:nik", async ({ params }) => {
      const em = orm.em.fork();
      const result = await em.findOne(KuesionerResult, { nik: params.nik });
      if (!result) return { canFill: true, nextAllowedDate: null };
      const next = new Date(result.submittedAt);
      next.setMonth(next.getMonth() + 3);
      if (new Date() >= next) return { canFill: true, nextAllowedDate: null };
      return { canFill: false, nextAllowedDate: next.toISOString() };
    })

    // ── Delete kuesioner result by NIK ───────────────────────
    .delete("/results/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const result = await em.findOne(KuesionerResult, { nik: params.nik });
      if (!result) {
        set.status = 404;
        return { success: false, message: "Kuesioner result tidak ditemukan" };
      }
      em.remove(result);
      await em.flush();
      return { success: true, message: "Kuesioner result berhasil dihapus" };
    })

    // ── Delete ALL kuesioner results (admin reset) ───────────
    .delete("/results", async () => {
      const em = orm.em.fork();
      const all = await em.find(KuesionerResult, {});
      for (const r of all) em.remove(r);
      await em.flush();
      return { success: true, message: `${all.length} kuesioner results dihapus` };
    })

    .get("/stats/summary", async () => {
      const em = orm.em.fork();
      const total = await em.count(KuesionerResult, {});
      const byKluster: Record<number, number> = {};
      for (const k of [1, 2, 3, 4]) byKluster[k] = await em.count(KuesionerResult, { kluster: k });
      return { success: true, data: { totalSubmissions: total, byKluster } };
    });
}
