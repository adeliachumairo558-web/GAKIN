// ═══════════════════════════════════════════════════════════════
//  KEGIATAN SERVICE
//  Manages: active kegiatan, assignments, riwayat, custom names
//  Storage: Backend API
// ═══════════════════════════════════════════════════════════════

import { api } from "./apiClient";

// ── Types ────────────────────────────────────────────────────────

/** Active kegiatan card (name + date bundled) */
export interface ActiveKegiatan {
  id: string;
  nama: string;
  tanggal: string;       // YYYY-MM-DD
  opd: string;
  createdAt: string;
}

/** Assignment links respondent → active kegiatan */
export interface KegiatanAssignment {
  nik: string;
  opd: string;
  kegiatan: string;      // Kegiatan name
  tanggal: string;       // Kegiatan date
  kegiatanId: string;    // Links to ActiveKegiatan.id
  assignedAt: string;
}

/** History record after kegiatan is completed */
export interface RiwayatKegiatan {
  nik: string;
  opd: string;
  kegiatan: string;
  tanggal: string;
  completedAt: string;
}

// ── Storage Keys for custom names (still localStorage) ───────────
const CUSTOM_KEGIATAN_KEY = "custom_kegiatan_templates";

// ═══════════════════════════════════════════════════════════════
//  ACTIVE KEGIATAN (Cards with name + date)
// ═══════════════════════════════════════════════════════════════

/** Get all active kegiatan */
export async function getAllActiveKegiatan(): Promise<ActiveKegiatan[]> {
  const res = await api.get("/api/kegiatan/active");
  if (!res.success || !res.data) return [];
  return res.data.map((k: any) => ({
    id: String(k.id),
    nama: k.nama,
    tanggal: k.tanggal,
    opd: k.opd,
    createdAt: k.createdAt,
  }));
}

/** Get active kegiatan for a specific OPD */
export async function getActiveKegiatanByOPD(opd: string): Promise<ActiveKegiatan[]> {
  const res = await api.get(`/api/kegiatan/active?opd=${encodeURIComponent(opd)}`);
  if (!res.success || !res.data) return [];
  return res.data.map((k: any) => ({
    id: String(k.id),
    nama: k.nama,
    tanggal: k.tanggal,
    opd: k.opd,
    createdAt: k.createdAt,
  }));
}

/** Create a new active kegiatan (card) */
export async function createActiveKegiatan(nama: string, tanggal: string, opd: string): Promise<ActiveKegiatan> {
  const res = await api.post("/api/kegiatan/active", { nama, tanggal, opd });
  const k = res.data;
  return {
    id: String(k.id),
    nama: k.nama,
    tanggal: k.tanggal,
    opd: k.opd,
    createdAt: k.createdAt,
  };
}

/** Complete an active kegiatan:
 *  1. Move all assigned respondents to riwayat
 *  2. Remove the active kegiatan card
 */
export async function completeActiveKegiatan(kegiatanId: string): Promise<{ affected: number; kegiatanNama: string }> {
  const res = await api.post(`/api/kegiatan/active/${kegiatanId}/complete`, {});
  if (!res.success) return { affected: 0, kegiatanNama: "" };
  return { affected: res.affected || 0, kegiatanNama: res.kegiatanNama || "" };
}

/** Get peserta count for an active kegiatan */
export async function getPesertaCount(kegiatanId: string): Promise<number> {
  const res = await api.get(`/api/kegiatan/assignments?kegiatanId=${kegiatanId}`);
  if (!res.success || !res.data) return 0;
  return res.data.length;
}

// ═══════════════════════════════════════════════════════════════
//  ASSIGNMENTS (Links respondent → active kegiatan)
// ═══════════════════════════════════════════════════════════════

export async function getAssignmentMap(): Promise<Record<string, KegiatanAssignment>> {
  const res = await api.get("/api/kegiatan/assignments");
  if (!res.success || !res.data) return {};
  const map: Record<string, KegiatanAssignment> = {};
  for (const a of res.data) {
    map[a.nik] = {
      nik: a.nik,
      opd: a.opd,
      kegiatan: a.kegiatan,
      tanggal: a.tanggal,
      kegiatanId: String(a.kegiatanId),
      assignedAt: a.assignedAt,
    };
  }
  return map;
}

export async function getAssignment(nik: string): Promise<KegiatanAssignment | null> {
  const map = await getAssignmentMap();
  return map[nik] || null;
}

/** Assign respondent to an active kegiatan */
export async function assignToKegiatan(nik: string, kegiatanId: string): Promise<boolean> {
  const res = await api.post("/api/kegiatan/assignments", { nik, kegiatanId: Number(kegiatanId) });
  return res.success;
}

/** Reassign respondent to different active kegiatan */
export async function reassignToKegiatan(nik: string, kegiatanId: string): Promise<boolean> {
  // Remove old, assign new
  await api.delete(`/api/kegiatan/assignments/${nik}`);
  return assignToKegiatan(nik, kegiatanId);
}

/** Remove assignment (free up respondent) */
export async function removeAssignment(nik: string): Promise<boolean> {
  const res = await api.delete(`/api/kegiatan/assignments/${nik}`);
  return res.success;
}

// ═══════════════════════════════════════════════════════════════
//  RIWAYAT (History of completed kegiatan)
// ═══════════════════════════════════════════════════════════════

export async function getRiwayatList(): Promise<RiwayatKegiatan[]> {
  const res = await api.get("/api/kegiatan/riwayat");
  if (!res.success || !res.data) return [];
  return res.data;
}

export async function getRiwayatByNIK(nik: string): Promise<RiwayatKegiatan[]> {
  const res = await api.get(`/api/kegiatan/riwayat?nik=${nik}`);
  if (!res.success || !res.data) return [];
  return res.data;
}

// ═══════════════════════════════════════════════════════════════
//  CUSTOM KEGIATAN NAMES (still localStorage — minor feature)
// ═══════════════════════════════════════════════════════════════

export function getCustomKegiatanNames(opd: string): string[] {
  try {
    const all = JSON.parse(localStorage.getItem(CUSTOM_KEGIATAN_KEY) || "{}");
    return all[opd] || [];
  } catch { return []; }
}

export function addCustomKegiatanName(opd: string, nama: string): boolean {
  try {
    const all = JSON.parse(localStorage.getItem(CUSTOM_KEGIATAN_KEY) || "{}");
    if (!all[opd]) all[opd] = [];
    if (all[opd].includes(nama)) return false;
    all[opd].push(nama);
    localStorage.setItem(CUSTOM_KEGIATAN_KEY, JSON.stringify(all));
    return true;
  } catch { return false; }
}

export function editCustomKegiatanName(opd: string, oldNama: string, newNama: string): boolean {
  try {
    const all = JSON.parse(localStorage.getItem(CUSTOM_KEGIATAN_KEY) || "{}");
    if (!all[opd]) return false;
    const idx = all[opd].indexOf(oldNama);
    if (idx === -1) return false;
    if (all[opd].includes(newNama)) return false;
    all[opd][idx] = newNama;
    localStorage.setItem(CUSTOM_KEGIATAN_KEY, JSON.stringify(all));
    return true;
  } catch { return false; }
}

export function removeCustomKegiatanName(opd: string, nama: string): void {
  try {
    const all = JSON.parse(localStorage.getItem(CUSTOM_KEGIATAN_KEY) || "{}");
    if (!all[opd]) return;
    all[opd] = all[opd].filter((n: string) => n !== nama);
    localStorage.setItem(CUSTOM_KEGIATAN_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}
