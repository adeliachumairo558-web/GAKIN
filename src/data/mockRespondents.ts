import { getUsers } from "../services/StorageService";
import { getKecamatanByKota, getKelurahanByKecamatan } from "./wilayahData";

const SURABAYA_KECS = getKecamatanByKota("Kota Surabaya", "Jawa Timur");

function toTitleCase(str: string): string {
  if (!str) return str;
  return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

/** Normalize wilayah name to canonical format from wilayahData.
 *  e.g. "ASEM ROWO" or "ASEMROWO" → "Asemrowo" */
function normalizeWilayah(value: string, list: string[]): string {
  if (!value || value === "-") return value;
  const key = value.trim().toLowerCase().replace(/\s+/g, "");
  const match = list.find(item => item.toLowerCase().replace(/\s+/g, "") === key);
  return match ?? toTitleCase(value);
}

function normalizeKecKel(kecRaw: string, kelRaw: string) {
  const kecamatan = normalizeWilayah(kecRaw || "Surabaya", SURABAYA_KECS);
  const kelList = kecamatan !== "Surabaya"
    ? getKelurahanByKecamatan(kecamatan, "Kota Surabaya", "Jawa Timur")
    : [];
  const kelurahan = normalizeWilayah(kelRaw || "Surabaya", kelList);
  return { kecamatan, kelurahan };
}

function calcAge(tanggalLahir: string): number {
  if (!tanggalLahir) return 30;
  const birth = new Date(tanggalLahir);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

export async function getDataItems() {
  // 100% from backend API — single source of truth
  const allUsers = await getUsers();

  // GAKIN users
  const gakinItems = allUsers
    .filter(u => u.gakinStatus === "GAKIN")
    .map((u, i) => {
      const { kecamatan, kelurahan } = normalizeKecKel(u.kecamatanKtp, u.kelurahanKtp);
      return {
        id: i + 1,
        nik: u.nik,
        nama: u.fullName,
        kecamatan,
        kelurahan,
        usia: calcAge(u.tanggalLahir),
        type: "GAKIN" as const,
        jenisKelamin: u.jenisKelamin || "Laki-laki",
        phone: u.phone || "-",
        pendidikan: u.pendidikan || "-",
        agama: u.agama || "-",
      };
    });

  // Non-GAKIN users
  const nonGakinItems = allUsers
    .filter(u => u.gakinStatus !== "GAKIN")
    .map((u, i) => {
      const { kecamatan, kelurahan } = normalizeKecKel(u.kecamatanKtp, u.kelurahanKtp);
      return {
        id: gakinItems.length + i + 1,
        nik: u.nik,
        nama: u.fullName,
        kecamatan,
        kelurahan,
        usia: calcAge(u.tanggalLahir),
        type: "Non-GAKIN" as const,
        jenisKelamin: u.jenisKelamin || "Laki-laki",
        phone: u.phone || "-",
        pendidikan: u.pendidikan || "-",
        agama: u.agama || "-",
      };
    });

  return [...gakinItems, ...nonGakinItems];
}

export type DataItem = Awaited<ReturnType<typeof getDataItems>>[0];
