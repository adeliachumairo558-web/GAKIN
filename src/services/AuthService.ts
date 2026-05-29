// ═══════════════════════════════════════════════════════════════
//  AUTH SERVICE
//  Logika login user dan admin — sekarang via Backend API
//
//  ALUR AUTENTIKASI:
//  ┌─────────────────────────────────────────────────────────────┐
//  │ LOGIN (NIK):                                               │
//  │  1. POST /api/auth/login/user → JWT token                  │
//  │  2. Simpan token + session info di localStorage            │
//  │                                                             │
//  │ LOGIN ADMIN:                                                │
//  │  1. POST /api/auth/login/admin → JWT token                 │
//  │  2. Simpan token + session info di localStorage            │
//  │                                                             │
//  │ REGISTER:                                                   │
//  │  1. POST /api/auth/register → JWT token + user data        │
//  │  2. Simpan token + session info di localStorage            │
//  └─────────────────────────────────────────────────────────────┘
// ═══════════════════════════════════════════════════════════════

import { api, setToken, clearToken } from "./apiClient";

export interface AuthResult {
  success: boolean;
  error?: { type: string; message: string };
  isDefaultPassword?: boolean;
}

// ── Login User (via NIK) ──────────────────────────────────────────────
export async function loginUser(nik: string): Promise<AuthResult> {
  const nikVal = nik.trim();

  // Client-side validation (fast feedback)
  if (!/^\d+$/.test(nikVal)) {
    return { success: false, error: { type: "not_number", message: "NIK wajib berisi angka saja." } };
  }
  if (nikVal.length !== 16) {
    return { success: false, error: { type: "length", message: "NIK wajib 16 angka." } };
  }

  const res = await api.post("/api/auth/login/user", { nik: nikVal });

  if (!res.success) {
    return { success: false, error: res.error };
  }

  // Save JWT token & session
  setToken(res.token);
  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("userNIK", nikVal);
  localStorage.setItem("role", "user");
  localStorage.setItem("userName", res.user?.fullName || "");

  return { success: true };
}

// ── Register User (Non-GAKIN) ─────────────────────────────────────────
export async function registerUser(userData: {
  nik: string;
  fullName: string;
  jenisKelamin?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  phone?: string;
  alamatKtp?: string;
  rtKtp?: string;
  rwKtp?: string;
  kelurahanKtp?: string;
  kecamatanKtp?: string;
  kotaKtp?: string;
  provinsiKtp?: string;
  kodePosKtp?: string;
  pendidikan?: string;
  agama?: string;
  suku?: string;
  punyaUsaha?: string;
  bidangUsaha?: string;
  penghasilanPerHari?: string;
  lamaBerusaha?: string;
  gantiUsaha?: string;
}): Promise<AuthResult> {
  const res = await api.post("/api/auth/register", userData);

  if (!res.success) {
    return { success: false, error: res.error };
  }

  // Save JWT token & session
  setToken(res.token);
  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("userNIK", userData.nik);
  localStorage.setItem("role", "user");
  localStorage.setItem("userName", res.user?.fullName || userData.fullName);

  return { success: true };
}

// ── Login Admin (via username + password) ─────────────────────────────
export async function loginAdmin(username: string, password: string): Promise<AuthResult> {
  const userLower = username.trim().toLowerCase();

  // Client-side validation (fast feedback)
  if (!userLower && !password) {
    return { success: false, error: { type: "admin_empty_both", message: "Silakan isi Username dan Password." } };
  }
  if (!userLower) {
    return { success: false, error: { type: "admin_empty_user", message: "Silakan isi Username." } };
  }
  if (!password) {
    return { success: false, error: { type: "admin_empty_pass", message: "Silakan isi Password." } };
  }

  const res = await api.post("/api/auth/login/admin", { username: userLower, password });

  if (!res.success) {
    return { success: false, error: res.error };
  }

  // Save JWT token & session
  setToken(res.token);
  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("role", res.admin?.role || "admin_web");
  localStorage.setItem("adminName", res.admin?.name || "");
  localStorage.setItem("currentAdminUsername", res.admin?.username || "");

  if (res.admin?.kecamatan) {
    localStorage.setItem("adminKecamatan", res.admin.kecamatan);
  } else {
    localStorage.removeItem("adminKecamatan");
  }

  if (res.admin?.opdNama) {
    localStorage.setItem("opdNama", res.admin.opdNama);
  } else {
    localStorage.removeItem("opdNama");
  }

  if (res.admin?.opdKlasters) {
    localStorage.setItem("opdKlasters", JSON.stringify(res.admin.opdKlasters));
  } else {
    localStorage.removeItem("opdKlasters");
  }

  return { success: true, isDefaultPassword: res.isDefaultPassword };
}

// ── Change Admin Password ─────────────────────────────────────────────
export async function changeAdminPassword(_username: string, newPassword: string): Promise<void> {
  await api.post("/api/auth/change-password", { newPassword });
}

// ── Get Current Admin Username ────────────────────────────────────────
export function getCurrentAdminUsername(): string {
  return localStorage.getItem("currentAdminUsername") || "admin.web";
}
