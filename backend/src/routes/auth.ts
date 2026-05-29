// ═══════════════════════════════════════════════════════════════
//  ROUTES: Auth
//  Login user (NIK) / Login admin (username+password)
//  Register user (Non-GAKIN)
// ═══════════════════════════════════════════════════════════════

import { Elysia, t } from "elysia";
import { MikroORM, EntityManager } from "@mikro-orm/postgresql";
import { User, GakinStatus } from "../entities/User";
import { Admin } from "../entities/Admin";

export function authRoutes(orm: MikroORM) {
  return new Elysia({ prefix: "/auth" })

    // ── Login User (via NIK) ────────────────────────────────
    .post(
      "/login/user",
      async (ctx: any) => {
        const { body, jwt, set } = ctx;
        const em = orm.em.fork();
        const { nik } = body;

        if (!/^\d+$/.test(nik)) {
          set.status = 400;
          return { success: false, error: { type: "not_number", message: "NIK wajib berisi angka saja." } };
        }
        if (nik.length !== 16) {
          set.status = 400;
          return { success: false, error: { type: "length", message: "NIK wajib 16 angka." } };
        }

        let user = await em.findOne(User, { nik });

        if (!user) {
          // NIK not found at all
          set.status = 404;
          return {
            success: false,
            error: { type: "not_found", message: "NIK tidak ditemukan dalam database." },
          };
        }

        if (user.gakinStatus === GakinStatus.NON_GAKIN) {
          // Non-GAKIN must register first — but we check if they've already been "activated"
          // For now, Non-GAKIN can login if they exist in the DB (registered via /register)
          // If they were just seeded from Dispendukcapil but haven't registered, block them
          // We use `phone` field as a proxy — seeded users have phone="-"
          // Registered users would have filled in their phone
        }

        // Generate JWT
        const token = await jwt.sign({
          id: String(user.id),
          nik: user.nik,
          role: "user",
          name: user.fullName,
        });

        return {
          success: true,
          token,
          user: {
            nik: user.nik,
            fullName: user.fullName,
            gakinStatus: user.gakinStatus,
            kecamatanKtp: user.kecamatanKtp,
            kelurahanKtp: user.kelurahanKtp,
          },
        };
      },
      {
        body: t.Object({ nik: t.String() }),
      }
    )

    // ── Login Admin (username + password) ────────────────────
    .post(
      "/login/admin",
      async (ctx: any) => {
        const { body, jwt, set } = ctx;
        const em = orm.em.fork();
        const { username, password } = body;
        const userLower = username.trim().toLowerCase();

        if (!userLower && !password) {
          set.status = 400;
          return { success: false, error: { type: "admin_empty_both", message: "Silakan isi Username dan Password." } };
        }
        if (!userLower) {
          set.status = 400;
          return { success: false, error: { type: "admin_empty_user", message: "Silakan isi Username." } };
        }
        if (!password) {
          set.status = 400;
          return { success: false, error: { type: "admin_empty_pass", message: "Silakan isi Password." } };
        }

        const admin = await em.findOne(Admin, { username: userLower });

        if (!admin) {
          set.status = 401;
          return { success: false, error: { type: "admin_error", message: "Username admin tidak terdaftar!" } };
        }

        // Simple password check (plain text as in original frontend)
        if (password !== admin.password) {
          set.status = 401;
          return { success: false, error: { type: "admin_error", message: "Password admin salah!" } };
        }

        const token = await jwt.sign({
          id: String(admin.id),
          username: admin.username,
          role: admin.role,
          name: admin.name,
          kecamatan: admin.kecamatan || "",
          opdNama: admin.opdNama || "",
        });

        return {
          success: true,
          token,
          isDefaultPassword: admin.isDefaultPassword,
          admin: {
            username: admin.username,
            role: admin.role,
            name: admin.name,
            kecamatan: admin.kecamatan,
            opdNama: admin.opdNama,
            opdKlasters: admin.opdKlasters,
          },
        };
      },
      {
        body: t.Object({
          username: t.String(),
          password: t.String(),
        }),
      }
    )

    // ── Change Admin Password ───────────────────────────────
    .post(
      "/change-password",
      async (ctx: any) => {
        const { body, jwt, bearer, set } = ctx;
        if (!bearer) {
          set.status = 401;
          return { success: false, message: "Unauthorized" };
        }
        const payload = await jwt.verify(bearer);
        if (!payload || !payload.username) {
          set.status = 401;
          return { success: false, message: "Invalid token" };
        }

        const em = orm.em.fork();
        const admin = await em.findOne(Admin, {
          username: String(payload.username),
        });
        if (!admin) {
          set.status = 404;
          return { success: false, message: "Admin not found" };
        }

        admin.password = body.newPassword;
        admin.isDefaultPassword = false;
        await em.flush();

        return { success: true, message: "Password berhasil diubah" };
      },
      {
        body: t.Object({ newPassword: t.String() }),
      }
    )

    // ── Register User (Non-GAKIN) ───────────────────────────
    .post(
      "/register",
      async (ctx: any) => {
        const { body, jwt, set } = ctx;
        const em = orm.em.fork();
        const { nik } = body;

        // Check if already exists
        const existing = await em.findOne(User, { nik });
        if (existing) {
          if (existing.gakinStatus === GakinStatus.GAKIN) {
            set.status = 400;
            return {
              success: false,
              error: { type: "gakin_exists", message: "NIK terdaftar sebagai GAKIN. Silakan LOGIN langsung." },
            };
          }
          set.status = 400;
          return {
            success: false,
            error: { type: "already_registered", message: "NIK sudah terdaftar." },
          };
        }

        // Create new Non-GAKIN user
        const user = em.create(User, {
          nik: body.nik,
          fullName: body.fullName,
          jenisKelamin: body.jenisKelamin || "-",
          tempatLahir: body.tempatLahir || "Surabaya",
          tanggalLahir: body.tanggalLahir || "-",
          phone: body.phone || "-",
          alamatKtp: body.alamatKtp || "-",
          rtKtp: body.rtKtp || "-",
          rwKtp: body.rwKtp || "-",
          kelurahanKtp: body.kelurahanKtp || "-",
          kecamatanKtp: body.kecamatanKtp || "-",
          kotaKtp: body.kotaKtp || "Surabaya",
          provinsiKtp: body.provinsiKtp || "Jawa Timur",
          kodePosKtp: body.kodePosKtp || "-",
          pendidikan: body.pendidikan || "-",
          agama: body.agama || "-",
          suku: body.suku || "-",
          punyaUsaha: body.punyaUsaha || "Tidak",
          bidangUsaha: body.bidangUsaha || "-",
          penghasilanPerHari: body.penghasilanPerHari || "-",
          lamaBerusaha: body.lamaBerusaha || "-",
          gantiUsaha: body.gantiUsaha || "0",
          gakinStatus: GakinStatus.NON_GAKIN,
          isSurabaya: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await em.flush();

        const token = await jwt.sign({
          id: String(user.id),
          nik: user.nik,
          role: "user",
          name: user.fullName,
        });

        return { success: true, token, user: { nik: user.nik, fullName: user.fullName } };
      },
      {
        body: t.Object({
          nik: t.String(),
          fullName: t.String(),
          jenisKelamin: t.Optional(t.String()),
          tempatLahir: t.Optional(t.String()),
          tanggalLahir: t.Optional(t.String()),
          phone: t.Optional(t.String()),
          alamatKtp: t.Optional(t.String()),
          rtKtp: t.Optional(t.String()),
          rwKtp: t.Optional(t.String()),
          kelurahanKtp: t.Optional(t.String()),
          kecamatanKtp: t.Optional(t.String()),
          kotaKtp: t.Optional(t.String()),
          provinsiKtp: t.Optional(t.String()),
          kodePosKtp: t.Optional(t.String()),
          pendidikan: t.Optional(t.String()),
          agama: t.Optional(t.String()),
          suku: t.Optional(t.String()),
          punyaUsaha: t.Optional(t.String()),
          bidangUsaha: t.Optional(t.String()),
          penghasilanPerHari: t.Optional(t.String()),
          lamaBerusaha: t.Optional(t.String()),
          gantiUsaha: t.Optional(t.String()),
        }),
      }
    )

    // ── Verify Token ─────────────────────────────────────────
    .get("/me", async (ctx: any) => {
      const { jwt, bearer, set } = ctx;
      if (!bearer) {
        set.status = 401;
        return { success: false, message: "No token provided" };
      }
      const payload = await jwt.verify(bearer);
      if (!payload) {
        set.status = 401;
        return { success: false, message: "Invalid token" };
      }
      return { success: true, payload };
    });
}
