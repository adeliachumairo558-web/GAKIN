// ═══════════════════════════════════════════════════════════════
//  JWT GUARD MIDDLEWARE
//  Protects admin-only routes by verifying JWT token.
//  Usage: .use(jwtGuard)  on protected route groups
// ═══════════════════════════════════════════════════════════════

import { Elysia } from "elysia";

/** Guard that requires a valid JWT token with admin/opd/camat role */
export const adminGuard = new Elysia({ name: "adminGuard" })
  .derive(async (ctx: any) => {
    const { jwt, bearer, set } = ctx;
    if (!bearer) {
      set.status = 401;
      return { auth: null as any, authError: "No token provided" };
    }
    const payload = await jwt.verify(bearer);
    if (!payload) {
      set.status = 401;
      return { auth: null as any, authError: "Invalid or expired token" };
    }
    const role = String(payload.role || "");
    if (!["admin_web", "opd", "camat"].includes(role)) {
      set.status = 403;
      return { auth: null as any, authError: "Insufficient permissions" };
    }
    return { auth: payload, authError: null };
  })
  .onBeforeHandle(({ auth, authError, set }) => {
    if (authError) {
      set.status = set.status || 401;
      return { success: false, message: authError };
    }
  });

/** Guard that requires any valid JWT token (user or admin) */
export const authGuard = new Elysia({ name: "authGuard" })
  .derive(async (ctx: any) => {
    const { jwt, bearer, set } = ctx;
    if (!bearer) {
      set.status = 401;
      return { auth: null as any, authError: "No token provided" };
    }
    const payload = await jwt.verify(bearer);
    if (!payload) {
      set.status = 401;
      return { auth: null as any, authError: "Invalid or expired token" };
    }
    return { auth: payload, authError: null };
  })
  .onBeforeHandle(({ auth, authError, set }) => {
    if (authError) {
      set.status = set.status || 401;
      return { success: false, message: authError };
    }
  });
