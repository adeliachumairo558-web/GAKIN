import { getUsers } from "../services/StorageService";

export interface DispendukRecord {
  nik: string;
  fullName: string;
  tempatLahir: string;
  tanggalLahir: string;
  jenisKelamin: string;
  alamatKtp: string;
  rtKtp: string;
  rwKtp: string;
  kelurahanKtp: string;
  kecamatanKtp: string;
  kotaKtp: string;
  provinsiKtp: string;
  kodePosKtp: string;
}

function toDispenduk(u: { nik: string; fullName: string; tempatLahir: string; tanggalLahir: string; jenisKelamin: string; alamatKtp: string; rtKtp: string; rwKtp: string; kelurahanKtp: string; kecamatanKtp: string; kotaKtp: string; provinsiKtp: string; kodePosKtp: string }): DispendukRecord {
  return { nik: u.nik, fullName: u.fullName, tempatLahir: u.tempatLahir, tanggalLahir: u.tanggalLahir, jenisKelamin: u.jenisKelamin, alamatKtp: u.alamatKtp, rtKtp: u.rtKtp, rwKtp: u.rwKtp, kelurahanKtp: u.kelurahanKtp, kecamatanKtp: u.kecamatanKtp, kotaKtp: u.kotaKtp, provinsiKtp: u.provinsiKtp, kodePosKtp: u.kodePosKtp };
}

export async function fetchDispendukData(nik: string): Promise<DispendukRecord | null> {
  // 100% from backend API
  const allUsers = await getUsers();
  const all = allUsers.map(toDispenduk);
  const found = all.find(record => record.nik === nik);
  return found || null;
}
