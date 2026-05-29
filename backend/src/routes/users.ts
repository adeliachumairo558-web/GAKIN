// ═══════════════════════════════════════════════════════════════
//  ROUTES: Users
//  CRUD for respondent/user data (admin-facing)
// ═══════════════════════════════════════════════════════════════

import { Elysia, t } from "elysia";
import { MikroORM } from "@mikro-orm/postgresql";
import { User, GakinStatus } from "../entities/User";

export function userRoutes(orm: MikroORM) {
  return new Elysia({ prefix: "/users" })

    // ── Get all users (with optional filters) ───────────────
    .get("/", async ({ query }) => {
      const em = orm.em.fork();
      const filters: Record<string, any> = {};

      if (query.kecamatan) filters.kecamatanKtp = query.kecamatan;
      if (query.kelurahan) filters.kelurahanKtp = query.kelurahan;
      if (query.gakinStatus) filters.gakinStatus = query.gakinStatus;

      const users = await em.find(User, filters, {
        orderBy: { id: "ASC" },
      });

      return { success: true, data: users, total: users.length };
    })

    // ── Get user by NIK ─────────────────────────────────────
    .get("/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const user = await em.findOne(User, { nik: params.nik });
      if (!user) {
        set.status = 404;
        return { success: false, message: "User tidak ditemukan" };
      }
      return { success: true, data: user };
    })

    // ── Update user ─────────────────────────────────────────
    .patch(
      "/:nik",
      async ({ params, body, set }) => {
        const em = orm.em.fork();
        const user = await em.findOne(User, { nik: params.nik });
        if (!user) {
          set.status = 404;
          return { success: false, message: "User tidak ditemukan" };
        }

        // Apply partial updates
        Object.assign(user, body);
        await em.flush();

        return { success: true, data: user };
      },
      {
        body: t.Partial(
          t.Object({
            fullName: t.String(),
            jenisKelamin: t.String(),
            tempatLahir: t.String(),
            tanggalLahir: t.String(),
            phone: t.String(),
            alamatKtp: t.String(),
            rtKtp: t.String(),
            rwKtp: t.String(),
            kelurahanKtp: t.String(),
            kecamatanKtp: t.String(),
            kotaKtp: t.String(),
            provinsiKtp: t.String(),
            kodePosKtp: t.String(),
            pendidikan: t.String(),
            agama: t.String(),
            suku: t.String(),
            punyaUsaha: t.String(),
            bidangUsaha: t.String(),
            bidangUsahaLainnya: t.String(),
            penghasilanPerHari: t.String(),
            lamaBerusaha: t.String(),
            gantiUsaha: t.String(),
          })
        ),
      }
    )

    // ── Delete user ─────────────────────────────────────────
    .delete("/:nik", async ({ params, set }) => {
      const em = orm.em.fork();
      const user = await em.findOne(User, { nik: params.nik });
      if (!user) {
        set.status = 404;
        return { success: false, message: "User tidak ditemukan" };
      }
      em.remove(user);
      await em.flush();
      return { success: true, message: "User berhasil dihapus" };
    })

    // ── Dashboard stats ─────────────────────────────────────
    .get("/stats/summary", async () => {
      const em = orm.em.fork();
      const totalUsers = await em.count(User, {});
      const totalGakin = await em.count(User, { gakinStatus: GakinStatus.GAKIN });
      const totalNonGakin = await em.count(User, { gakinStatus: GakinStatus.NON_GAKIN });

      return {
        success: true,
        data: { totalUsers, totalGakin, totalNonGakin },
      };
    });
}
