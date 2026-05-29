// ═══════════════════════════════════════════════════════════════
//  EXPORT SERVICE
//  Export data hasil kuesioner ke Excel (.xlsx)
//  Meliputi: identitas, jawaban detail GRIT/KWU/TIPI,
//  total skor, kategori, dan kluster
// ═══════════════════════════════════════════════════════════════

import * as XLSX from "xlsx";
import {
  GRIT_QUESTIONS,
  KWU_ITEMS,
  TIPI_QUESTIONS,
  TIPI_ASPECT_LABELS,
  KLUSTER_INFO,
  type TIPIAspect,
} from "../entities/respondent";
import {
  getKuesionerResult,
  getUsers,
  type KuesionerSubmission,
} from "./StorageService";
import { getDataItems } from "../data/mockRespondents";
import {
  calcFullScore,
  type FullScoreResult,
} from "./ScoringService";

// ── Build the export data ─────────────────────────────────────────────

interface ExportRow {
  [key: string]: string | number | undefined;
}

/**
 * Generate and download Excel file with complete scoring data.
 * Only includes respondents who have filled the questionnaire.
 */
export async function exportHasilToExcel(): Promise<void> {
  // Get all respondent data items (100% from backend API)
  const dataItems = await getDataItems();
  const allUsers = await getUsers();

  const rows: ExportRow[] = [];

  let no = 1;
  for (const item of dataItems) {
    // Get kuesioner result for this respondent
    const kResult = await getKuesionerResult(item.nik);
    if (!kResult) continue; // Skip respondents who haven't filled

    // Find full user data (for additional info)
    const userData = allUsers.find((u) => u.nik === item.nik);

    // Calculate full scores
    let scores: FullScoreResult;
    try {
      scores = calcFullScore(kResult.data);
    } catch {
      continue; // Skip if scoring fails
    }

    const row: ExportRow = {};

    // ── Identity columns ──
    row["No"] = no++;
    row["Nama"] = item.nama;
    row["NIK"] = item.nik;
    row["Jenis Kelamin"] = item.jenisKelamin || "-";
    row["Kecamatan"] = item.kecamatan;
    row["Kelurahan"] = item.kelurahan;
    row["Tipe"] = item.type;

    // ── GRIT: individual answers ──
    for (const q of GRIT_QUESTIONS) {
      row[`GRIT_${q.id}`] = kResult.data.grit[q.id] ?? "-";
    }
    row["GRIT_Total"] = scores.gritScore;
    row["GRIT_Kategori"] = scores.gritCategory.label;

    // ── KWU: individual answers ──
    for (const q of KWU_ITEMS) {
      row[`KWU_${q.id}`] = kResult.data.kwu[q.id] ?? "-";
    }
    row["KWU_Total"] = scores.kwuScore;
    row["KWU_Kategori"] = scores.kwuCategory.label;

    // ── TIPI: individual answers ──
    for (const q of TIPI_QUESTIONS) {
      row[`TIPI_${q.id}`] = kResult.data.tipi[q.id] ?? "-";
    }

    // TIPI aspect scores & categories
    const tipiAspectKeys: TIPIAspect[] = [
      "extraversion",
      "agreeableness",
      "conscientiousness",
      "neuroticism",
      "openness",
    ];
    for (const aspect of tipiAspectKeys) {
      const label = TIPI_ASPECT_LABELS[aspect];
      row[`TIPI_${label}_Skor`] = Number(scores.tipiAspects[aspect].toFixed(2));
      row[`TIPI_${label}_Kategori`] = scores.tipiCategories[aspect];
    }

    // ── Kluster ──
    row["Kluster"] = scores.kluster;
    const klusterInfo = KLUSTER_INFO[scores.kluster];
    row["Kluster_Deskripsi"] = klusterInfo
      ? `${klusterInfo.title} - ${klusterInfo.subtitle}`
      : "-";

    rows.push(row);
  }

  if (rows.length === 0) {
    alert("Tidak ada data hasil kuesioner yang bisa diekspor.");
    return;
  }

  // ── Build Excel workbook ──
  const wb = XLSX.utils.book_new();

  // Main sheet: Complete data
  const ws = XLSX.utils.json_to_sheet(rows);

  // Auto-fit column widths
  const maxWidths: number[] = [];
  const headers = Object.keys(rows[0]);
  headers.forEach((h, i) => {
    maxWidths[i] = h.length;
  });
  rows.forEach((row) => {
    headers.forEach((h, i) => {
      const val = String(row[h] ?? "");
      if (val.length > (maxWidths[i] || 0)) {
        maxWidths[i] = val.length;
      }
    });
  });
  ws["!cols"] = maxWidths.map((w) => ({ wch: Math.min(w + 2, 40) }));

  XLSX.utils.book_append_sheet(wb, ws, "Hasil Skoring");

  // ── Summary sheet ──
  const summaryRows: ExportRow[] = [];

  // Count per cluster
  const clusterCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  rows.forEach((r) => {
    const k = r["Kluster"] as number;
    if (k >= 1 && k <= 4) clusterCounts[k]++;
  });

  summaryRows.push({ Keterangan: "Total Responden", Nilai: rows.length });
  summaryRows.push({ Keterangan: "", Nilai: "" as unknown as number });
  summaryRows.push({ Keterangan: "=== Distribusi Kluster ===", Nilai: "" as unknown as number });
  for (let c = 1; c <= 4; c++) {
    const info = KLUSTER_INFO[c];
    summaryRows.push({
      Keterangan: `${info.title} - ${info.subtitle}`,
      Nilai: clusterCounts[c],
    });
  }

  // GRIT distribution
  summaryRows.push({ Keterangan: "", Nilai: "" as unknown as number });
  summaryRows.push({ Keterangan: "=== Distribusi GRIT ===", Nilai: "" as unknown as number });
  const gritDist: Record<string, number> = { Tinggi: 0, Sedang: 0, Rendah: 0 };
  rows.forEach((r) => {
    const k = r["GRIT_Kategori"] as string;
    if (gritDist[k] !== undefined) gritDist[k]++;
  });
  Object.entries(gritDist).forEach(([k, v]) => summaryRows.push({ Keterangan: `GRIT ${k}`, Nilai: v }));

  // KWU distribution
  summaryRows.push({ Keterangan: "", Nilai: "" as unknown as number });
  summaryRows.push({ Keterangan: "=== Distribusi KWU ===", Nilai: "" as unknown as number });
  const kwuDist: Record<string, number> = { Tinggi: 0, Sedang: 0, Dasar: 0, Rendah: 0 };
  rows.forEach((r) => {
    const k = r["KWU_Kategori"] as string;
    if (kwuDist[k] !== undefined) kwuDist[k]++;
  });
  Object.entries(kwuDist).forEach(([k, v]) => summaryRows.push({ Keterangan: `KWU ${k}`, Nilai: v }));

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 45 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan");

  // ── Download ──
  const date = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Data_Hasil_Skoring_${date}.xlsx`);
}

/**
 * Export hanya responden yang NIK-nya ada di nikSet (sesuai filter aktif).
 * Isi: jawaban per soal GRIT/KWU/TIPI + kategori + kluster.
 */
export async function exportFilteredHasilToExcel(nikSet: Set<string>): Promise<void> {
  const dataItems = await getDataItems();
  const rows: ExportRow[] = [];
  let no = 1;

  for (const item of dataItems) {
    if (!nikSet.has(item.nik)) continue;
    const kResult = await getKuesionerResult(item.nik);
    if (!kResult) continue;
    let scores: FullScoreResult;
    try { scores = calcFullScore(kResult.data); } catch { continue; }

    const row: ExportRow = {};
    row["No"] = no++;
    row["Nama"] = item.nama;
    row["NIK"] = item.nik;
    row["Jenis Kelamin"] = item.jenisKelamin || "-";
    row["Kecamatan"] = item.kecamatan;
    row["Kelurahan"] = item.kelurahan;
    row["Tipe"] = item.type;

    for (const q of GRIT_QUESTIONS) row[`GRIT_${q.id}`] = kResult.data.grit[q.id] ?? "-";
    row["GRIT_Total"] = scores.gritScore;
    row["GRIT_Kategori"] = scores.gritCategory.label;

    for (const q of KWU_ITEMS) row[`KWU_${q.id}`] = kResult.data.kwu[q.id] ?? "-";
    row["KWU_Total"] = scores.kwuScore;
    row["KWU_Kategori"] = scores.kwuCategory.label;

    for (const q of TIPI_QUESTIONS) row[`TIPI_${q.id}`] = kResult.data.tipi[q.id] ?? "-";
    const tipiAspectKeys: TIPIAspect[] = ["extraversion","agreeableness","conscientiousness","neuroticism","openness"];
    for (const aspect of tipiAspectKeys) {
      const label = TIPI_ASPECT_LABELS[aspect];
      row[`TIPI_${label}_Skor`] = Number(scores.tipiAspects[aspect].toFixed(2));
      row[`TIPI_${label}_Kategori`] = scores.tipiCategories[aspect];
    }
    row["Kluster"] = scores.kluster;
    const ki = KLUSTER_INFO[scores.kluster];
    row["Kluster_Deskripsi"] = ki ? `${ki.title} - ${ki.subtitle}` : "-";
    rows.push(row);
  }

  if (rows.length === 0) { alert("Tidak ada data kuesioner yang bisa diekspor."); return; }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  const hdrs = Object.keys(rows[0]);
  const mw: number[] = hdrs.map(h => h.length);
  rows.forEach(r => hdrs.forEach((h, i) => { const v = String(r[h] ?? ""); if (v.length > mw[i]) mw[i] = v.length; }));
  ws["!cols"] = mw.map(w => ({ wch: Math.min(w + 2, 40) }));
  XLSX.utils.book_append_sheet(wb, ws, "Hasil Skoring");
  XLSX.writeFile(wb, `Data_Responden_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
