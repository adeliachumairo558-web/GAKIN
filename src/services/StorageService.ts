// ═══════════════════════════════════════════════════════════════
//  STORAGE SERVICE
//  Session helpers + API-backed data operations
//  User data, kuesioner results → via Backend API
//  Drafts, session state → still localStorage
// ═══════════════════════════════════════════════════════════════

import type { KuesionerData } from "../entities/respondent";
import { api, clearToken } from "./apiClient";

// ── Tipe data user ────────────────────────────────────────────────────
export interface UserRecord {
  nik: string;
  fullName: string;
  jenisKelamin: string;
  tempatLahir: string;
  tanggalLahir: string;
  phone: string;
  // Alamat KTP
  alamatKtp: string;
  rtKtp: string;
  rwKtp: string;
  kelurahanKtp: string;
  kecamatanKtp: string;
  kotaKtp: string;
  provinsiKtp: string;
  kodePosKtp: string;
  isSurabaya?: boolean;
  // Informasi Tambahan
  pendidikan: string;
  agama: string;
  suku: string;
  // Bidang Usaha
  punyaUsaha: string;
  bidangUsaha: string;
  bidangUsahaLainnya?: string;
  penghasilanPerHari: string;
  lamaBerusaha: string;
  gantiUsaha: string;
  // GAKIN status
  gakinStatus?: "GAKIN" | "Non-GAKIN";
}

export interface KuesionerSubmission {
  nik: string;
  nama: string;
  tanggal: string;
  data: KuesionerData;
}

/** One entry per questionnaire re-fill — the full audit trail */
export interface KuesionerHistoryEntry {
  nik: string;
  nama: string;
  submissionNumber: number;  // 1 = first fill, 2 = second, …
  submittedAt: string;       // ISO timestamp
  data: KuesionerData;       // full answer snapshot
}

// ── Kunci localStorage (session only) ─────────────────────────────────
const KEYS = {
  IS_LOGGED_IN:    "isLoggedIn",
  ROLE:            "role",
  USER_NIK:        "userNIK",
  USER_NAME:       "userName",
  ADMIN_NAME:      "adminName",
  ADMIN_KECAMATAN: "adminKecamatan",
} as const;

// ── Session helpers ───────────────────────────────────────────────────
export function isLoggedIn(): boolean {
  return localStorage.getItem(KEYS.IS_LOGGED_IN) === "true";
}

export function getCurrentRole(): string {
  return localStorage.getItem(KEYS.ROLE) || "";
}

export function getCurrentUserNIK(): string {
  return localStorage.getItem(KEYS.USER_NIK) || "";
}

export function getCurrentUserName(): string {
  return localStorage.getItem(KEYS.USER_NAME) || "";
}

export function logout(): void {
  clearToken();
  localStorage.removeItem(KEYS.IS_LOGGED_IN);
  localStorage.removeItem(KEYS.ROLE);
  localStorage.removeItem(KEYS.USER_NIK);
  localStorage.removeItem(KEYS.USER_NAME);
  localStorage.removeItem(KEYS.ADMIN_NAME);
  localStorage.removeItem(KEYS.ADMIN_KECAMATAN);
  localStorage.removeItem("opdNama");
  localStorage.removeItem("opdKlasters");
  localStorage.removeItem("currentAdminUsername");
}

// ── User CRUD (via API) ───────────────────────────────────────────────

export async function getUsers(): Promise<UserRecord[]> {
  const res = await api.get("/api/users");
  return res.data || [];
}

export async function findUserByNIK(nik: string): Promise<UserRecord | undefined> {
  const res = await api.get(`/api/users/${nik}`);
  if (!res.success) return undefined;
  return res.data;
}

export async function saveUser(user: UserRecord): Promise<void> {
  // Try to find existing, if not create via register
  const existing = await findUserByNIK(user.nik);
  if (existing) {
    await api.patch(`/api/users/${user.nik}`, user);
  } else {
    await api.post("/api/auth/register", user);
  }
  window.dispatchEvent(new StorageEvent("storage", { key: "users" }));
}

export async function updateUser(nik: string, partial: Partial<UserRecord>): Promise<void> {
  await api.patch(`/api/users/${nik}`, partial);
  window.dispatchEvent(new StorageEvent("storage", { key: "users" }));
  // Sync session name if updating current user
  const currentNik = localStorage.getItem(KEYS.USER_NIK);
  if (partial.fullName && currentNik === nik) {
    localStorage.setItem(KEYS.USER_NAME, partial.fullName);
  }
}

export async function deleteUser(nik: string): Promise<void> {
  await api.delete(`/api/users/${nik}`);
  window.dispatchEvent(new StorageEvent("storage", { key: "users" }));
}

// ── Kuesioner (via API) ───────────────────────────────────────────────

/** Ambil hasil kuesioner untuk user tertentu */
export async function getKuesionerResult(nik: string): Promise<KuesionerSubmission | null> {
  const res = await api.get(`/api/kuesioner/results/${nik}`);
  if (!res.success) return null;
  const d = res.data;
  // Map backend format to frontend format
  return {
    nik: d.nik,
    nama: d.nama,
    tanggal: d.submittedAt || d.createdAt,
    data: {
      consent: d.consent,
      grit: d.grit,
      kwu: d.kwu,
      tipi: d.tipi,
    },
  };
}

