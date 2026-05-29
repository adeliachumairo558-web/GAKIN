// ═══════════════════════════════════════════════════════════════
//  TINDAK LANJUT SERVICE
//  CRUD tindak lanjut via Backend API
//  Setiap responden hanya bisa punya SATU tindak lanjut
// ═══════════════════════════════════════════════════════════════

import { api } from "./apiClient";

export interface TindakLanjutData {
  nik: string;
  opd: string;
  jenisTindakLanjut: string;
  tanggal: string; // ISO date string
}

/** Ambil semua data tindak lanjut sebagai Map<nik, TindakLanjutData> */
export async function getTindakLanjutMap(): Promise<Record<string, TindakLanjutData>> {
  const res = await api.get("/api/tindak-lanjut");
  if (!res.success || !res.data) return {};
  const map: Record<string, TindakLanjutData> = {};
  for (const tl of res.data) {
    map[tl.nik] = {
      nik: tl.nik,
      opd: tl.opd,
      jenisTindakLanjut: tl.jenisTindakLanjut,
      tanggal: tl.tanggal || tl.createdAt,
    };
  }
  return map;
}

/** Cek apakah NIK sudah punya tindak lanjut */
export async function hasTindakLanjut(nik: string): Promise<boolean> {
  const res = await api.get(`/api/tindak-lanjut/${nik}`);
  return res.success;
}

/** Ambil tindak lanjut untuk NIK tertentu */
export async function getTindakLanjut(nik: string): Promise<TindakLanjutData | null> {
  const res = await api.get(`/api/tindak-lanjut/${nik}`);
  if (!res.success || !res.data) return null;
  return {
    nik: res.data.nik,
    opd: res.data.opd,
    jenisTindakLanjut: res.data.jenisTindakLanjut,
    tanggal: res.data.tanggal || res.data.createdAt,
  };
}

/** Simpan / buat tindak lanjut baru (hanya jika belum ada) */
export async function setTindakLanjut(nik: string, opd: string, jenisTindakLanjut: string): Promise<boolean> {
  const res = await api.post("/api/tindak-lanjut", { nik, opd, jenisTindakLanjut });
  return res.success;
}

/** Update tindak lanjut (edit OPD atau jenis) */
export async function updateTindakLanjut(nik: string, opd: string, jenisTindakLanjut: string): Promise<boolean> {
  const res = await api.patch(`/api/tindak-lanjut/${nik}`, { opd, jenisTindakLanjut });
  return res.success;
}

/** Hapus tindak lanjut */
export async function removeTindakLanjut(nik: string): Promise<boolean> {
  const res = await api.delete(`/api/tindak-lanjut/${nik}`);
  return res.success;
}

/** Ambil semua tindak lanjut sebagai array */
export async function getAllTindakLanjut(): Promise<TindakLanjutData[]> {
  const res = await api.get("/api/tindak-lanjut");
  if (!res.success || !res.data) return [];
  return res.data.map((tl: any) => ({
    nik: tl.nik,
    opd: tl.opd,
    jenisTindakLanjut: tl.jenisTindakLanjut,
    tanggal: tl.tanggal || tl.createdAt,
  }));
}