/**
 * Simpan hasil kuesioner.
 * POST to /api/kuesioner/submit — scoring happens server-side
 */
export async function saveKuesionerResult(nik: string, data: KuesionerData): Promise<void> {
  await api.post("/api/kuesioner/submit", {
    nik,
    consent: data.consent,
    grit: data.grit,
    kwu: data.kwu,
    tipi: data.tipi,
  });
  window.dispatchEvent(new StorageEvent("storage", { key: "kuesioner_results" }));
}

// ── Draft / Autosave (still localStorage — offline-friendly) ──────────

export interface KuesionerDraft {
  data: KuesionerData;
  step: number;
  savedAt: string;
}

const DRAFT_KEY = (nik: string) => `kuesioner_draft_${nik}`;

/** Simpan progress kuesioner sementara (autosave) */
export function saveKuesionerDraft(nik: string, data: KuesionerData, step: number): void {
  const draft: KuesionerDraft = { data, step, savedAt: new Date().toISOString() };
  localStorage.setItem(DRAFT_KEY(nik), JSON.stringify(draft));
}

/** Ambil draft yang tersimpan untuk user tertentu */
export function getKuesionerDraft(nik: string): KuesionerDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY(nik));
    return raw ? (JSON.parse(raw) as KuesionerDraft) : null;
  } catch {
    return null;
  }
}

/** Hapus draft setelah kuesioner berhasil dikirim */
export function clearKuesionerDraft(nik: string): void {
  localStorage.removeItem(DRAFT_KEY(nik));
}

/** Ambil semua hasil kuesioner (admin) */
export async function getAllKuesionerResults(): Promise<KuesionerSubmission[]> {
  const res = await api.get("/api/kuesioner/results");
  if (!res.success || !res.data) return [];
  return res.data.map((d: any) => ({
    nik: d.nik,
    nama: d.nama,
    tanggal: d.submittedAt || d.createdAt,
    data: {
      consent: d.consent,
      grit: d.grit,
      kwu: d.kwu,
      tipi: d.tipi,
    },
  }));
}

// ── Kuesioner History ─────────────────────────────────────────────────

/** Get all submission history for a respondent */
export async function getKuesionerHistory(nik: string): Promise<KuesionerHistoryEntry[]> {
  // For now, single result from API (backend doesn't store full history yet)
  const res = await api.get(`/api/kuesioner/results/${nik}`);
  if (!res.success || !res.data) return [];
  const d = res.data;
  return [{
    nik: d.nik,
    nama: d.nama,
    submissionNumber: d.submissionNumber || 1,
    submittedAt: d.submittedAt || d.createdAt,
    data: { consent: d.consent, grit: d.grit, kwu: d.kwu, tipi: d.tipi },
  }];
}

/**
 * Check whether a user is allowed to re-fill the questionnaire.
 * Cooldown: 3 months from their most recent submission.
 */
export async function canFillKuesioner(nik: string): Promise<{ canFill: boolean; nextAllowedDate: Date | null }> {
  const res = await api.get(`/api/kuesioner/can-fill/${nik}`);
  if (res.canFill) return { canFill: true, nextAllowedDate: null };
  return {
    canFill: false,
    nextAllowedDate: res.nextAllowedDate ? new Date(res.nextAllowedDate) : null,
  };
}

// ── OPD Session Helpers ───────────────────────────────────────────────
export function getCurrentOPDName(): string {
  return localStorage.getItem("opdNama") || "";
}

export function getCurrentOPDKlasters(): number[] {
  try {
    return JSON.parse(localStorage.getItem("opdKlasters") || "[]");
  } catch {
    return [];
  }
}

export function isOPDRole(): boolean {
  return getCurrentRole() === "opd";
}

export function isCamatRole(): boolean {
  return getCurrentRole() === "camat";
}

export function getCurrentKecamatan(): string {
  return localStorage.getItem(KEYS.ADMIN_KECAMATAN) || "";
}

// ── Delete Kuesioner Results (via API → database) ─────────────────────

/** Hapus hasil kuesioner untuk satu user (reset kuesioner) */
export async function deleteKuesionerResult(nik: string): Promise<void> {
  await api.delete(`/api/kuesioner/results/${nik}`);
  window.dispatchEvent(new StorageEvent("storage", { key: "kuesioner_results" }));
}

/** Hapus SEMUA hasil kuesioner (admin reset all) */
export async function deleteAllKuesionerResults(): Promise<void> {
  await api.delete("/api/kuesioner/results");
  window.dispatchEvent(new StorageEvent("storage", { key: "kuesioner_results" }));
}

// ── Seed Dummy (No-op — data now lives in backend DB) ─────────────────
export function seedDummyUser(): void {
  // Data is now seeded directly into PostgreSQL via `bun run seed`.
  // This function is kept for backward compatibility but does nothing.
}
